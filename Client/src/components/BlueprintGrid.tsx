import React from 'react';

interface BlueprintGridProps {
  className?: string;
  dark?: boolean;
}

export const BlueprintGrid: React.FC<BlueprintGridProps> = ({ className = '', dark = false }) => {
  return (
    <div className={`pointer-events-none select-none overflow-hidden ${className}`}>
      {/* 2D Coordinate Grid Lines */}
      <div
        className={`absolute inset-0 ${
          dark ? 'bg-grid-fine-dark opacity-60' : 'bg-grid-fine opacity-80'
        }`}
      />

      {/* 12-Column Blueprint Guidelines with + Crosshairs */}
      <div className="absolute inset-0 max-w-7xl mx-auto px-4 sm:px-6 grid grid-cols-6 sm:grid-cols-12 pointer-events-none">
        {Array.from({ length: 12 }).map((_, i) => (
          <div
            key={i}
            className={`border-r h-full relative ${
              dark ? 'border-[#FAF9F5]/[0.04]' : 'border-[#1F1E1D]/[0.04]'
            }`}
          >
            <span
              className={`absolute top-16 -right-[3px] text-[9px] font-mono select-none ${
                dark ? 'text-[#D97757]/40' : 'text-[#DA7756]/40'
              }`}
            >
              +
            </span>
            <span
              className={`absolute top-1/2 -right-[3px] text-[9px] font-mono select-none ${
                dark ? 'text-[#D97757]/40' : 'text-[#DA7756]/40'
              }`}
            >
              +
            </span>
            <span
              className={`absolute bottom-24 -right-[3px] text-[9px] font-mono select-none ${
                dark ? 'text-[#D97757]/40' : 'text-[#DA7756]/40'
              }`}
            >
              +
            </span>
          </div>
        ))}
      </div>
    </div>
  );
};
