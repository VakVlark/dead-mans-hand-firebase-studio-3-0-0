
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

    // Select all word spans
    const words = containerRef.current.querySelectorAll('.word');

    // Animate words: "Rolling" effect
    // We delay slightly to allow the screen to scroll to position first
    gsap.fromTo(
      words,
      { 
        opacity: 0, 
        y: 5,
        filter: 'blur(2px)' // Slight blur for that "forming" thought look
      },
      { 
        opacity: 1, 
        y: 0, 
        filter: 'blur(0px)',
        duration: 0.8, 
        stagger: 0.04, // Rolling speed: distinct but fluid
        ease: "power2.out",
        delay: 0.4 // Wait for scroll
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
               <span key={wIdx} className="word inline-block opacity-0 mr-[0.3em]">
                 {word}
               </span>
             ))}
          </p>
        );
      })}
    </div>
  );
};
