
import React, { useLayoutEffect, useRef } from 'react';
import gsap from 'gsap';

interface NarrativeBlockProps {
  text: string;
  id?: string;
}

export const NarrativeBlock: React.FC<NarrativeBlockProps> = ({ text, id }) => {
  const containerRef = useRef<HTMLDivElement>(null);

  useLayoutEffect(() => {
    if (!containerRef.current) return;

    const words = containerRef.current.querySelectorAll('.word');
    const mobileViewport = window.matchMedia('(max-width: 768px)').matches;
    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    if (reducedMotion) {
      gsap.set(words, { opacity: 1, y: 0 });
      return;
    }

    gsap.fromTo(
      words,
      { 
        opacity: 0, 
        y: mobileViewport ? 3 : 5
      },
      { 
        opacity: 1, 
        y: 0, 
        duration: mobileViewport ? 0.45 : 0.8, 
        stagger: mobileViewport ? 0.022 : 0.04,
        ease: "power2.out",
        delay: mobileViewport ? 0.14 : 0.4
      }
    );
  }, []);

  return (
    <div id={id} ref={containerRef} className="font-mono text-lg md:text-xl leading-relaxed text-ink my-4 space-y-6 max-w-2xl scroll-mt-32">
      {text.split('\n').map((paragraph, pIdx) => {
        if (paragraph.trim().length === 0) return <div key={pIdx} className="h-4" />;
        
        // Split paragraph into words to animate individually but flow naturally
        return (
          <p key={pIdx} className="block relative">
             {paragraph.split(' ').map((word, wIdx) => (
               <span key={wIdx} className="word inline-block opacity-0 mr-[0.3em]" style={{ willChange: 'transform, opacity' }}>
                 {word}
               </span>
             ))}
          </p>
        );
      })}
    </div>
  );
};
