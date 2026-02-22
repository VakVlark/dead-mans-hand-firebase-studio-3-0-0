
import React, { useState, useEffect } from 'react';
import { LOADER_PHRASES, LOADER_ICONS } from '../data/loaderContent';

// CONFIGURATION: Set to 'false' to hide the model indicator (FLASH/PRO)
const SHOW_MODEL_BADGE = true;

interface ThinkingLoaderProps {
  model: string;
}

export const ThinkingLoader: React.FC<ThinkingLoaderProps> = ({ model }) => {
  const [phraseIndex, setPhraseIndex] = useState(0);
  const [iconIndex, setIconIndex] = useState(0);
  const [isVisible, setIsVisible] = useState(true);

  // Safety check for empty content to prevent crashes
  if (!LOADER_PHRASES?.length || !LOADER_ICONS?.length) {
    return (
      <div className="flex items-center gap-2 mt-6 ml-4 text-ink-light opacity-50 font-typewriter text-xs animate-pulse">
        Processing...
      </div>
    );
  }

  useEffect(() => {
    // Randomize start
    setPhraseIndex(Math.floor(Math.random() * LOADER_PHRASES.length));
    setIconIndex(Math.floor(Math.random() * LOADER_ICONS.length));

    const cycleInterval = setInterval(() => {
      // 1. Fade Out
      setIsVisible(false);

      // 2. Wait for fade out, then swap content and Fade In
      setTimeout(() => {
        setPhraseIndex(prev => (prev + 1) % LOADER_PHRASES.length);
        setIconIndex(prev => (prev + 1) % LOADER_ICONS.length);
        setIsVisible(true);
      }, 500); // Matches transition duration

    }, 3500); // How long to stay on one phrase

    return () => clearInterval(cycleInterval);
  }, []);

  const isPro = model.includes('pro');

  return (
    <div className="flex flex-col items-start gap-2 mt-6 ml-4">
      <div className="flex items-center gap-4 text-ink-light opacity-80">
        
        {/* Animated Icon Container */}
        <div 
          className={`w-8 h-8 text-blood transition-all duration-500 transform ${
            isVisible ? 'opacity-100 scale-100 rotate-0' : 'opacity-0 scale-75 -rotate-12'
          }`}
        >
          {LOADER_ICONS[iconIndex]}
        </div>

        {/* Text Container */}
        <div className="flex flex-col justify-center min-h-[2rem]">
          <div 
            className={`font-typewriter text-sm md:text-base tracking-widest transition-all duration-500 flex items-center gap-3 ${
              isVisible ? 'opacity-100 translate-x-0' : 'opacity-0 translate-x-2'
            }`}
          >
            {LOADER_PHRASES[phraseIndex]}
            
            {SHOW_MODEL_BADGE && (
              <span className="text-[9px] font-sans font-bold text-ink-faint border border-ink-faint/30 px-1.5 py-0.5 rounded-sm bg-black/20 opacity-70">
                {isPro ? 'PRO' : 'FLASH'}
              </span>
            )}
          </div>
        </div>
      </div>
      
      {/* Progress Line */}
      <div className="w-48 h-[1px] bg-ink-faint/20 mt-2 overflow-hidden relative">
          <div className="absolute top-0 left-0 h-full w-full bg-gradient-to-r from-transparent via-blood to-transparent animate-[shimmer_2s_infinite] opacity-50"></div>
      </div>
      
      <style>{`
        @keyframes shimmer {
          0% { transform: translateX(-100%); }
          100% { transform: translateX(100%); }
        }
      `}</style>
    </div>
  );
};
