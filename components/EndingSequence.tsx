import React, { useEffect, useMemo, useRef, useState } from 'react';
import { GameConfig } from '../types';

interface EndingSequenceProps {
  config?: GameConfig;
  playerName: string | null;
  caseId?: string;
  onReset: () => void;
  returnActionLabel?: string;
  onReturnAction?: () => void;
  isMercyEnding?: 'timer' | 'turns' | null;
  isNoteOpen?: boolean;
  onNoteChange?: (open: boolean) => void;
}

type PortraitLoadState = 'idle' | 'loading' | 'loaded' | 'error';

const DEFAULT_NOTE = "Every man's story ends the same way.\nThe only difference is how many chapters he gets.\n\nYou got more than most.";
const DEFAULT_SIGNOFF = 'The Architect';
const GIFT_URL = '/gift';

// Legacy convention-based GCS photo URL for backwards compatibility.
const getLegacyGifteePhotoUrl = (caseId: string) =>
  `https://storage.googleapis.com/dead-mans-hand-prod.firebasestorage.app/giftee-photos/${caseId}.jpg`;

const normalizeOptionalString = (value?: string | null): string | null => {
  if (!value) return null;
  const trimmed = value.trim();
  return trimmed.length > 0 ? trimmed : null;
};

export const EndingSequence: React.FC<EndingSequenceProps> = ({
  config,
  playerName,
  caseId,
  onReset,
  returnActionLabel,
  onReturnAction,
  isMercyEnding,
  isNoteOpen,
  onNoteChange
}) => {
  const noteOpen = isNoteOpen ?? false;
  const setNoteOpen = (open: boolean) => onNoteChange?.(open);
  const [contentVisible, setContentVisible] = useState(false);
  const [portraitState, setPortraitState] = useState<PortraitLoadState>('idle');
  const sectionRef = useRef<HTMLDivElement>(null);

  const isGift = !!(config?.recipientName || config?.senderName || config?.customFinalNote);
  const noteText = config?.customFinalNote || DEFAULT_NOTE;
  const signoff = config?.senderName || DEFAULT_SIGNOFF;
  const returnButtonLabel = returnActionLabel || 'Return to Menu';
  const handleReturnAction = onReturnAction || onReset;

  const explicitPortraitUrl = normalizeOptionalString(config?.benefactorPortrait);
  const legacyPortraitUrl = !explicitPortraitUrl && isGift && caseId
    ? getLegacyGifteePhotoUrl(caseId)
    : null;
  const portraitUrl = explicitPortraitUrl || legacyPortraitUrl;

  const rainParticles = useMemo(() => {
    return Array.from({ length: 12 }, (_, index) => ({
      id: index,
      height: 8 + ((index * 7) % 17),
      left: (index * 29) % 100,
      delay: ((index * 11) % 19) / 10,
      duration: 0.8 + (((index * 13) % 7) / 10),
    }));
  }, []);

  useEffect(() => {
    const timer = setTimeout(() => setContentVisible(true), 400);
    return () => clearTimeout(timer);
  }, []);

  useEffect(() => {
    if (sectionRef.current) {
      sectionRef.current.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  }, []);

  useEffect(() => {
    if (!portraitUrl) {
      setPortraitState('idle');
      return;
    }

    let cancelled = false;
    setPortraitState('loading');

    const image = new Image();
    image.onload = () => {
      if (!cancelled) setPortraitState('loaded');
    };
    image.onerror = () => {
      if (!cancelled) setPortraitState('error');
    };
    image.src = portraitUrl;

    return () => {
      cancelled = true;
      image.onload = null;
      image.onerror = null;
    };
  }, [portraitUrl]);

  const isCardReady = portraitState !== 'loading';
  const shouldShowPortrait = portraitState === 'loaded' && !!portraitUrl;

  return (
    <div ref={sectionRef} className="flex flex-col items-center gap-10 py-12 w-full">
      {isMercyEnding === 'turns' && (
        <div className={`w-full max-w-lg transition-opacity duration-700 ${contentVisible ? 'opacity-100' : 'opacity-0'}`}>
          <div className="border-2 border-blood bg-blood/10 px-6 py-4 font-typewriter text-center space-y-2">
            <div className="text-blood text-lg uppercase tracking-[0.2em] font-bold">Your Time Has Run Out</div>
            <div className="text-ink-light text-sm">The story ends here. But the note remains.</div>
          </div>
        </div>
      )}

      <div className={`transition-opacity duration-700 ${contentVisible ? 'opacity-100' : 'opacity-0'}`}>
        <button
          onClick={() => setNoteOpen(true)}
          className="group relative inline-flex items-center justify-center px-8 py-3 font-typewriter font-bold text-white border-2 border-blood overflow-hidden bg-blood/10 hover:bg-blood hover:text-white focus:outline-none focus:ring-2 focus:ring-blood focus:ring-offset-2 focus:ring-offset-black transition-all duration-300"
        >
          <span className="absolute w-0 h-0 transition-all duration-500 ease-out bg-white rounded-full group-hover:w-56 group-hover:h-56 opacity-10"></span>
          <span className="relative flex items-center gap-2">
            <span className="animate-pulse">{'\u29bf'}</span>
            OPEN THE ENVELOPE
          </span>
        </button>
      </div>

      {noteOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-sm p-4"
          onClick={() => setNoteOpen(false)}
        >
          <div
            className="w-full max-w-lg animate-fade-in cursor-pointer group relative"
            onClick={(e) => e.stopPropagation()}
          >
            <button
              onClick={() => setNoteOpen(false)}
              className="absolute -top-3 -right-3 z-10 w-8 h-8 bg-blood text-white font-bold rounded-full flex items-center justify-center hover:bg-blood/80 transition-colors text-sm"
              aria-label="Close note"
            >
              &times;
            </button>

            <div className="relative bg-paper-light rounded shadow-2xl p-10 md:p-14 border border-[#c4a96a]/30 transform rotate-[0.5deg]">
              <div
                className="absolute inset-0 opacity-[0.03] pointer-events-none rounded"
                style={{
                  backgroundImage: `url("data:image/svg+xml,%3Csvg viewBox='0 0 200 200' xmlns='http://www.w3.org/2000/svg'%3E%3Cfilter id='n'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='0.9' numOctaves='4' stitchTiles='stitch'/%3E%3C/filter%3E%3Crect width='100%25' height='100%25' filter='url(%23n)' opacity='1'/%3E%3C/svg%3E")`,
                }}
              />

              <div className="relative z-10">
                <div className="font-handwritten text-ink-dark text-2xl md:text-3xl leading-relaxed whitespace-pre-line mb-8">
                  {noteText}
                </div>

                <div className="border-t border-ink-dark/20 pt-4 mt-6">
                  <div className="font-handwritten text-ink-dark text-xl md:text-2xl text-right italic">
                    &mdash; {signoff}
                  </div>
                </div>
              </div>

              <div className="absolute bottom-3 right-4 text-[10px] font-mono text-ink-dark/30 uppercase tracking-widest group-hover:text-ink-dark/50 transition-colors">
                click &times; to close
              </div>
            </div>
          </div>
        </div>
      )}

      <div className={`flex flex-col items-center gap-12 w-full transition-opacity duration-1000 ${contentVisible ? 'opacity-100' : 'opacity-0'}`}>
        <div className="relative flex flex-col items-center">
          <div className="relative w-[19.2rem] h-[28.8rem]">
            {!isCardReady && (
              <div className="absolute inset-0 flex items-center justify-center">
                <div className="w-[14.4rem] h-[20.8rem] bg-[#111] border-2 border-[#333] rounded-lg shadow-2xl animate-pulse" />
              </div>
            )}

            <div className={`absolute inset-0 flex items-center justify-center animate-card-float transition-opacity duration-700 ${isCardReady ? 'opacity-100' : 'opacity-0'}`}>
              <div className="w-[14.4rem] h-[20.8rem] bg-[#111] border-2 border-[#333] rounded-lg shadow-2xl relative overflow-hidden">
                <div className="absolute top-2 left-2 z-10 flex flex-col items-center leading-none text-[#8a8a8a]">
                  <span className="font-mono text-[14px]">K</span>
                  <span className="text-[16px]">{'\u2660'}</span>
                </div>
                <div className="absolute bottom-2 right-2 z-10 flex flex-col items-center leading-none text-[#8a8a8a] rotate-180">
                  <span className="font-mono text-[14px]">K</span>
                  <span className="text-[16px]">{'\u2660'}</span>
                </div>

                <div className="absolute inset-x-0 top-4 z-10 text-center text-2xl text-[#8a8a8a] opacity-75">
                  {'\u2660'}
                </div>

                {shouldShowPortrait ? (
                  <>
                    <div className="absolute inset-0 overflow-hidden">
                      <img
                        src={portraitUrl || undefined}
                        alt="Benefactor Portrait"
                        className="w-full h-full object-cover object-center"
                        draggable={false}
                        style={{ imageRendering: 'auto' }}
                      />
                    </div>
                    <div className="absolute left-5 bottom-4 z-10 pointer-events-none">
                      <div
                        className="font-handwritten font-semibold text-[#d11f2a] text-[2.35rem] md:text-[2.8rem] leading-none whitespace-nowrap drop-shadow-[0_0_4px_rgba(0,0,0,0.75)]"
                        style={{ transform: 'rotate(-20deg)', WebkitTextStroke: '0.45px rgba(255,255,255,0.55)' }}
                      >
                        {signoff}
                      </div>
                      <div
                        className="mt-1 ml-1 h-[3px] w-[88%] border-b-2 border-[#d11f2a]/90 rounded-full opacity-90"
                        style={{ transform: 'rotate(-3deg)' }}
                      />
                    </div>
                  </>
                ) : (
                  <div className="absolute inset-0 flex flex-col items-center justify-center">
                    <div className="text-6xl mb-2 opacity-80">{'\u2660'}</div>
                    <div className="font-display text-2xl text-[#c9a44a] tracking-wider">K</div>
                  </div>
                )}

                <div className="absolute inset-0 bg-gradient-to-br from-transparent via-white/5 to-transparent animate-shimmer" />
              </div>
            </div>

            {rainParticles.map((particle) => (
              <div
                key={particle.id}
                className="absolute w-[1px] bg-white/20 animate-rain"
                style={{
                  height: `${particle.height}px`,
                  left: `${particle.left}%`,
                  animationDelay: `${particle.delay}s`,
                  animationDuration: `${particle.duration}s`,
                }}
              />
            ))}
          </div>

          <div className="font-display text-2xl text-blood tracking-[0.3em] uppercase mt-6">Case Closed</div>
          {playerName && (
            <div className="font-typewriter text-ink-light text-sm mt-1 tracking-widest">{playerName}</div>
          )}
        </div>

        <div className="w-full max-w-md text-center space-y-6 border-t border-ink-faint/30 pt-10">
          <a
            href={GIFT_URL}
            className="inline-block w-full py-4 border-2 border-blood bg-blood/10 text-blood hover:bg-blood hover:text-white transition-all uppercase tracking-[0.3em] font-display text-lg"
          >
            Gift This to a Friend
          </a>

          <ul className="text-left font-typewriter text-sm text-ink-light space-y-3 pl-4 max-w-xs mx-auto">
            <li className="flex items-start gap-3">
              <span className="text-blood mt-0.5">{'\u2666'}</span>
              <span>Set their starting injury</span>
            </li>
            <li className="flex items-start gap-3">
              <span className="text-blood mt-0.5">{'\u2666'}</span>
              <span>Leave a custom note</span>
            </li>
            <li className="flex items-start gap-3">
              <span className="text-blood mt-0.5">{'\u2666'}</span>
              <span>Track their progress live through spectator mode</span>
            </li>
            <li className="flex items-start gap-3">
              <span className="text-blood mt-0.5">{'\u2666'}</span>
              <span>Most importantly &mdash; see the confusion</span>
            </li>
          </ul>

          <button
            onClick={handleReturnAction}
            className="mt-6 px-8 py-3 bg-ink-faint/20 border border-ink-faint text-ink hover:bg-ink hover:text-paper-dark transition-colors uppercase tracking-widest font-mono text-sm"
          >
            {returnButtonLabel}
          </button>
        </div>
      </div>

      <style>{`
        @keyframes fade-in {
          from { opacity: 0; transform: translateY(20px) rotate(0.5deg); }
          to { opacity: 1; transform: translateY(0) rotate(0.5deg); }
        }
        .animate-fade-in {
          animation: fade-in 1.2s ease-out forwards;
        }

        @keyframes card-float {
          0%, 100% { transform: translateY(0) rotate(-2deg); }
          50% { transform: translateY(-12px) rotate(2deg); }
        }
        .animate-card-float {
          animation: card-float 4s ease-in-out infinite;
        }

        @keyframes shimmer {
          0% { transform: translateX(-100%) rotate(15deg); }
          100% { transform: translateX(200%) rotate(15deg); }
        }
        .animate-shimmer {
          animation: shimmer 3s ease-in-out infinite;
        }

        @keyframes rain {
          0% { transform: translateY(-20px); opacity: 0; }
          20% { opacity: 1; }
          100% { transform: translateY(480px); opacity: 0; }
        }
        .animate-rain {
          animation: rain 1.2s linear infinite;
        }
      `}</style>
    </div>
  );
};
