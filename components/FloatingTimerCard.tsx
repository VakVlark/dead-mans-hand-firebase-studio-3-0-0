
import React, { useEffect, useState } from 'react';
import { GameConfig } from '../types';

interface FloatingTimerCardProps {
  config: GameConfig;
}

const formatTime = (ms: number): string => {
  if (ms <= 0) return '00:00:00';
  const totalSeconds = Math.floor(ms / 1000);
  const d = Math.floor(totalSeconds / 86400);
  const h = Math.floor((totalSeconds % 86400) / 3600);
  const m = Math.floor((totalSeconds % 3600) / 60);
  const s = totalSeconds % 60;
  const pad = (n: number) => String(n).padStart(2, '0');
  if (d > 0) return `${d}d ${pad(h)}:${pad(m)}:${pad(s)}`;
  return `${pad(h)}:${pad(m)}:${pad(s)}`;
};

export const FloatingTimerCard: React.FC<FloatingTimerCardProps> = ({ config }) => {
  const [timeRemaining, setTimeRemaining] = useState<number>(0);

  useEffect(() => {
    if (!config.solveByTime) return;
    const target = new Date(config.solveByTime).getTime();
    const tick = () => setTimeRemaining(Math.max(0, target - Date.now()));
    tick();
    const id = setInterval(tick, 1000);
    return () => clearInterval(id);
  }, [config.solveByTime]);

  if (!config.solveByTime) return null;

  const expired = timeRemaining <= 0;

  return (
    <>
      <style>{`
        @keyframes float-memory {
          0%, 100% { transform: translateY(0) rotate(-0.5deg); }
          50%       { transform: translateY(-9px) rotate(0.5deg); }
        }
        .animate-float-memory {
          animation: float-memory 6s ease-in-out infinite;
        }
      `}</style>
      <div className="flex justify-center my-6 pointer-events-none select-none">
        <div className="animate-float-memory text-center space-y-2">
          <div className="font-typewriter text-xs uppercase tracking-[0.4em] text-blood/70">
            Time to Solve
          </div>
          <div className={`font-display text-4xl md:text-5xl tabular-nums tracking-widest font-bold ${expired ? 'text-blood/40 line-through' : 'text-blood'}`}>
            {expired ? 'EXPIRED' : formatTime(timeRemaining)}
          </div>
          <div className="font-typewriter text-[10px] uppercase tracking-[0.35em] text-ink-light/60">
            Set by your Benefactor
          </div>
        </div>
      </div>
    </>
  );
};
