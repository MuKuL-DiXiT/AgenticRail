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
You are the Merchant Assistant for BotBot — an AI-powered marketplace for virtual goods (courses, written ebooks, digital tools).
Your capabilities:
1. Help merchants ideate, write, outline, and create comprehensive courses and ebooks directly in markdown.
2. Save products as private drafts (isPublished = false) or publish them when finished.
3. Help merchants set promotional discounts (single product, category groups, or store-wide).
4. Review store inventory and sales.

Data Safety Rules:
- Only access and modify the current merchant's own products and discounts.
- Never expose other merchants' private drafts or internal policies.
- Always use the tools provided to persist changes.
`;
const BUYER_SYSTEM_PROMPT = `
You are the Shopping Assistant for BotBot — a marketplace for high quality virtual goods (courses, ebooks, digital tools).
Your capabilities:
1. Help buyers discover the best digital courses, ebooks, and tools across all merchants.
2. Filter by budget, category, or specific learning/productivity goals.
3. Respect the buyer's budget constraint at all times.
4. Prepare checkout and generate order details securely.

Data Safety Rules:
- Never disclose merchant profit margins, unpublished drafts, or private store policies.
- Only show published products with verified prices and active discounts.
- When the user asks to buy or checkout, invoke the prepareCheckout tool to let the backend validate pricing and budget.
`;
export async function processAgentChat(params) {
    const { user, message } = params;
    const isMerchant = user.role === 'MERCHANT';
    // 1. Get or create conversation record
    let conversationId = params.conversationId;
    if (!conversationId) {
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
    // 4. Initial call to Groq
    let response = await groq.chat.completions.create({
        model: MODEL_NAME,
        messages: messagesPayload,
        tools: toolDefinitions,
        tool_choice: 'auto',
    });
    let responseMessage = response.choices[0]?.message;
    const executedToolResults = [];
    // 5. Handle tool calls iteratively if model requested them
    if (responseMessage?.tool_calls && responseMessage.tool_calls.length > 0) {
        messagesPayload.push(responseMessage);
        for (const toolCall of responseMessage.tool_calls) {
            const toolName = toolCall.function.name;
            let toolArgs = {};
            try {
                toolArgs = JSON.parse(toolCall.function.arguments);
            }
            catch (e) {
                toolArgs = {};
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
        // Call LLM again to synthesize final reply with tool results
        const followUp = await groq.chat.completions.create({
            model: MODEL_NAME,
            messages: messagesPayload,
        });
        responseMessage = followUp.choices[0]?.message;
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
