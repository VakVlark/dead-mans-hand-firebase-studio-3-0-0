
import React from 'react';

export const Scanlines: React.FC = () => {
  return (
    <div className="pointer-events-none absolute inset-0 z-20 h-full w-full overflow-hidden select-none">
      {/* Horizontal scanlines - thickened lines (from 4px cycle to 5px cycle with 3px dark line) */}
      <div 
        className="absolute inset-0 opacity-[0.15]"
        style={{
          backgroundImage: 'repeating-linear-gradient(to bottom, transparent 0px, transparent 2px, #000000 2px, #000000 5px)'
        }}
      />
      {/* Subtle vertical interlace */}
      <div 
        className="absolute inset-0 opacity-[0.05]"
        style={{
          backgroundImage: 'repeating-linear-gradient(to right, transparent 0px, transparent 2px, #000000 2px, #000000 4px)'
        }}
      />
    </div>
  );
};
