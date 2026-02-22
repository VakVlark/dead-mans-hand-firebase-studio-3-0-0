
import React, { useState, useRef, useCallback, useEffect } from 'react';

interface DialPuzzleProps {
  solution: string; // Format: "11-9-14-7"
  context: string;
  onSolve: () => void;
  onClose: () => void;
}

const TOTAL_NUMBERS = 40;
const RADIUS = 130;
const TICK_INNER = 108;
const TICK_OUTER = 120;
const NUMBER_RADIUS = 96;

export const DialPuzzle: React.FC<DialPuzzleProps> = ({ solution, context, onSolve, onClose }) => {
  const [rotation, setRotation] = useState(0);
  const [enteredNumbers, setEnteredNumbers] = useState<number[]>([]);
  const [status, setStatus] = useState<'idle' | 'success' | 'error'>('idle');
  const [isDragging, setIsDragging] = useState(false);
  const dialRef = useRef<SVGSVGElement>(null);
  const lastAngleRef = useRef(0);
  const accumulatedRef = useRef(0);

  const solutionNumbers = solution.split('-').map(Number);
  const currentStep = enteredNumbers.length;
  // Alternate direction: step 0=Right(CW), 1=Left(CCW), 2=Right, 3=Left
  const currentDirection = currentStep % 2 === 0 ? 'CW' : 'CCW';

  const getAngleFromEvent = useCallback((e: React.MouseEvent | MouseEvent | React.TouchEvent | TouchEvent) => {
    if (!dialRef.current) return 0;
    const rect = dialRef.current.getBoundingClientRect();
    const cx = rect.left + rect.width / 2;
    const cy = rect.top + rect.height / 2;
    const clientX = 'touches' in e ? e.touches[0].clientX : (e as MouseEvent).clientX;
    const clientY = 'touches' in e ? e.touches[0].clientY : (e as MouseEvent).clientY;
    return Math.atan2(clientY - cy, clientX - cx) * (180 / Math.PI);
  }, []);

  const handlePointerDown = useCallback((e: React.MouseEvent | React.TouchEvent) => {
    if (status !== 'idle') return;
    setIsDragging(true);
    lastAngleRef.current = getAngleFromEvent(e);
    accumulatedRef.current = 0;
  }, [getAngleFromEvent, status]);

  useEffect(() => {
    if (!isDragging) return;

    const handleMove = (e: MouseEvent | TouchEvent) => {
      e.preventDefault();
      const currentAngle = getAngleFromEvent(e);
      let delta = currentAngle - lastAngleRef.current;

      // Handle wrap-around at +/-180
      if (delta > 180) delta -= 360;
      if (delta < -180) delta += 360;

      setRotation(prev => prev + delta);
      accumulatedRef.current += delta;
      lastAngleRef.current = currentAngle;
    };

    const handleUp = () => {
      setIsDragging(false);
    };

    window.addEventListener('mousemove', handleMove);
    window.addEventListener('mouseup', handleUp);
    window.addEventListener('touchmove', handleMove, { passive: false });
    window.addEventListener('touchend', handleUp);

    return () => {
      window.removeEventListener('mousemove', handleMove);
      window.removeEventListener('mouseup', handleUp);
      window.removeEventListener('touchmove', handleMove);
      window.removeEventListener('touchend', handleUp);
    };
  }, [isDragging, getAngleFromEvent]);

  // Compute which number is at the top (marker position)
  const degreesPerNumber = 360 / TOTAL_NUMBERS;
  // Normalize rotation to 0-360
  const normalizedRotation = ((rotation % 360) + 360) % 360;
  const selectedNumber = Math.round(normalizedRotation / degreesPerNumber) % TOTAL_NUMBERS;

  const handleConfirm = () => {
    if (status !== 'idle' || currentStep >= 4) return;

    const newEntries = [...enteredNumbers, selectedNumber];
    setEnteredNumbers(newEntries);

    if (newEntries.length === 4) {
      // Check solution
      const isCorrect = newEntries.every((n, i) => n === solutionNumbers[i]);
      if (isCorrect) {
        setStatus('success');
        setTimeout(onSolve, 1200);
      } else {
        setStatus('error');
        setTimeout(() => {
          setEnteredNumbers([]);
          setRotation(0);
          setStatus('idle');
        }, 1200);
      }
    }
  };

  const handleReset = () => {
    if (status !== 'idle') return;
    setEnteredNumbers([]);
    setRotation(0);
  };

  // Generate tick marks and numbers
  const ticks = [];
  const numbers = [];
  for (let i = 0; i < TOTAL_NUMBERS; i++) {
    const angle = (i * degreesPerNumber - 90) * (Math.PI / 180);
    const isMajor = i % 5 === 0;

    const innerR = isMajor ? TICK_INNER - 4 : TICK_INNER;
    const x1 = 150 + innerR * Math.cos(angle);
    const y1 = 150 + innerR * Math.sin(angle);
    const x2 = 150 + TICK_OUTER * Math.cos(angle);
    const y2 = 150 + TICK_OUTER * Math.sin(angle);

    ticks.push(
      <line
        key={`tick-${i}`}
        x1={x1} y1={y1} x2={x2} y2={y2}
        stroke={isMajor ? '#c9a44a' : '#666'}
        strokeWidth={isMajor ? 2 : 1}
      />
    );

    if (isMajor) {
      const nx = 150 + NUMBER_RADIUS * Math.cos(angle);
      const ny = 150 + NUMBER_RADIUS * Math.sin(angle);
      numbers.push(
        <text
          key={`num-${i}`}
          x={nx} y={ny}
          textAnchor="middle"
          dominantBaseline="central"
          fill="#c9a44a"
          fontSize="13"
          fontFamily="'Courier Prime', monospace"
          fontWeight="bold"
        >
          {i}
        </text>
      );
    }
  }

  const borderColor = status === 'success' ? '#22c55e' : status === 'error' ? '#ef4444' : '#c9a44a';

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/90 backdrop-blur-md p-4">
      <div className="relative bg-[#1a1a1a] p-8 rounded-xl shadow-2xl border border-[#333] w-full max-w-sm">

        <button
          onClick={onClose}
          className="absolute -top-10 right-0 text-white/50 hover:text-white font-mono"
        >
          [ABORT]
        </button>

        <h3 className="text-center text-xs font-mono uppercase tracking-widest border-b pb-2 mb-4"
          style={{ color: borderColor, borderColor: `${borderColor}44` }}>
          COMBINATION LOCK
        </h3>

        {/* Entered numbers display */}
        <div className="flex justify-center gap-3 mb-6">
          {[0, 1, 2, 3].map(i => (
            <div key={i} className="flex items-center gap-2">
              <div className={`
                w-12 h-12 flex items-center justify-center font-mono text-xl font-bold rounded border-2 transition-all
                ${i < enteredNumbers.length
                  ? (status === 'error' ? 'border-red-500 text-red-500 bg-red-900/20' : status === 'success' ? 'border-green-500 text-green-500 bg-green-900/20' : 'border-[#c9a44a] text-[#c9a44a] bg-[#c9a44a]/10')
                  : i === currentStep
                    ? 'border-white text-white bg-white/5 animate-pulse'
                    : 'border-[#333] text-[#444] bg-black/30'
                }
              `}>
                {i < enteredNumbers.length ? enteredNumbers[i] : (i === currentStep ? selectedNumber : '-')}
              </div>
              {i < 3 && <span className="text-[#444] font-mono text-lg">-</span>}
            </div>
          ))}
        </div>

        {/* Direction indicator */}
        {currentStep < 4 && status === 'idle' && (
          <div className="text-center text-[10px] font-mono uppercase tracking-widest mb-4 text-[#888]">
            Turn {currentDirection === 'CW' ? 'RIGHT \u2192' : '\u2190 LEFT'} to select
          </div>
        )}

        {/* Dial */}
        <div className="flex justify-center mb-6">
          <div className="relative" style={{ width: 300, height: 300 }}>
            {/* Marker / pointer at top */}
            <div className="absolute top-0 left-1/2 -translate-x-1/2 -translate-y-1 z-10">
              <div className="w-0 h-0 border-l-[8px] border-r-[8px] border-t-[16px] border-l-transparent border-r-transparent"
                style={{ borderTopColor: borderColor }} />
            </div>

            <svg
              ref={dialRef}
              viewBox="0 0 300 300"
              width={300}
              height={300}
              className="cursor-grab active:cursor-grabbing select-none"
              onMouseDown={handlePointerDown}
              onTouchStart={handlePointerDown}
            >
              {/* Outer ring */}
              <circle cx="150" cy="150" r={RADIUS} fill="none" stroke="#333" strokeWidth="3" />
              <circle cx="150" cy="150" r={RADIUS + 10} fill="none" stroke="#222" strokeWidth="1" />

              {/* Rotating group */}
              <g transform={`rotate(${-rotation}, 150, 150)`}>
                {/* Inner dial face */}
                <circle cx="150" cy="150" r={TICK_INNER - 8} fill="#111" stroke="#2a2a2a" strokeWidth="1" />

                {/* Radial gradient for brass feel */}
                <defs>
                  <radialGradient id="dialGrad" cx="50%" cy="50%" r="50%">
                    <stop offset="0%" stopColor="#2a2a2a" />
                    <stop offset="80%" stopColor="#1a1a1a" />
                    <stop offset="100%" stopColor="#111" />
                  </radialGradient>
                </defs>
                <circle cx="150" cy="150" r={TICK_INNER - 8} fill="url(#dialGrad)" />

                {/* Ticks */}
                {ticks}

                {/* Numbers */}
                {numbers}

                {/* Center knob */}
                <circle cx="150" cy="150" r="20" fill="#222" stroke="#444" strokeWidth="2" />
                <circle cx="150" cy="150" r="8" fill="#333" stroke="#555" strokeWidth="1" />
              </g>
            </svg>
          </div>
        </div>

        {/* Controls */}
        <div className="flex gap-3">
          <button
            onClick={handleReset}
            disabled={status !== 'idle' || enteredNumbers.length === 0}
            className="flex-1 py-3 font-mono text-sm uppercase tracking-widest border-2 border-red-900/50 text-red-500/80 hover:bg-red-900/20 rounded transition-colors disabled:opacity-30 disabled:cursor-not-allowed"
          >
            Reset
          </button>
          <button
            onClick={handleConfirm}
            disabled={status !== 'idle' || currentStep >= 4}
            className="flex-1 py-3 font-mono text-sm uppercase tracking-widest border-2 rounded transition-colors disabled:opacity-30 disabled:cursor-not-allowed"
            style={{ borderColor: `${borderColor}88`, color: borderColor }}
          >
            Set {currentStep < 4 ? `#${currentStep + 1}` : ''}
          </button>
        </div>

        <div className="text-xs text-gray-500 mt-4 font-sans italic text-center">
          "{context}"
        </div>
      </div>
    </div>
  );
};
