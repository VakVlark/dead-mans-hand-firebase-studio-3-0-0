
import React, { useRef, useLayoutEffect } from 'react';
import gsap from 'gsap';

interface TutorialTipProps {
  content: string;
  id?: string;
  label?: string; // Optional override for the "Tutorial Hint" text
}

const TutorialTipComponent: React.FC<TutorialTipProps> = ({ content, id, label = "Tutorial Hint" }) => {
  const containerRef = useRef<HTMLDivElement>(null);

  useLayoutEffect(() => {
    if (containerRef.current) {
      gsap.fromTo(containerRef.current,
        { opacity: 0, x: -20 },
        { 
          opacity: 1, 
          x: 0, 
          duration: 0.8, 
          ease: "power3.out",
          delay: 1.0 // Show after narrative has started rendering
        }
      );
    }
  }, []);

  return (
    <div 
      id={id} 
      ref={containerRef}
      className="my-6 border-l-4 border-ink pl-4 py-2 bg-paper-dim/30 italic text-ink-light font-typewriter text-sm max-w-lg"
    >
      <span className="block text-blood font-bold text-[10px] tracking-widest uppercase mb-1">
        {label}
      </span>
      {content}
    </div>
  );
};

export const TutorialTip = React.memo(TutorialTipComponent);
TutorialTip.displayName = 'TutorialTip';
