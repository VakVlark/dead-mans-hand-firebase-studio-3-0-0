
import React from 'react';
import { NoiseLayer } from './NoiseLayer';
import { DustLayer } from './DustLayer';
import { Scanlines } from './Scanlines';

export const CinematicBackground: React.FC = () => {
  return (
    <div className="fixed inset-0 z-0 bg-[#050505]">
      {/* 1. Base Gradient - Deep Cinematic Vignette */}
      <div 
        className="absolute inset-0 opacity-100"
        style={{
          background: 'radial-gradient(circle at 50% 30%, #1c1c1c 0%, #0a0a0a 40%, #000000 100%)'
        }}
      />
      
      {/* 2. SVG Noise Filter - Heavy Grain */}
      <NoiseLayer opacity={0.12} />

      {/* 3. Scanlines - The "Noir" thin lines */}
      <Scanlines />

      {/* 4. Canvas Particles - Complex fibers and lens dust */}
      <DustLayer opacity={1.0} />
      
      {/* 5. Final Vignette Overlay */}
      <div className="pointer-events-none absolute inset-0 z-30 bg-[radial-gradient(circle_at_center,transparent_0%,rgba(0,0,0,0.8)_100%)]" />
    </div>
  );
};
