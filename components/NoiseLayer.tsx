
import React from 'react';

interface NoiseLayerProps {
  opacity?: number;
}

export const NoiseLayer: React.FC<NoiseLayerProps> = ({ opacity = 0.05 }) => {
  return (
    <div className="pointer-events-none absolute inset-0 h-full w-full overflow-hidden">
      <svg className="absolute h-full w-full opacity-[var(--noise-opacity)] brightness-100 contrast-150" style={{ '--noise-opacity': opacity } as React.CSSProperties}>
        <filter id="noiseFilter">
          <feTurbulence 
            type="fractalNoise" 
            baseFrequency="0.6" 
            numOctaves="3" 
            stitchTiles="stitch" 
          />
          {/* Desaturate the noise to ensure it is greyscale */}
          <feColorMatrix type="saturate" values="0"/>
        </filter>
        <rect width="100%" height="100%" filter="url(#noiseFilter)" />
      </svg>
      {/* Optional mix-blend-overlay to interact with background colors better */}
      <div className="absolute inset-0 mix-blend-overlay opacity-50 bg-neutral-900" />
    </div>
  );
};
