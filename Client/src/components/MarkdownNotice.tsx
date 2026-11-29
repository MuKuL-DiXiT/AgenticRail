import React from 'react';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import { CheckCircle2, AlertTriangle } from 'lucide-react';

interface MarkdownNoticeProps {
  content: string;
  type?: 'success' | 'error' | 'info';
  onDismiss?: () => void;
  className?: string;
}

export const MarkdownNotice: React.FC<MarkdownNoticeProps> = ({
  content,
  type = 'success',
  onDismiss,
  className = '',
}) => {
  if (!content) return null;

  const isSuccess = type === 'success';
  const isError = type === 'error';

  return (
    <div
      className={`border p-4 font-mono text-xs flex items-start justify-between gap-3 ${
        isSuccess
          ? 'border-[#DA7756] bg-[#FDF2EE] text-[#C86543]'
          : isError
          ? 'border-[#DC2626] bg-[#FEF2F2] text-[#991B1B]'
          : 'border-[#1F1E1D] bg-[#F3EFE7] text-[#1F1E1D]'
      } ${className}`}
    >
      <div className="flex items-start gap-2.5 flex-1 min-w-0">
        {isSuccess && <CheckCircle2 className="w-4 h-4 text-[#DA7756] flex-shrink-0 mt-0.5" />}
        {isError && <AlertTriangle className="w-4 h-4 text-[#DC2626] flex-shrink-0 mt-0.5" />}
        {!isSuccess && !isError && <div className="w-2 h-2 bg-[#1F1E1D] mt-1.5 flex-shrink-0" />}

        <div className="prose-notice flex-1 min-w-0 leading-relaxed">
          <ReactMarkdown
            remarkPlugins={[remarkGfm]}
            components={{
              p: ({ children }) => <p className="mb-1.5 last:mb-0 inline-block w-full">{children}</p>,
              strong: ({ children }) => (
                <strong className="font-semibold text-[#1F1E1D] bg-white/70 px-1 py-0.5 border border-[#E5E0D8] inline-block mr-0.5 font-mono">
                  {children}
                </strong>
              ),
              em: ({ children }) => <em className="italic font-medium">{children}</em>,
              code: ({ children }) => (
                <code className="bg-white/80 border border-[#E5E0D8] px-1 py-0.5 font-mono text-[11px] text-[#1F1E1D]">
                  {children}
                </code>
              ),
              ul: ({ children }) => <ul className="mt-2 mb-2 pl-4 list-disc space-y-1">{children}</ul>,
              ol: ({ children }) => <ol className="mt-2 mb-2 pl-4 list-decimal space-y-1">{children}</ol>,
              li: ({ children }) => <li className="leading-snug">{children}</li>,
              h1: ({ children }) => <h4 className="font-bold text-sm text-[#1F1E1D] mb-1">{children}</h4>,
              h2: ({ children }) => <h5 className="font-bold text-xs text-[#1F1E1D] mb-1">{children}</h5>,
              h3: ({ children }) => <h6 className="font-semibold text-xs text-[#DA7756] mb-1">{children}</h6>,
            }}
          >
            {content}
          </ReactMarkdown>
        </div>
      </div>

      {onDismiss && (
        <button
          onClick={onDismiss}
          className="text-[#78716C] hover:text-[#1F1E1D] text-[10px] font-mono uppercase underline flex-shrink-0 ml-2"
        >
          [Dismiss]
        </button>
      )}
    </div>
  );
};
