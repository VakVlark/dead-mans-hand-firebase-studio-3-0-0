
import React, { useEffect, useLayoutEffect, useRef, useState } from 'react';
import gsap from 'gsap';
import { GameState } from '../types';

interface HUDProps {
  state: GameState;
  onMercyEnding: () => void;
  onTimerExpired?: () => void;
}

export const HUD: React.FC<HUDProps> = ({ state, onMercyEnding, onTimerExpired }) => {
  const containerRef = useRef<HTMLDivElement>(null);
  const [isOpen, setIsOpen] = useState(false);
  const [timeRemaining, setTimeRemaining] = useState<number | null>(null);
  const timerExpiredFiredRef = useRef(false);
  // Always hold a fresh reference so the interval closure never captures a stale callback
  const onTimerExpiredRef = useRef(onTimerExpired);
  useEffect(() => { onTimerExpiredRef.current = onTimerExpired; });

  useLayoutEffect(() => {
    // Create a GSAP context for cleanup
    const ctx = gsap.context(() => {
      const mm = gsap.matchMedia();

      // Add media query for desktop only (matches Tailwind 'md')
      mm.add("(min-width: 768px)", () => {
        if (containerRef.current) {
          gsap.fromTo(containerRef.current, 
            { opacity: 0, x: 20, rotation: 5 },
            { opacity: 1, x: 0, rotation: 2, duration: 1, ease: "power3.out", delay: 0.5 }
          );
        }
      });
    }, containerRef); // Scope to container

    return () => ctx.revert(); // Clean up on unmount or resize
  }, []);

  // Countdown timer for solveByTime
  useEffect(() => {
    const solveByTime = state.config?.solveByTime;
    if (!solveByTime) { setTimeRemaining(null); return; }
    const target = new Date(solveByTime).getTime();
    const tick = () => {
      const remaining = Math.max(0, target - Date.now());
      setTimeRemaining(remaining);
      if (remaining <= 0 && !timerExpiredFiredRef.current) {
        timerExpiredFiredRef.current = true;
        onTimerExpiredRef.current?.();
      }
    };
    tick();
    const id = setInterval(tick, 1000);
    return () => clearInterval(id);
  }, [state.config?.solveByTime]);

  const formatTimeRemaining = (ms: number): string => {
    const totalSeconds = Math.floor(ms / 1000);
    const d = Math.floor(totalSeconds / 86400);
    const h = Math.floor((totalSeconds % 86400) / 3600);
    const m = Math.floor((totalSeconds % 3600) / 60);
    const s = totalSeconds % 60;
    const pad = (n: number) => String(n).padStart(2, '0');
    if (d > 0) return `${d}d ${pad(h)}:${pad(m)}:${pad(s)}`;
    return `${pad(h)}:${pad(m)}:${pad(s)}`;
  };

  // Determine Physical Condition String (3 Stages)
  const getCondition = (hp: number) => {
    if (hp > 50) return "GOOD"; 
    if (hp > 20) return "STABLE"; // Widened 'Stable' range
    return "CRITICAL";
  };
  
  // Determine Focus String (4 Stages)
  const getFocusState = (focus: number) => {
      if (focus > 75) return "HYPER";
      if (focus > 40) return "LUCID";
      if (focus > 15) return "HAZE";
      return "FOG";
  };

  // Determine Injury Style based on Status
  const getInjuryStyle = (injury: string) => {
      const lower = injury.toLowerCase();
      const isTreated = lower.includes('bandaged') || lower.includes('stabilized') || lower.includes('stitched') || lower.includes('treated');
      
      if (isTreated) {
          return {
              color: 'text-amber-500',
              label: 'STABILIZED',
              animate: false
          };
      }
      return {
          color: 'text-blood',
          label: 'TRAUMA',
          animate: true
      };
  };

  // Check if we should mask the injury (e.g., player hasn't inspected it yet)
  const isInjuryHidden = state.story.chapterId === 'chapter-intro' && state.story.checkpointIndex === 0;

  return (
    <>
      {/* Mobile Toggle Button (Like Director) */}
      <button 
        onClick={() => setIsOpen(!isOpen)}
        className="md:hidden fixed top-2 right-2 z-50 p-2 bg-red-900/80 border border-red-500/30 text-red-100 hover:text-white text-xs font-mono opacity-90 hover:opacity-100 transition-all rounded shadow-md transform -rotate-2 active:scale-95"
      >
        {isOpen ? 'CLOSE FILE' : 'DOSSIER'}
      </button>

      {/* Main HUD Container */}
      <div 
        ref={containerRef}
        className={`fixed top-12 right-6 z-40 flex flex-col items-end transition-opacity duration-300 md:opacity-100 md:pointer-events-auto
          ${isOpen ? 'opacity-100 pointer-events-auto' : 'opacity-0 pointer-events-none'}
        `}
      >
        {/* Paper Card Effect */}
        <div 
          className="bg-paper shadow-xl p-6 w-72 border border-paper-dim relative transform rotate-2"
          style={{ boxShadow: '2px 4px 12px rgba(0,0,0,0.15)' }}
        >
          {/* Paperclip visual */}
          <div className="absolute -top-3 right-8 w-4 h-12 bg-gray-400 rounded-full opacity-80 shadow-sm z-10 border border-gray-500"></div>

          {/* Header */}
          <div className="border-b-2 border-ink-faint mb-4 pb-2">
            <div className="text-ink-light font-typewriter text-[10px] tracking-widest uppercase">
              Subject Dossier
            </div>
            <div className="text-ink font-typewriter text-lg font-bold uppercase tracking-tighter">
              {state.identity.name || 'UNKNOWN MALE'}
            </div>
          </div>

          {/* Vitals */}
          <div className="mb-6 space-y-1 font-typewriter">
            <StatusLine 
                label="HEALTH" 
                value={`${state.resources.health}/100 (${getCondition(state.resources.health)})`} 
                highlight={state.resources.health <= 20} 
            />
            <StatusLine 
                label="FOCUS" 
                value={`${state.resources.focus}% (${getFocusState(state.resources.focus)})`} 
            />
            <StatusLine label="LOC" value={state.location} isLong />
            
            {/* INJURY DISPLAY */}
            {state.currentInjury && state.currentInjury.trim().length > 0 && (
                (() => {
                    const style = getInjuryStyle(state.currentInjury);
                    // MASK LOGIC
                    const displayText = isInjuryHidden ? "UNEXAMINED SOURCE" : state.currentInjury;
                    
                    return (
                        <div className={`mt-2 pt-1 border-t border-ink-faint/20 text-xs ${style.animate && !isInjuryHidden ? 'animate-pulse' : ''}`}>
                            <span className="text-ink-light block text-[9px] uppercase tracking-widest">{style.label}</span>
                            <span className={`${style.color} font-bold uppercase drop-shadow-sm`}>{displayText}</span>
                        </div>
                    );
                })()
            )}
          </div>

          {/* SOLVE BY - countdown timer */}
          {state.config?.solveByTime && timeRemaining !== null && (
            <div className="mt-3 pt-2 border-t-2 border-dotted border-blood/40">
              <div className="text-ink-light font-sans font-bold text-[9px] uppercase tracking-widest mb-1">
                Solve By
              </div>
              {timeRemaining > 0 ? (
                <div className="text-blood font-typewriter font-bold text-xl tracking-wider tabular-nums animate-pulse">
                  {formatTimeRemaining(timeRemaining)}
                </div>
              ) : (
                <div>
                  <div className="text-blood font-typewriter font-bold text-[10px] uppercase tracking-widest mb-2 animate-pulse">
                    TIME HAS EXPIRED
                  </div>
                  <button
                    onClick={onMercyEnding}
                    className="w-full py-2 px-3 bg-blood text-white font-typewriter font-bold text-[10px] uppercase tracking-widest border border-blood/60 hover:bg-blood/80 transition-colors"
                  >
                    MERCY - SHOW ENDING
                  </button>
                </div>
              )}
            </div>
          )}

          {/* TURNS LEFT - shown once warning has been triggered */}
          {state.turnsWarningTriggered && state.config?.limits?.maxTurns && (
            <div className="mt-1 pt-1 border-t border-blood/30">
              <StatusLine
                label="TURNS LEFT"
                value={`${Math.max(0, state.config.limits.maxTurns - state.turnCount)}`}
                highlight={true}
              />
            </div>
          )}

          {/* Capabilities (Stats) */}
          <div className="mb-4">
            <div className="text-ink-light font-sans font-bold text-[10px] uppercase mb-2 tracking-widest">
              Assessment
            </div>
            <div className="grid grid-cols-2 gap-y-1 gap-x-4 font-typewriter text-xs text-ink">
              <div className="flex justify-between border-b border-ink-faint/30 pb-1"><span>MIGHT</span> <span className="font-bold">{state.stats.might}</span></div>
              <div className="flex justify-between border-b border-ink-faint/30 pb-1"><span>GUILE</span> <span className="font-bold">{state.stats.guile}</span></div>
              <div className="flex justify-between border-b border-ink-faint/30 pb-1"><span>NERVE</span> <span className="font-bold">{state.stats.nerve}</span></div>
              <div className="flex justify-between border-b border-ink-faint/30 pb-1"><span>WIT</span> <span className="font-bold">{state.stats.wit}</span></div>
            </div>
          </div>

          {/* Inventory */}
          <div className="mb-4 pt-2 border-t-2 border-dotted border-ink-faint/50">
            <div className="text-ink-light font-sans font-bold text-[10px] uppercase mb-1 tracking-widest">
              Possessions
            </div>
            {state.inventory.length > 0 ? (
              <ul className="text-left space-y-1">
                {state.inventory.map((item, i) => (
                  <li key={i} className="text-xs font-typewriter text-ink border-b border-ink-faint/20 pb-0.5">
                    - {item}
                  </li>
                ))}
              </ul>
            ) : (
              <div className="text-xs font-typewriter text-ink-light italic">Empty</div>
            )}
          </div>

          {/* Traits */}
          {state.traits.length > 0 && (
            <div className="mt-2 pt-2 border-t-2 border-dotted border-ink-faint/50">
              <div className="text-ink-light font-sans font-bold text-[10px] uppercase mb-1 tracking-widest">
                Notes
              </div>
              <ul className="text-right space-y-1">
                {state.traits.map((trait, i) => (
                  <li key={i} className="text-xs font-typewriter text-blood italic">
                    "{trait}"
                  </li>
                ))}
              </ul>
            </div>
          )}

        </div>
      </div>
    </>
  );
};

const StatusLine: React.FC<{ label: string; value: string; highlight?: boolean; isLong?: boolean }> = ({ label, value, highlight, isLong }) => (
  <div className={`flex ${isLong ? 'flex-col items-start' : 'justify-between items-center'} text-xs`}>
    <span className="text-ink-light">{label}:</span>
    <span className={`${highlight ? 'text-blood font-bold' : 'text-ink'} ${isLong ? 'mt-1 text-ink font-bold' : ''}`}>
      {value}
    </span>
  </div>
);
