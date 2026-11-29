import React from 'react';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';

interface MarkdownChatBubbleProps {
  content: string;
  isUser?: boolean;
}

export const MarkdownChatBubble: React.FC<MarkdownChatBubbleProps> = ({ content, isUser = false }) => {
  if (isUser) {
    return <div className="whitespace-pre-wrap font-sans text-xs sm:text-sm text-[#1F1E1D]">{content}</div>;
  }

  return (
    <div className="prose-chat font-sans text-xs sm:text-sm text-[#1F1E1D] leading-relaxed space-y-2">
      <ReactMarkdown
        remarkPlugins={[remarkGfm]}
        components={{
          h1: ({ children }) => (
            <h3 className="text-sm font-bold font-mono text-[#1F1E1D] uppercase tracking-wider pb-1 mb-2 border-b border-[#E5E0D8]">
              {children}
            </h3>
          ),
          h2: ({ children }) => (
            <h4 className="text-xs font-bold font-mono text-[#DA7756] uppercase tracking-wider mt-3 mb-1">
              {children}
            </h4>
          ),
          h3: ({ children }) => (
            <h5 className="text-xs font-semibold font-mono text-[#1F1E1D] mt-2 mb-1">
              {children}
            </h5>
          ),
          p: ({ children }) => <p className="mb-2 last:mb-0">{children}</p>,
          strong: ({ children }) => (
            <strong className="font-semibold text-[#1F1E1D] bg-[#F7F4EE] px-1 py-0.5 border-b border-[#DA7756]">
              {children}
            </strong>
          ),
          em: ({ children }) => <em className="italic text-[#44403C]">{children}</em>,
          code: ({ children }) => (
            <code className="bg-[#F3EFE7] border border-[#E5E0D8] px-1.5 py-0.5 font-mono text-[11px] text-[#C86543]">
              {children}
            </code>
          ),
          pre: ({ children }) => (
            <pre className="bg-[#1F1E1D] text-[#FAF9F5] p-3 font-mono text-[11px] overflow-x-auto border border-[#141413] my-2">
              {children}
            </pre>
          ),
          ul: ({ children }) => <ul className="list-disc pl-5 my-2 space-y-1">{children}</ul>,
          ol: ({ children }) => <ol className="list-decimal pl-5 my-2 space-y-1">{children}</ol>,
          li: ({ children }) => <li className="leading-relaxed">{children}</li>,
          blockquote: ({ children }) => (
            <blockquote className="border-l-2 border-[#DA7756] pl-3 py-1 my-2 bg-[#FDF2EE] font-mono text-xs text-[#57534E]">
              {children}
            </blockquote>
          ),
          table: ({ children }) => (
            <div className="overflow-x-auto my-2">
              <table className="w-full border border-[#E5E0D8] text-xs font-mono">{children}</table>
            </div>
          ),
          th: ({ children }) => (
            <th className="border border-[#E5E0D8] bg-[#F3EFE7] px-2 py-1.5 text-left font-semibold text-[#57534E]">
              {children}
            </th>
          ),
          td: ({ children }) => (
            <td className="border border-[#E5E0D8] px-2 py-1 bg-white text-[#1F1E1D]">
              {children}
            </td>
          ),
        }}
      >
        {content}
      </ReactMarkdown>
    </div>
  );
};
