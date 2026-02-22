
import React, { useRef, useLayoutEffect } from 'react';
import gsap from 'gsap';

interface SystemMessageProps {
  content: string;
  type?: 'info' | 'warning' | 'critical' | 'checkpoint';
  label?: string; // Optional override
  id?: string;
}

const SystemMessageComponent: React.FC<SystemMessageProps> = ({ content, type = 'info', label, id }) => {
  const msgRef = useRef<HTMLDivElement>(null);

  useLayoutEffect(() => {
    if (msgRef.current) {
      if (type === 'checkpoint') {
        gsap.fromTo(msgRef.current,
          { opacity: 0, scale: 0.95, y: 10 },
          { 
            opacity: 1, 
            scale: 1, 
            y: 0, 
            duration: 1.0, 
            ease: "power2.out",
            delay: 0.2 
          }
        );
      } else {
        // Stamp effect for regular messages
        gsap.fromTo(msgRef.current, 
          { opacity: 0, scale: 1.2, rotation: -2 },
          { 
            opacity: 1, 
            scale: 1, 
            rotation: 0, 
            duration: 0.5, 
            ease: "back.out(1.7)",
            delay: 0.8 
          }
        );
      }
    }
  }, [type]);

  // --- CHECKPOINT LAYOUT (REFINED) ---
  if (type === 'checkpoint') {
      return (
          <div 
             id={id}
             ref={msgRef}
             className="relative my-10 mx-auto w-[90%] md:w-[80%] opacity-0 scroll-mt-32"
          >
              <div className="bg-[#121212] border border-ink-faint/30 shadow-[0_0_25px_rgba(0,0,0,0.6)] py-6 px-8 flex flex-col items-center justify-center gap-3 transform transition-transform hover:scale-[1.01]">
                  
                  {/* Top Label */}
                  <div className="text-blood text-sm md:text-lg font-mono font-bold tracking-[0.3em] uppercase border-b-2 border-blood/20 pb-2 mb-1 text-center w-full">
                      {label || 'Checkpoint Reached'}
                  </div>
                  
                  {/* Scene Title */}
                  <div className="text-lg md:text-xl text-ink-light font-display uppercase tracking-[0.15em] text-center leading-relaxed text-shadow-sm">
                      {content}
                  </div>
              </div>
          </div>
      );
  }

  // --- STANDARD LAYOUT ---
  const styles = 
    type === 'critical' ? 'text-blood border-blood' :
    type === 'warning' ? 'text-ink border-ink' :
    'text-ink-light border-ink-faint';

  let resolvedLabel = label;
  if (!resolvedLabel) {
    resolvedLabel = 
      type === 'critical' ? 'CRITICAL CONDITION' : 
      type === 'warning' ? 'WARNING' : 
      'OBSERVATION';
  }

  // --- ICON LOGIC ---
  const getIcon = () => {
    const text = content.toUpperCase();
    
    // Trauma / Critical
    if (text.includes("TRAUMA") || type === 'critical') {
      return (
        <svg className="w-4 h-4 mr-2" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
          <path d="M12 2v4M12 18v4M4.93 4.93l2.83 2.83M16.24 16.24l2.83 2.83M2 12h4M18 12h4M4.93 19.07l2.83-2.83M16.24 7.76l2.83-2.83"/>
        </svg>
      );
    }
    // Health
    if (text.includes("HEALTH")) {
      return (
        <svg className="w-4 h-4 mr-2" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
          <path d="M22 12h-4l-3 9L9 3l-3 9H2" />
        </svg>
      );
    }
    // Focus
    if (text.includes("FOCUS")) {
      return (
        <svg className="w-4 h-4 mr-2" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
          <path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z" />
          <circle cx="12" cy="12" r="3" />
        </svg>
      );
    }
    // Items / Inventory
    if (text.includes("ITEM") || text.includes("FOUND")) {
      return (
        <svg className="w-4 h-4 mr-2" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
          <path d="M21 16V8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16z" />
          <polyline points="3.27 6.96 12 12.01 20.73 6.96" />
          <line x1="12" y1="22.08" x2="12" y2="12" />
        </svg>
      );
    }
    // Traits
    if (text.includes("TRAIT")) {
      return (
        <svg className="w-4 h-4 mr-2" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
          <path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2" />
          <circle cx="12" cy="7" r="4" />
        </svg>
      );
    }
    
    // Default Observation
    return (
      <svg className="w-4 h-4 mr-2" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
        <circle cx="11" cy="11" r="8" />
        <line x1="21" y1="21" x2="16.65" y2="16.65" />
      </svg>
    );
  };

  // Split content logic:
  // We assume content comes in as "MAIN MESSAGE\nReason text"
  const parts = content.split('\n');
  const mainText = parts[0];
  // Join rest in case there are multiple newlines in the reason
  const subText = parts.length > 1 ? parts.slice(1).join(' ').replace(/^"|"$/g, '') : null;

  return (
    <div 
      id={id}
      ref={msgRef}
      className={`font-typewriter text-sm md:text-base border-2 p-4 my-8 max-w-xl mx-auto text-center uppercase tracking-widest transform -rotate-1 shadow-sm bg-paper-dark scroll-mt-32 ${styles}`}
      style={{ borderStyle: 'solid', borderWidth: '3px' }}
    >
      <div className="flex items-center justify-center mb-2 opacity-60 text-ink-light">
          {getIcon()}
          <span className="text-[10px] font-sans font-bold tracking-[0.3em]">
            {resolvedLabel}
          </span>
      </div>
      
      {/* Main Message */}
      <div className="leading-relaxed">
        {mainText}
      </div>

      {/* Sub Message (Reason) */}
      {subText && (
        <div className="mt-2 text-xs md:text-sm text-ink-light opacity-80 font-serif italic tracking-normal normal-case border-t border-ink-faint/30 pt-2 mx-6">
          "{subText}"
        </div>
      )}
    </div>
  );
};

export const SystemMessage = React.memo(SystemMessageComponent);
SystemMessage.displayName = 'SystemMessage';
