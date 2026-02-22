
import React, { useState, useEffect } from 'react';

interface KeypadPuzzleProps {
  solution: string;
  context: string;
  onSolve: () => void;
  onClose: () => void;
}

export const KeypadPuzzle: React.FC<KeypadPuzzleProps> = ({ solution, context, onSolve, onClose }) => {
  const [input, setInput] = useState("");
  const [status, setStatus] = useState<'idle' | 'success' | 'error'>('idle');

  const handlePress = (num: string) => {
    if (status !== 'idle') return;
    if (input.length < 4) {
      setInput(prev => prev + num);
    }
  };

  const handleClear = () => {
    if (status !== 'idle') return;
    setInput("");
  };

  const handleSubmit = () => {
    if (input === solution) {
      setStatus('success');
      setTimeout(onSolve, 1000);
    } else {
      setStatus('error');
      setTimeout(() => {
        setInput("");
        setStatus('idle');
      }, 800);
    }
  };

  useEffect(() => {
      // Auto submit on 4 chars
      if (input.length === 4 && status === 'idle') {
          handleSubmit();
      }
  }, [input]);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/90 backdrop-blur-md p-4">
      <div className="relative bg-[#1a1a1a] p-8 rounded-xl shadow-2xl border border-[#333] w-full max-w-xs">
        
        <button 
            onClick={onClose}
            className="absolute -top-10 right-0 text-white/50 hover:text-white font-mono"
        >
            [ABORT]
        </button>

        <h3 className="text-center text-xs font-mono text-green-500 mb-6 uppercase tracking-widest border-b border-green-900/50 pb-2">
            SECURITY OVERRIDE
        </h3>
        
        <div className="mb-8 text-center">
            <div className={`
                bg-black font-mono text-3xl tracking-[0.5em] py-4 rounded border-2 transition-colors
                ${status === 'success' ? 'border-green-500 text-green-500' : 
                  status === 'error' ? 'border-red-500 text-red-500' : 
                  'border-green-900 text-green-500'}
            `}>
                {input.padEnd(4, '_')}
            </div>
            <div className="text-xs text-gray-500 mt-2 font-sans italic">
                "{context}"
            </div>
        </div>

        <div className="grid grid-cols-3 gap-4 mb-4">
            {[1, 2, 3, 4, 5, 6, 7, 8, 9].map((num) => (
                <button
                    key={num}
                    onClick={() => handlePress(num.toString())}
                    className="h-16 bg-[#262626] rounded text-white font-mono text-xl hover:bg-[#333] active:bg-[#404040] transition-colors border-b-4 border-[#111] active:border-b-0 active:translate-y-1"
                >
                    {num}
                </button>
            ))}
            <button 
                onClick={handleClear}
                className="h-16 bg-red-900/20 text-red-500 font-bold rounded hover:bg-red-900/40 border-b-4 border-red-900/50 active:border-b-0 active:translate-y-1"
            >
                CLR
            </button>
            <button
                onClick={() => handlePress("0")}
                className="h-16 bg-[#262626] rounded text-white font-mono text-xl hover:bg-[#333] active:bg-[#404040] border-b-4 border-[#111] active:border-b-0 active:translate-y-1"
            >
                0
            </button>
            <button className="h-16 bg-green-900/20 text-green-500 font-bold rounded opacity-50 cursor-not-allowed">
                ENT
            </button>
        </div>
      </div>
    </div>
  );
};
