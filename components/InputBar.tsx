
import React, { useState, useRef, useEffect } from 'react';

interface InputBarProps {
  onSubmit: (thought: string) => void;
  isLoading: boolean;
  disabled?: boolean;
  placeholder?: string;
  suggestions?: string[];
  isSpectator?: boolean;
}

export const InputBar: React.FC<InputBarProps> = ({ onSubmit, isLoading, disabled = false, placeholder = "Form a thought...", suggestions = [], isSpectator = false }) => {
  const [input, setInput] = useState('');
  const inputRef = useRef<HTMLInputElement>(null);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (input.trim() && !isLoading && !disabled) {
      onSubmit(input);
      setInput('');
      // CRITICAL FOR MOBILE: Dismiss the keyboard so the user can read the response.
      // DESKTOP: Keep focus (or let it be handled by disabled state), but don't force blur.
      if (inputRef.current && window.matchMedia('(max-width: 768px)').matches) {
        inputRef.current.blur();
      }
    }
  };

  const handleSuggestionClick = (text: string) => {
      setInput(text);
      if (inputRef.current) {
          inputRef.current.focus();
      }
  };

  useEffect(() => {
    if (disabled && inputRef.current) {
      inputRef.current.blur();
    } else if (!disabled && !isLoading && inputRef.current) {
        // AUTO-FOCUS ON DESKTOP ONLY
        // We want the user to be ready to type the next command immediately on desktop
        if (window.matchMedia('(min-width: 768px)').matches) {
            // Slight delay to ensure the disabled attribute is removed from DOM
            setTimeout(() => {
                inputRef.current?.focus();
            }, 50);
        }
    }
  }, [disabled, isLoading]);

  if (isSpectator) {
      return (
          <div className="fixed bottom-0 left-0 w-full p-6 pb-8 z-50 bg-[#111] border-t-4 border-double border-ink/30 shadow-[0_-10px_30px_rgba(0,0,0,1)]">
              <div className="max-w-3xl mx-auto text-center flex flex-col items-center gap-2">
                  <div className="flex items-center gap-3 mb-1">
                      <div className="w-2 h-2 bg-red-500 rounded-full animate-pulse shadow-[0_0_8px_rgba(239,68,68,0.8)]"></div>
                      <div className="font-mono text-sm text-ink tracking-[0.2em] uppercase font-bold text-shadow-sm">
                          Live Surveillance Feed
                      </div>
                      <div className="w-2 h-2 bg-red-500 rounded-full animate-pulse shadow-[0_0_8px_rgba(239,68,68,0.8)]"></div>
                  </div>
                  
                  <div className="font-typewriter text-xs text-ink-light opacity-60 tracking-widest uppercase bg-black/60 px-6 py-2 border border-ink-faint rounded-sm">
                      /// Input Terminal Locked ///
                  </div>
              </div>
          </div>
      );
  }

  return (
    <div className={`fixed bottom-0 left-0 w-full p-4 pb-8 z-50 pointer-events-none transition-opacity duration-300 ${disabled ? 'opacity-0' : 'opacity-100'}`}>
      <div className="max-w-3xl mx-auto pointer-events-auto flex flex-col items-center">
        
        {/* SUGGESTIONS AREA */}
        {suggestions.length > 0 && !isLoading && !disabled && (
            <div className="flex gap-3 mb-8 w-full justify-start md:justify-center px-2 overflow-x-auto pb-2 scrollbar-hide">
                {suggestions.map((s, i) => (
                    <button
                        key={i}
                        onClick={() => handleSuggestionClick(s)}
                        className="
                            bg-paper-light border-l-4 border-ink-faint text-ink-dark px-3 py-2 
                            text-[10px] md:text-xs font-typewriter shadow-md transform hover:-translate-y-0.5 transition-transform
                            whitespace-normal text-center min-w-[120px] max-w-[200px] leading-tight
                            hover:bg-white hover:border-blood shrink-0
                        "
                        style={{ transform: `rotate(${i % 2 === 0 ? '-1deg' : '1deg'})` }}
                    >
                        "{s}"
                    </button>
                ))}
            </div>
        )}

        <form 
          onSubmit={handleSubmit} 
          className="relative w-full flex items-center bg-paper-dark/95 shadow-lg border-2 border-ink-faint transform rotate-1 transition-transform focus-within:rotate-0 p-1"
          style={{ boxShadow: '5px 5px 15px rgba(0,0,0,0.1)' }}
        >
          <div className="absolute -top-6 left-0 text-ink-light font-typewriter text-xs tracking-widest opacity-60">
            INTERNAL MONOLOGUE
          </div>
          
          <input
            ref={inputRef}
            type="text"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            disabled={isLoading || disabled}
            className="w-full bg-transparent text-ink font-typewriter text-lg px-4 py-3 focus:outline-none placeholder-ink-light/50 disabled:opacity-50"
            placeholder={isLoading ? "..." : placeholder}
            autoComplete="off"
          />
          
          <button 
            type="submit" 
            disabled={!input.trim() || isLoading || disabled}
            className="mx-2 px-4 py-2 font-display font-bold text-blood hover:text-blood-dried disabled:text-ink-faint transition-colors uppercase tracking-widest text-sm border-l border-ink-faint/30"
          >
            {isLoading ? '...' : 'COMMIT'}
          </button>
        </form>
      </div>
    </div>
  );
};
