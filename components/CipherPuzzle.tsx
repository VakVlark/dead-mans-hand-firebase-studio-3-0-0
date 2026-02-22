
import React, { useState, useEffect, useRef } from 'react';

interface CipherPuzzleProps {
  solution: string;
  context: string;
  onSolve: () => void;
  onClose: () => void;
}

const ALPHABET = "ABCDEFGHIJKLMNOPQRSTUVWXYZ";

export const CipherPuzzle: React.FC<CipherPuzzleProps> = ({ solution, context, onSolve, onClose }) => {
  const [mapping, setMapping] = useState<Record<string, string>>({});
  const [encryptedText, setEncryptedText] = useState("");
  const [selectedLetter, setSelectedLetter] = useState<string | null>(null);
  
  // Ref for the hidden input to trigger mobile keyboard
  const inputRef = useRef<HTMLInputElement>(null);

  // Initialize Puzzle
  useEffect(() => {
    // Generate deterministic encryption based on the solution string.
    // This ensures the cipher text remains the same if the user closes and re-opens the puzzle.
    let hash = 0;
    for (let i = 0; i < solution.length; i++) {
        hash = ((hash << 5) - hash) + solution.charCodeAt(i);
        hash |= 0; // Convert to 32bit integer
    }
    const positiveHash = Math.abs(hash);
    const shift = (positiveHash % 6) + 1; // Shift between 1 and 6

    const map: Record<string, string> = {};
    const reverseMap: Record<string, string> = {};
    
    let encrypted = "";
    
    for (let i = 0; i < ALPHABET.length; i++) {
        const char = ALPHABET[i];
        const shiftedChar = ALPHABET[(i + shift) % 26];
        map[shiftedChar] = char; 
        reverseMap[char] = shiftedChar; 
    }
    
    // Encrypt the solution string
    for (let char of solution.toUpperCase()) {
        if (ALPHABET.includes(char)) {
            encrypted += reverseMap[char];
        } else {
            encrypted += char;
        }
    }
    
    setEncryptedText(encrypted);
  }, [solution]);

  // Focus hidden input when a letter is selected to trigger keyboard
  useEffect(() => {
    if (selectedLetter && inputRef.current) {
        inputRef.current.focus();
    }
  }, [selectedLetter]);

  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
      const val = e.target.value.toUpperCase();
      if (!selectedLetter) return;
      
      // Get the last char entered
      const char = val.slice(-1);

      if (ALPHABET.includes(char)) {
          setMapping(prev => ({
              ...prev,
              [selectedLetter]: char
          }));
          setSelectedLetter(null);
      }
      
      // Reset input to ensure change event fires next time even for same char
      e.target.value = "";
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
      e.stopPropagation(); // Stop bubbling to App/InputBar

      // Lock Enter button on mobile keyboard
      if (e.key === 'Enter') {
          e.preventDefault();
      }

      if (e.key === 'Backspace' && selectedLetter) {
          setMapping(prev => {
              const newMap = {...prev};
              delete newMap[selectedLetter];
              return newMap;
          });
          setSelectedLetter(null);
      }
  };

  // Check Win Condition
  useEffect(() => {
    if (!encryptedText) return;
    
    let currentDecoded = "";
    for (let char of encryptedText) {
        if (ALPHABET.includes(char)) {
            currentDecoded += mapping[char] || "_";
        } else {
            currentDecoded += char;
        }
    }
    
    if (currentDecoded === solution.toUpperCase()) {
        setTimeout(onSolve, 1000);
    }
  }, [mapping, encryptedText, solution, onSolve]);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-sm p-4">
      <div 
        className="relative bg-paper-light text-ink-dark font-typewriter max-w-lg w-full p-8 shadow-2xl transform rotate-1"
        style={{ 
            clipPath: 'polygon(2% 0, 98% 2%, 100% 98%, 0 100%)',
            backgroundImage: 'url("https://www.transparenttextures.com/patterns/aged-paper.png"), linear-gradient(to bottom right, #e3d5b8, #d4c5a3)' 
        }}
      >
        {/* Hidden Input for Mobile Keyboard Interaction */}
        <input
            ref={inputRef}
            type="text"
            className="absolute opacity-0 w-1 h-1"
            style={{ top: 0, left: 0, zIndex: -1 }}
            value=""
            onChange={handleInputChange}
            onKeyDown={handleKeyDown}
            autoComplete="off"
            autoCorrect="off"
            autoCapitalize="characters"
        />

        {/* Tape Effect */}
        <div className="absolute -top-4 left-1/2 transform -translate-x-1/2 w-32 h-8 bg-yellow-100/30 rotate-2 backdrop-blur-sm border border-white/20 shadow-sm"></div>

        <button 
            onClick={onClose}
            className="absolute top-2 right-2 text-ink-faint hover:text-blood font-bold text-xl"
        >
            ✕
        </button>

        <h3 className="text-center text-sm uppercase tracking-widest mb-2 opacity-60 border-b border-ink-dark/20 pb-2">
            Decipher The Message
        </h3>
        
        <p className="text-center text-xs mb-6 italic opacity-80">
            "{context}"
        </p>

        <div className="flex flex-wrap justify-center gap-x-6 gap-y-4 mb-8">
            {encryptedText.split(' ').map((word, wordIdx) => (
                <div key={wordIdx} className="flex gap-1">
                    {word.split('').map((char, charIdx) => {
                        const isAlpha = ALPHABET.includes(char);
                        const isSelected = char === selectedLetter;
                        const userGuess = mapping[char];
                        
                        if (!isAlpha) return <span key={charIdx} className="pt-4 text-xl font-bold opacity-50">{char}</span>;
                        
                        return (
                            <div key={charIdx} className="flex flex-col items-center gap-1">
                                <button
                                    onClick={() => setSelectedLetter(char)}
                                    className={`w-8 h-10 border-b-2 text-xl font-bold transition-colors
                                        ${isSelected ? 'border-blood bg-blood/10 text-blood' : 'border-ink-dark/50 hover:border-ink-dark'}
                                        ${userGuess ? 'text-ink-dark' : 'text-transparent'}
                                    `}
                                >
                                    {userGuess || "?"}
                                </button>
                                <span className="text-xs font-mono font-bold opacity-50">{char}</span>
                            </div>
                        );
                    })}
                </div>
            ))}
        </div>

        <div className="text-center text-[10px] uppercase tracking-widest opacity-50">
            Click a letter code, then type your guess
        </div>
        
        {selectedLetter && (
             <div className="mt-4 text-center text-blood font-bold animate-pulse">
                 TYPE GUESS FOR '{selectedLetter}'
             </div>
        )}
      </div>
    </div>
  );
};
