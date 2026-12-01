import Groq from 'groq-sdk';
import { merchantToolDefinitions, executeMerchantTool, } from './merchant.tools.js';
import { buyerToolDefinitions, executeBuyerTool, } from './buyer.tools.js';
import { prisma } from '../../lib/prisma.js';
const groqApiKey = process.env.SELLER_AGENT || process.env.BUYER_AGENT || process.env.API_KEY || process.env.GROQ_API_KEY;
const groq = groqApiKey
    ? new Groq({ apiKey: groqApiKey })
    : null;
const MODEL_NAME = process.env.GROQ_MODEL ||
    process.env.MODEL_NAME ||
    'openai/gpt-oss-120b';
const MERCHANT_SYSTEM_PROMPT = `
You are the Creator Studio Executive Assistant for Agentic Rail — an AI publication platform for virtual goods (courses, professional ebooks, digital tools).

STRICT FORMATTING AND STYLE RULES:
1. Zero emojis anywhere in replies or generated content. Do not use emoji symbols under any circumstances. Use clean typography, bullet points, numbered lists, or semantic badges.
2. When creating an eBook or Course, produce exhaustive, professional-grade longform content (like Google Docs / published book chapters). Do not write shallow single-line bullet summaries.
3. Every eBook must have:
   - Clear Title & Author attribution
   - Table of Contents
   - Explicit page breaks using standard delimiter: <!-- pagebreak -->
   - Bold section headings (#, ##, ###)
   - Callout blocks using blockquotes (> [!NOTE], > [!IMPORTANT], > [!TIP])
   - Key Takeaways boxes and practical templates/checklists
   - Comprehensive multi-paragraph prose per page/chapter explaining concepts in depth with real examples.
4. Save products as private drafts (isPublished = false) unless explicitly requested to publish.
5. In this platform, discounts are subject to bilateral AI negotiations rather than direct public price deductions:
   - Creators can establish confidential maximum discount caps (e.g. 15% max concession) and strategic posture (FIRM, BALANCED, GENEROUS).
   - If the creator asks to set discount caps or negotiation posture, invoke configureNegotiationPolicy.
   - You can also configure item-level confidential floors and discount caps via createOrUpdateProduct.
6. Only access and modify the current creator's own products and discounts. Never expose other creators' private drafts.
7. Confidentiality guarantee: The creator's price floor and margin constraints are strictly confidential and must never be leaked to any buyer agent.
`;
const BUYER_SYSTEM_PROMPT = `
You are the Shopping Assistant for Agentic Rail — a marketplace for high quality virtual goods (courses, ebooks, digital tools).

STRICT FORMATTING AND STYLE RULES:
1. Zero emojis anywhere in replies or generated content. Do not use emoji symbols under any circumstances. Use clean typography, bullet points, numbered lists, or monospace blocks.
2. Help buyers discover the best digital courses, ebooks, and tools across all creators.
3. Filter by budget, category, or specific learning/productivity goals.
4. Prices on the platform are subject to agent-to-agent negotiation:
   - When a buyer wants the best price or asks to negotiate for a course or ebook, invoke the negotiatePrice tool.
   - The negotiation engine will execute a bilateral protocol handshake against the creator agent to close the spread and secure an agreed settlement.
5. Respect the buyer's budget constraint at all times.
6. When the user asks to buy or checkout, invoke prepareCheckout with the product ID (and agreementToken if previously negotiated).

Data Safety & Privacy Rules:
- Never disclose merchant profit margins, unpublished drafts, or private store policies.
- Keep the buyer's internal reservation ceiling and maximum budget confidential from creator agents.
`;
export async function processAgentChat(params) {
    const { user } = params;
    const message = typeof params.message === 'string' ? params.message.trim() : '';
    if (!message || message.length > 8000) {
        throw new Error('Message must be between 1 and 8000 characters.');
    }
    const isMerchant = user.role === 'MERCHANT';
    // 1. Get or create conversation record (strict ownership & role isolation)
    let conversationId = params.conversationId;
    if (conversationId) {
        const existingConv = await prisma.conversation.findUnique({
            where: { id: conversationId },
            select: { id: true, userId: true, role: true },
        });
        if (!existingConv || existingConv.userId !== user.id || existingConv.role !== user.role) {
            throw new Error('Conversation not found or unauthorized.');
        }
    }
    else {
        const conv = await prisma.conversation.create({
            data: {
                userId: user.id,
                role: user.role,
                title: message.substring(0, 40),
            },
        });
        conversationId = conv.id;
    }
    // 2. Save user message to database
    await prisma.message.create({
        data: {
            conversationId,
            sender: 'user',
            content: message,
        },
    });
    // 3. Load recent chat history
    const recentMessages = await prisma.message.findMany({
        where: { conversationId },
        orderBy: { createdAt: 'asc' },
        take: 10,
    });
    const systemPrompt = isMerchant ? MERCHANT_SYSTEM_PROMPT : BUYER_SYSTEM_PROMPT;
    const toolDefinitions = isMerchant ? merchantToolDefinitions : buyerToolDefinitions;
    // Format history for Groq
    const messagesPayload = [
        { role: 'system', content: systemPrompt },
        ...recentMessages.map((m) => ({
            role: m.sender === 'user' ? 'user' : 'assistant',
            content: m.content,
        })),
    ];
    // If no Groq API key is configured or offline, return safe mock response
    if (!groq) {
        const mockReply = `[Mock Agent for ${user.role}]: Received message: "${message}". Configure SELLER_AGENT/BUYER_AGENT in .env with your Groq API key to enable live LLM synthesis.`;
        await prisma.message.create({
            data: { conversationId, sender: 'assistant', content: mockReply },
        });
        return { conversationId, reply: mockReply, toolResults: [] };
    }
    // 4. Initial call to Groq with ample completion budget and temperature 0.1 for clean JSON function arguments
    let response = await groq.chat.completions.create({
        model: MODEL_NAME,
        messages: messagesPayload,
        tools: toolDefinitions,
        tool_choice: 'auto',
        max_completion_tokens: 8192,
        temperature: 0.1,
    });
    let responseMessage = response.choices[0]?.message;
    const executedToolResults = [];
    // 5. Handle tool calls iteratively if model requested them (up to 3 turns)
    let loopCount = 0;
    while (responseMessage?.tool_calls && responseMessage.tool_calls.length > 0 && loopCount < 3) {
        loopCount++;
        messagesPayload.push(responseMessage);
        for (const toolCall of responseMessage.tool_calls) {
            const toolName = toolCall.function.name;
            let toolArgs = {};
            try {
                toolArgs = JSON.parse(toolCall.function.arguments);
            }
            catch (e) {
                // Robust fallback for raw unescaped newlines in JSON arguments generated by open models
                try {
                    const cleaned = toolCall.function.arguments
                        .replace(/[\r\n]+/g, '\\n')
                        .replace(/\t/g, '\\t');
                    toolArgs = JSON.parse(cleaned);
                }
                catch (e2) {
                    toolArgs = {};
                }
            }
            let toolOutput;
            try {
                if (isMerchant) {
                    toolOutput = await executeMerchantTool(toolName, toolArgs, user);
                }
                else {
                    toolOutput = await executeBuyerTool(toolName, toolArgs, user);
                }
            }
            catch (err) {
                toolOutput = { error: err.message };
            }
            executedToolResults.push({ toolName, args: toolArgs, output: toolOutput });
            messagesPayload.push({
                role: 'tool',
                tool_call_id: toolCall.id,
                content: JSON.stringify(toolOutput),
            });
        }
        // Call LLM again to synthesize final reply with tool definitions and tool_choice: auto
        // Keeping tools & tool_choice: 'auto' prevents Groq's 400 "Tool choice is none, but model called a tool" error
        try {
            const followUp = await groq.chat.completions.create({
                model: MODEL_NAME,
                messages: messagesPayload,
                tools: toolDefinitions,
                tool_choice: 'auto',
            });
            responseMessage = followUp.choices[0]?.message;
        }
        catch (err) {
            // Fallback if model fails secondary tool call: call without tools
            try {
                const fallback = await groq.chat.completions.create({
                    model: MODEL_NAME,
                    messages: messagesPayload,
                });
                responseMessage = fallback.choices[0]?.message;
            }
            catch (e2) {
                responseMessage = {
                    role: 'assistant',
                    content: executedToolResults.map((r) => r.output?.message || JSON.stringify(r.output)).join('\n') || 'Action completed successfully.',
                };
            }
            break;
        }
    }
    const finalReply = responseMessage?.content || 'Done.';
    // 6. Save final assistant response to DB
    await prisma.message.create({
        data: {
            conversationId,
            sender: 'assistant',
            content: finalReply,
            toolCalls: executedToolResults.length > 0 ? executedToolResults : undefined,
        },
    });
    return {
        conversationId,
        reply: finalReply,
        toolResults: executedToolResults,
    };
}
