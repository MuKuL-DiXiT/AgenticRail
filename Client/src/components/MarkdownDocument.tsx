import React from 'react';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import { AlertCircle, Info, Lightbulb, CheckSquare, Bookmark } from 'lucide-react';

interface MarkdownDocumentProps {
  content: string;
  showAllPagesWithBreaks?: boolean;
  className?: string;
}

export const MarkdownDocument: React.FC<MarkdownDocumentProps> = ({
  content,
  showAllPagesWithBreaks = false,
  className = '',
}) => {
  // If showing all pages with visual printed sheet breaks
  const rawPages = content.includes('<!-- pagebreak -->')
    ? content.split('<!-- pagebreak -->').map((p) => p.trim())
    : [content];

  const renderSingleMarkdownPage = (pageContent: string, index?: number) => {
    return (
      <div key={index} className="prose-container relative bg-white border border-[#E5E0D8] p-8 sm:p-12 shadow-sm font-sans mb-8">
        {index !== undefined && rawPages.length > 1 && (
          <div className="absolute top-4 right-6 font-mono text-[10px] text-[#A8A29E] uppercase tracking-wider flex items-center gap-1">
            <Bookmark className="w-3 h-3 text-[#DA7756]" />
            <span>Page {index + 1} of {rawPages.length}</span>
          </div>
        )}

        <ReactMarkdown
          remarkPlugins={[remarkGfm]}
          components={{
            h1: ({ children }) => (
              <h1 className="text-2xl sm:text-3xl font-bold font-sans text-[#1F1E1D] tracking-tight pb-3 mb-6 border-b-2 border-[#1F1E1D]">
                {children}
              </h1>
            ),
            h2: ({ children }) => (
              <h2 className="text-xl sm:text-2xl font-bold font-sans text-[#1F1E1D] tracking-tight mt-8 mb-4 border-b border-[#E5E0D8] pb-2">
                {children}
              </h2>
            ),
            h3: ({ children }) => (
              <h3 className="text-base sm:text-lg font-bold font-sans text-[#DA7756] tracking-tight mt-6 mb-2">
                {children}
              </h3>
            ),
            h4: ({ children }) => (
              <h4 className="text-sm font-bold font-sans text-[#1F1E1D] uppercase tracking-wider mt-4 mb-2">
                {children}
              </h4>
            ),
            p: ({ children }) => (
              <p className="text-sm text-[#33312E] leading-relaxed mb-4 font-sans">
                {children}
              </p>
            ),
            strong: ({ children }) => (
              <strong className="font-bold text-[#1F1E1D] bg-[#F7F4EE] px-1 py-0.5 rounded-none border-b border-[#DA7756]">
                {children}
              </strong>
            ),
            em: ({ children }) => (
              <em className="italic text-[#44403C]">
                {children}
              </em>
            ),
            hr: () => (
              <hr className="my-8 border-t border-[#E5E0D8]" />
            ),
            ul: ({ children }) => (
              <ul className="list-disc pl-6 mb-4 space-y-1.5 text-sm text-[#33312E]">
                {children}
              </ul>
            ),
            ol: ({ children }) => (
              <ol className="list-decimal pl-6 mb-4 space-y-1.5 text-sm text-[#33312E] font-sans">
                {children}
              </ol>
            ),
            li: ({ children }) => (
              <li className="leading-relaxed">
                {children}
              </li>
            ),
            blockquote: ({ children }) => {
              // Custom Callout parsing for GitHub style alerts (> [!NOTE], > [!IMPORTANT], > [!TIP])
              const textContent = String(children);
              const isNote = textContent.includes('[!NOTE]');
              const isTip = textContent.includes('[!TIP]');
              const isImportant = textContent.includes('[!IMPORTANT]');

              let bannerColor = 'border-l-4 border-[#1F1E1D] bg-[#F3EFE7] text-[#1F1E1D]';
              let icon = <Info className="w-4 h-4 text-[#78716C] shrink-0 mt-0.5" />;

              if (isNote) {
                bannerColor = 'border-l-4 border-[#2563EB] bg-[#EFF6FF] text-[#1E3A8A]';
                icon = <Info className="w-4 h-4 text-[#2563EB] shrink-0 mt-0.5" />;
              } else if (isTip) {
                bannerColor = 'border-l-4 border-[#16A34A] bg-[#F0FDF4] text-[#14532D]';
                icon = <Lightbulb className="w-4 h-4 text-[#16A34A] shrink-0 mt-0.5" />;
              } else if (isImportant) {
                bannerColor = 'border-l-4 border-[#DA7756] bg-[#FDF2EE] text-[#9A3412]';
                icon = <AlertCircle className="w-4 h-4 text-[#DA7756] shrink-0 mt-0.5" />;
              }

              return (
                <div className={`p-4 my-4 font-sans text-xs ${bannerColor} flex items-start gap-3 shadow-xs`}>
                  {icon}
                  <div className="flex-1 leading-relaxed">{children}</div>
                </div>
              );
            },
            table: ({ children }) => (
              <div className="overflow-x-auto my-6 border border-[#E5E0D8]">
                <table className="w-full text-left text-xs divide-y divide-[#E5E0D8]">
                  {children}
                </table>
              </div>
            ),
            thead: ({ children }) => (
              <thead className="bg-[#F3EFE7] text-[#1F1E1D] font-mono text-[11px] uppercase">
                {children}
              </thead>
            ),
            tbody: ({ children }) => (
              <tbody className="bg-white divide-y divide-[#E5E0D8]">
                {children}
              </tbody>
            ),
            tr: ({ children }) => (
              <tr className="hover:bg-[#FAF8F5] transition">
                {children}
              </tr>
            ),
            th: ({ children }) => (
              <th className="p-3 font-semibold border-b border-[#E5E0D8]">
                {children}
              </th>
            ),
            td: ({ children }) => (
              <td className="p-3 text-[#33312E] leading-normal font-sans">
                {children}
              </td>
            ),
            code: ({ children }) => (
              <code className="bg-[#F3EFE7] text-[#DA7756] font-mono text-xs px-1.5 py-0.5 border border-[#E5E0D8]">
                {children}
              </code>
            ),
            pre: ({ children }) => (
              <pre className="bg-[#141413] text-[#FAF9F5] p-4 font-mono text-xs overflow-x-auto my-4 border border-[#2E2D2B]">
                {children}
              </pre>
            ),
            input: ({ type, checked }) => {
              if (type === 'checkbox') {
                return (
                  <span className="inline-flex items-center mr-2">
                    <CheckSquare
                      className={`w-4 h-4 ${checked ? 'text-[#2B7A3D]' : 'text-[#A8A29E]'}`}
                    />
                  </span>
                );
              }
              return null;
            },
          }}
        >
          {pageContent}
        </ReactMarkdown>
      </div>
    );
  };

  if (showAllPagesWithBreaks) {
    return (
      <div className={`space-y-6 ${className}`}>
        {rawPages.map((page, i) => (
          <div key={i} className="page-sheet-container">
            {renderSingleMarkdownPage(page, i)}
            {i < rawPages.length - 1 && (
              <div className="my-8 flex items-center justify-center gap-3">
                <div className="h-px bg-[#E5E0D8] flex-1"></div>
                <span className="px-3 py-1 font-mono text-[10px] uppercase text-[#78716C] bg-[#F3EFE7] border border-[#E5E0D8]">
                  Page Break // Next Sheet
                </span>
                <div className="h-px bg-[#E5E0D8] flex-1"></div>
              </div>
            )}
          </div>
        ))}
      </div>
    );
  }

  // Single page rendering
  return (
    <div className={className}>
      {renderSingleMarkdownPage(content)}
    </div>
  );
};
