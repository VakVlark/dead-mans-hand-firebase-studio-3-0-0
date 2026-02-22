
import React from 'react';

export const BleedingQuestionMark: React.FC = () => {
  return (
    <div className="flex flex-col justify-center items-center w-full min-h-[55vh] pb-8 animate-[fadeIn_3s_ease-out] select-none pointer-events-none">
      <style>{`
        @keyframes fadeIn {
          from { opacity: 0; }
          to { opacity: 1; }
        }
      `}</style>
      <div className="relative transform scale-150 md:scale-100">
        <svg width="140" height="200" viewBox="0 0 100 160" className="overflow-visible">
          <defs>
            {/* Gradient for the main shape */}
            <linearGradient id="blood-gradient" x1="0%" y1="0%" x2="0%" y2="100%">
              <stop offset="0%" stopColor="#b91c1c" /> 
              <stop offset="60%" stopColor="#7f1d1d" />
              <stop offset="100%" stopColor="#450a0a" />
            </linearGradient>
            
            {/* Glow effect */}
            <filter id="glow-mark">
                <feGaussianBlur stdDeviation="3" result="coloredBlur"/>
                <feMerge>
                    <feMergeNode in="coloredBlur"/>
                    <feMergeNode in="SourceGraphic"/>
                </feMerge>
            </filter>
          </defs>

          {/* The Question Mark Text */}
          <text 
            x="50" 
            y="100" 
            fontFamily="'Cinzel', serif" 
            fontSize="140" 
            fontWeight="700" 
            textAnchor="middle" 
            fill="url(#blood-gradient)"
            filter="url(#glow-mark)"
            style={{ textShadow: '0px 4px 20px rgba(185, 28, 28, 0.4)' }}
          >
            ?
          </text>

          {/* Animated Drip */}
          {/* Starting from the approximate location of the dot of the question mark */}
          <path fill="#7f1d1d" opacity="0.9">
             {/* Morphing shape from a small bump to a long drop */}
             <animate 
                attributeName="d" 
                values="
                  M50 115 Q 50 115 50 115; 
                  M50 115 Q 45 125 50 135; 
                  M50 120 Q 52 140 50 160
                " 
                dur="3s" 
                repeatCount="indefinite"
                calcMode="spline"
                keySplines="0.4 0 0.2 1; 0.4 0 0.2 1"
                begin="0s"
             />
             {/* Falling motion */}
             <animate
                attributeName="transform"
                attributeType="XML"
                type="translate"
                values="0 0; 0 5; 0 20"
                dur="3s"
                repeatCount="indefinite"
                calcMode="spline"
                keySplines="0.4 0 0.2 1; 0.4 0 0.2 1"
             />
             {/* Fade out at the end */}
             <animate
                attributeName="opacity"
                values="0; 1; 1; 0"
                keyTimes="0; 0.1; 0.8; 1"
                dur="3s"
                repeatCount="indefinite"
             />
          </path>
          
          {/* Static puddle/dot reinforcement */}
          <circle cx="50" cy="115" r="2" fill="#7f1d1d" opacity="0.6">
             <animate attributeName="opacity" values="0.6;0.3;0.6" dur="3s" repeatCount="indefinite" />
          </circle>
        </svg>
      </div>
    </div>
  );
};
