import React, { useState, useEffect } from 'react';
import { api } from '../services/api';
import { LibraryItem } from '../types';
import { BookOpen, ArrowLeft, Play } from 'lucide-react';
import { MarkdownDocument } from './MarkdownDocument';
import { CoursePlayerView } from './CoursePlayerView';

export const LibraryView: React.FC = () => {
  const [items, setItems] = useState<LibraryItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedItem, setSelectedItem] = useState<LibraryItem | null>(null);

  useEffect(() => {
    api
      .getLibrary()
      .then((data) => setItems(data.library))
      .catch(console.error)
      .finally(() => setLoading(false));
  }, []);

  if (selectedItem) {
    // If COURSE, open Udemy-style video player & tracking runtime
    if (selectedItem.type === 'COURSE') {
      return (
        <CoursePlayerView
          productId={selectedItem.productId}
          onBack={() => setSelectedItem(null)}
        />
      );
    }

    return (
      <div className="space-y-6">
        <button
          onClick={() => setSelectedItem(null)}
          className="text-xs font-mono text-[#DA7756] hover:underline flex items-center gap-2 uppercase font-medium"
        >
          <ArrowLeft className="w-4 h-4" /> Back to My Library
        </button>

        <div className="border border-[#E5E0D8] bg-white p-6 sm:p-8">
          <div className="flex items-center justify-between border-b border-[#E5E0D8] pb-4 mb-6">
            <div>
              <span className="text-[10px] font-mono font-medium text-[#DA7756] border border-[#F3C4B3] px-2 py-0.5 bg-[#FDF2EE] uppercase">
                [{selectedItem.type}] UNLOCKED
              </span>
              <h1 className="text-xl sm:text-2xl font-semibold text-[#1F1E1D] mt-2 font-sans">
                {selectedItem.title}
              </h1>
              <div className="text-xs font-sans text-[#78716C] mt-1">
                Creator: {selectedItem.merchantName} | Category: {selectedItem.category}
              </div>
            </div>
            <div className="text-right font-mono text-xs text-[#78716C]">
              Purchased: {new Date(selectedItem.grantedAt).toLocaleDateString()}
            </div>
          </div>

          {/* Render Digital Content using MarkdownDocument */}
          <div className="bg-[#FAF8F5] p-2 sm:p-6">
            {selectedItem.content ? (
              <MarkdownDocument content={selectedItem.content} showAllPagesWithBreaks={true} />
            ) : (
              <div className="text-[#A8A29E] italic text-xs font-mono p-6">
                No digital content attached to this virtual item.
              </div>
            )}
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="border border-[#E5E0D8] bg-[#F3EFE7] p-6 blueprint-card bg-grid-fine relative overflow-hidden">
        <div className="relative z-10">
          <div className="text-xs font-mono font-medium text-[#DA7756] tracking-wider uppercase mb-1">
            ENTITLEMENT VAULT // VERIFIED ASSETS
          </div>
          <h1 className="text-2xl font-semibold text-[#1F1E1D] uppercase font-sans">
            My Purchased Library
          </h1>
          <p className="font-sans text-xs text-[#57534E] mt-1">
            All courses, written ebooks, and virtual tool licenses unlocked for your verified account.
          </p>
        </div>
      </div>

      {loading ? (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {[1, 2].map((i) => (
            <div key={i} className="border border-[#E5E0D8] bg-white p-6 h-32 animate-pulse" />
          ))}
        </div>
      ) : items.length === 0 ? (
        <div className="border border-[#E5E0D8] bg-white p-12 text-center">
          <BookOpen className="w-10 h-10 text-[#A8A29E] mx-auto mb-3" />
          <div className="text-sm font-semibold text-[#78716C] mb-2">VAULT EMPTY</div>
          <p className="font-sans text-xs text-[#78716C]">
            You have not purchased any virtual courses or ebooks yet. Browse the marketplace to find curated content!
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {items.map((item) => (
            <div
              key={item.accessId}
              className="border border-[#E5E0D8] hover:border-[#DA7756] bg-white p-6 flex flex-col justify-between transition blueprint-card shadow-subtle"
            >
              <div>
                <div className="flex items-center justify-between mb-3">
                  <span className="text-[10px] font-mono font-medium px-2 py-0.5 border border-[#E5E0D8] bg-[#FAF8F5] text-[#DA7756] uppercase">
                    [{item.type}]
                  </span>
                  <span className="font-mono text-[10px] text-[#78716C]">
                    {new Date(item.grantedAt).toLocaleDateString()}
                  </span>
                </div>

                <h3 className="font-sans text-base font-semibold text-[#1F1E1D] mb-2 line-clamp-1">
                  {item.title}
                </h3>
                <p className="font-sans text-xs text-[#57534E] mb-4">
                  By {item.merchantName} • {item.category}
                </p>
              </div>

              <button
                onClick={() => setSelectedItem(item)}
                className="w-full bg-[#FAF8F5] hover:bg-[#1F1E1D] hover:text-white text-[#1F1E1D] font-mono font-medium text-xs uppercase py-2.5 border border-[#1F1E1D] transition flex items-center justify-center gap-2"
              >
                {item.type === 'COURSE' ? (
                  <>
                    <Play className="w-3.5 h-3.5 text-[#DA7756]" />
                    <span>START VIDEO COURSE</span>
                  </>
                ) : (
                  <>
                    <BookOpen className="w-3.5 h-3.5" />
                    <span>OPEN & READ CONTENT</span>
                  </>
                )}
              </button>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};
