import React, { useMemo } from 'react';
import { GameConfig, LogEntry, MessageType } from '../types';
import { NarrativeBlock } from './NarrativeBlock';
import { SystemMessage } from './SystemMessage';
import { TutorialTip } from './TutorialTip';
import { ObservationBlock } from './ObservationBlock';
import { FloatingTimerCard } from './FloatingTimerCard';

interface LogFeedProps {
  log: LogEntry[];
  isSpectator: boolean;
  gameConfig?: GameConfig;
  onInteractionClick: (entry: LogEntry) => void;
}

const LogFeedComponent: React.FC<LogFeedProps> = ({ log, isSpectator, gameConfig, onInteractionClick }) => {
  const renderedEntries = useMemo(() => {
    const isGift = !!(gameConfig?.recipientName || gameConfig?.senderName || gameConfig?.customFinalNote);
    const showGiftTimer = isGift && !!gameConfig?.solveByTime;
    const rendered: React.ReactNode[] = [];

    log.forEach((entry) => {
      let node: React.ReactNode = null;

      switch (entry.type) {
        case MessageType.NARRATIVE:
          node = <NarrativeBlock key={entry.id} id={entry.id} text={entry.content} />;
          break;
        case MessageType.SYSTEM:
          if (entry.id === 'timer-expired') {
            node = (
              <div key={entry.id} id={entry.id} className="w-full max-w-lg mx-auto my-8 scroll-mt-32">
                <div className="timer-expired-card border-2 border-blood/60 bg-blood/10 px-8 py-6 font-typewriter text-center space-y-3">
                  <div className="text-blood text-base md:text-lg uppercase tracking-[0.18em] font-bold">YOUR TIME HAS EXPIRED</div>
                  <div className="text-ink text-base md:text-lg leading-relaxed">
                    It is important that you take a moment to read this now â€” you can complete the rest of the investigation on your own time afterwards.
                  </div>
                  <div className="text-ink-light/80 text-sm italic border-t border-blood/20 pt-3">
                    Use the <span className="text-blood font-bold">MERCY â€” SHOW ENDING</span> button in your Dossier to read the final note.
                  </div>
                </div>
              </div>
            );
          } else {
            node = (
              <SystemMessage
                key={entry.id}
                id={entry.id}
                content={entry.content}
                type={entry.metadata?.alertLevel}
                label={entry.metadata?.label}
              />
            );
          }
          break;
        case MessageType.OBSERVATION:
          node = <ObservationBlock key={entry.id} id={entry.id} text={entry.content} />;
          break;
        case MessageType.TUTORIAL:
          node = <TutorialTip key={entry.id} id={entry.id} content={entry.content} label={entry.metadata?.label} />;
          break;
        case MessageType.THOUGHT:
          node = (
            <div key={entry.id} id={entry.id} className="self-end max-w-lg mb-8">
              <span className="font-typewriter text-ink-light italic text-lg border-b border-ink-faint pb-1 px-2 block transform -rotate-1">
                "{entry.content}"
              </span>
            </div>
          );
          break;
        case MessageType.ACTION:
          if (entry.id.startsWith('mercy-note-') || entry.id.startsWith('turns-note-')) {
            node = null;
          } else {
            node = (
              <div key={entry.id} id={entry.id} className="flex justify-center my-6 scroll-mt-32">
                <button
                  onClick={() => onInteractionClick(entry)}
                  disabled={isSpectator}
                  className={`group relative inline-flex items-center justify-center px-8 py-3 font-typewriter font-bold text-white border-2 border-blood overflow-hidden transition-all duration-300
                    ${isSpectator
                      ? 'opacity-50 cursor-not-allowed bg-transparent'
                      : 'bg-blood/10 hover:bg-blood hover:text-white focus:outline-none focus:ring-2 focus:ring-blood focus:ring-offset-2 focus:ring-offset-black'
                    }`}
                >
                  <span className="absolute w-0 h-0 transition-all duration-500 ease-out bg-white rounded-full group-hover:w-56 group-hover:h-56 opacity-10"></span>
                  <span className="relative flex items-center gap-2">
                    <span className="animate-pulse">*</span>
                    {entry.metadata?.label || `INSPECT: ${entry.content.replace('FOUND: ', '')}`}
                  </span>
                </button>
              </div>
            );
          }
          break;
        default:
          node = null;
      }

      if (node) rendered.push(node);

      if (entry.id === 'intro-2' && showGiftTimer && gameConfig) {
        rendered.push(<FloatingTimerCard key="gift-timer" config={gameConfig} />);
      }

      if (entry.id.startsWith('tut-mechanics-') && isGift) {
        rendered.push(
          <SystemMessage
            key="benefactor-watching"
            id="benefactor-watching"
            content="They can spectate your live progress"
            type="checkpoint"
            label="YOUR BENEFACTOR COULD BE WATCHING YOUR EVERY THOUGHT"
          />
        );
      }
    });

    return rendered;
  }, [gameConfig, isSpectator, log, onInteractionClick]);

  return <>{renderedEntries}</>;
};

export const LogFeed = React.memo(LogFeedComponent);
LogFeed.displayName = 'LogFeed';
