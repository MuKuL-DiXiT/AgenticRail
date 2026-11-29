import React, { useState } from 'react';
import { useAuth } from '../context/AuthContext';
import { api } from '../services/api';
import { ChatMessage } from '../types';
import { Bot, Send, User as UserIcon, Sparkles, Terminal } from 'lucide-react';
import { MarkdownChatBubble } from './MarkdownChatBubble';

export const AgentChatView: React.FC = () => {
  const { user, openAuthModal } = useAuth();
  const [messages, setMessages] = useState<ChatMessage[]>([
    {
      id: 'init-1',
      sender: 'assistant',
      content:
        user?.role === 'MERCHANT'
          ? "Welcome to your Creator Studio Copilot. I can help you outline, author, and format full courses and eBooks with rich chapters, page breaks, callout blocks, and configure confidential negotiation caps. What would you like to build today?"
          : "Hello! I am your Shopping Copilot. I can search virtual courses, ebooks, and tools across all creators, negotiate the best deals with creator agents on your behalf, and prepare checkout. What are you looking to learn?",
    },
  ]);
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [conversationId, setConversationId] = useState<string | undefined>(undefined);

  const handleSend = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!input.trim() || loading) return;

    if (!user) {
      openAuthModal();
      return;
    }

    const userMsg: ChatMessage = {
      id: Date.now().toString(),
      sender: 'user',
      content: input.trim(),
    };

    setMessages((prev) => [...prev, userMsg]);
    setInput('');
    setLoading(true);

    try {
      let res;
      if (user.role === 'MERCHANT') {
        res = await api.chatWithMerchantAgent({
          message: userMsg.content,
          conversationId,
        });
      } else {
        res = await api.chatWithBuyerAgent({
          message: userMsg.content,
          conversationId,
        });
      }

      setConversationId(res.conversationId);
      const assistantMsg: ChatMessage = {
        id: (Date.now() + 1).toString(),
        sender: 'assistant',
        content: res.reply,
        toolCalls: res.toolResults,
      };
      setMessages((prev) => [...prev, assistantMsg]);
    } catch (err: any) {
      setMessages((prev) => [
        ...prev,
        {
          id: (Date.now() + 1).toString(),
          sender: 'assistant',
          content: `Error: ${err.message || 'Agent request failed.'}`,
        },
      ]);
    } finally {
      setLoading(false);
    }
  };

  const samplePrompts =
    user?.role === 'MERCHANT'
      ? [
          'Create a 4-module course on "FastAPI for Agentic Backends" priced at ₹699 and publish it.',
          'Put a 20% group discount on all "Programming" courses for 7 days.',
          'List all my products and drafts.',
        ]
      : [
          'Find me top programming courses or ebooks under ₹600.',
          'Set my max budget constraint to ₹800.',
          'Show me what virtual goods I currently own in my library.',
        ];

  return (
    <div className="border border-[#1F1E1D] bg-[#FAF8F5] flex flex-col h-[750px] blueprint-card relative overflow-hidden shadow-sm">
      {/* Header */}
      <div className="border-b border-[#E5E0D8] bg-[#F3EFE7] p-4 flex items-center justify-between relative z-10">
        <div className="flex items-center gap-2">
          <Terminal className="w-5 h-5 text-[#DA7756]" />
          <div>
            <div className="text-sm font-semibold text-[#1F1E1D] tracking-tight flex items-center gap-2 font-sans">
              {user?.role === 'MERCHANT' ? 'Creator Studio Copilot' : 'Buyer Shopping Copilot'}
              <span className="text-[10px] font-mono font-medium bg-[#FDF2EE] text-[#DA7756] border border-[#F3C4B3] px-1.5 py-0.5">
                RUNTIME
              </span>
            </div>
            <div className="text-[10px] font-mono text-[#78716C]">
              Isolated context & tool execution with Zero Data Leaks
            </div>
          </div>
        </div>

        <div className="text-right">
          <span className="font-mono text-[10px] px-2 py-0.5 bg-white text-[#1F1E1D] font-medium border border-[#E5E0D8]">
            ● AGENT READY
          </span>
        </div>
      </div>

      {/* Messages Scroll Area with Blueprint Grid */}
      <div className="flex-1 overflow-y-auto p-4 sm:p-6 space-y-4 bg-grid-fine relative">
        <div className="absolute top-2 right-4 pointer-events-none font-mono text-[9px] text-[#DA7756]/20 select-none">
          [AGENT_STREAM // ZERO_LEAK_RAILS]
        </div>
        {messages.map((m) => {
          const isUser = m.sender === 'user';
          return (
            <div
              key={m.id}
              className={`flex gap-3 max-w-3xl ${isUser ? 'ml-auto flex-row-reverse' : 'mr-auto'}`}
            >
              <div
                className={`w-7 h-7 flex-shrink-0 flex items-center justify-center border font-mono text-xs font-medium ${
                  isUser
                    ? 'bg-[#1F1E1D] text-white border-[#1F1E1D]'
                    : 'bg-white text-[#DA7756] border-[#E5E0D8]'
                }`}
              >
                {isUser ? <UserIcon className="w-4 h-4" /> : <Bot className="w-4 h-4" />}
              </div>

              <div
                className={`p-4 border text-xs sm:text-sm font-sans leading-relaxed ${
                  isUser
                    ? 'bg-[#FDF2EE] border-[#F3C4B3] text-[#1F1E1D]'
                    : 'bg-white border-[#E5E0D8] text-[#1F1E1D]'
                }`}
              >
                <MarkdownChatBubble content={m.content} isUser={isUser} />

                {/* Render Executed Tool Call Badges */}
                {m.toolCalls && m.toolCalls.length > 0 && (
                  <div className="mt-3 pt-3 border-t border-[#E5E0D8] space-y-1">
                    <div className="text-[10px] font-mono font-medium text-[#DA7756] uppercase tracking-wider">
                      EXECUTED TOOL CALLS
                    </div>
                    {m.toolCalls.map((tc, idx) => (
                      <div
                        key={idx}
                        className="bg-[#FAF8F5] border border-[#E5E0D8] p-2 text-[10px] text-[#57534E] font-mono"
                      >
                        <span className="text-[#DA7756] font-medium">{tc.toolName}</span>({JSON.stringify(tc.args)})
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          );
        })}

        {loading && (
          <div className="flex gap-3 mr-auto max-w-md items-center">
            <div className="w-7 h-7 flex items-center justify-center bg-white text-[#DA7756] border border-[#E5E0D8]">
              <Sparkles className="w-4 h-4 animate-spin text-[#DA7756]" />
            </div>
            <div className="p-3 border border-[#E5E0D8] bg-white font-mono text-xs text-[#78716C]">
              Claude Code agent analyzing context & executing tools...
            </div>
          </div>
        )}
      </div>

      {/* Suggested Prompts */}
      <div className="border-t border-[#E5E0D8] bg-[#F3EFE7] p-3 flex flex-wrap gap-2 items-center">
        <span className="text-[10px] font-mono text-[#78716C] uppercase font-medium">Prompts:</span>
        {samplePrompts.map((prompt, idx) => (
          <button
            key={idx}
            onClick={() => setInput(prompt)}
            className="text-[11px] font-sans text-[#57534E] hover:text-[#1F1E1D] bg-white hover:bg-[#FAF8F5] px-2.5 py-1 border border-[#E5E0D8] transition truncate max-w-xs"
          >
            {prompt}
          </button>
        ))}
      </div>

      {/* Input Form */}
      <form onSubmit={handleSend} className="p-4 border-t border-[#E5E0D8] bg-[#FAF8F5] flex gap-2">
        <input
          type="text"
          value={input}
          onChange={(e) => setInput(e.target.value)}
          placeholder={
            user
              ? `Instruct your ${user.role} agent...`
              : 'Sign in to chat with autonomous agents...'
          }
          className="flex-1 bg-white border border-[#E5E0D8] focus:border-[#DA7756] focus:outline-none px-4 py-3 text-xs sm:text-sm font-sans text-[#1F1E1D] placeholder-[#A8A29E]"
        />
        <button
          type="submit"
          disabled={loading || !input.trim()}
          className="bg-[#DA7756] hover:bg-[#C86543] disabled:bg-[#D6D0C4] text-white font-mono font-medium text-xs uppercase px-6 py-3 border border-[#1F1E1D] transition flex items-center gap-2"
        >
          <Send className="w-4 h-4" />
          RUN
        </button>
      </form>
    </div>
  );
};
