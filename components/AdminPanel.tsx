
import React, { useState, useEffect } from 'react';
import { GameState, PlayerStats } from '../types';
import { CHAPTER_MAP, getCheckpointTitle, getDynamicStatCap } from '../data/storyData';
import { queryDirector } from '../services/geminiService';

interface AdminPanelProps {
  state: GameState;
  onAdvance: () => void;
  onJumpToScene: (chapterId: string, checkpointIndex: number) => void;
  onStatOverride: (stats: Partial<PlayerStats>, resources: Partial<{ health: number; focus: number }>) => void;
  onInventoryAdd: (item: string) => void;
  onReset: () => void;
  lastDirectorNote?: string;
  sessionStats?: {
    totalInputTokens: number;
    totalOutputTokens: number;
    totalCost: number;
  };
  currentModel: string;
  onModelChange: (model: string) => void;
  lastError?: string | null;
  onTurnCountOverride?: (count: number) => void;
}

export const AdminPanel: React.FC<AdminPanelProps> = ({
  state,
  onAdvance,
  onJumpToScene,
  onStatOverride,
  onInventoryAdd,
  onReset,
  lastDirectorNote,
  sessionStats,
  currentModel,
  onModelChange,
  lastError,
  onTurnCountOverride
}) => {
  const [isOpen, setIsOpen] = useState(false);
  const [turnCountOverride, setTurnCountOverride] = useState<string>('');
  const [debugInput, setDebugInput] = useState("");
  const [debugResponse, setDebugResponse] = useState<string | null>(null);
  const [isDebugLoading, setIsDebugLoading] = useState(false);
  const [copyFeedback, setCopyFeedback] = useState(false);

  const [jumpChapter, setJumpChapter] = useState(state.story.chapterId);
  const [jumpCheckpoint, setJumpCheckpoint] = useState(state.story.checkpointIndex);
  const [statOverrides, setStatOverrides] = useState({ ...state.stats, health: state.resources.health, focus: state.resources.focus });
  const [inventoryItem, setInventoryItem] = useState("");
  const [budget, setBudget] = useState(5.00);

  useEffect(() => {
    setJumpChapter(state.story.chapterId);
    setJumpCheckpoint(state.story.checkpointIndex);
  }, [state.story.chapterId, state.story.checkpointIndex]);

  useEffect(() => {
    setStatOverrides({ ...state.stats, health: state.resources.health, focus: state.resources.focus });
  }, [state.stats, state.resources]);

  const currentCPTitle = getCheckpointTitle(state.story.chapterId, state.story.checkpointIndex);
  const chapter = CHAPTER_MAP.find(c => c.id === state.story.chapterId);

  const formatZAR = (usd: number) => {
    return (usd * 16).toLocaleString('en-ZA', { style: 'currency', currency: 'ZAR', minimumFractionDigits: 4 });
  };

  const isPro = currentModel.includes('pro');

  const handleDebugSubmit = async (e: React.FormEvent) => {
      e.preventDefault();
      if (!debugInput.trim() || isDebugLoading) return;
      setIsDebugLoading(true);
      try {
          const response = await queryDirector(debugInput, state, currentModel, lastError);
          setDebugResponse(response);
      } catch (err) {
          setDebugResponse("Error querying director.");
      } finally {
          setIsDebugLoading(false);
      }
  };

  const handleShare = async () => {
    if (!state.gameId) return;
    const url = `${window.location.origin}${window.location.pathname}?gameId=${state.gameId}&spectate=true`;
    try {
        await navigator.clipboard.writeText(url);
        setCopyFeedback(true);
    } catch (err) {
        console.error('Fallback copy failed.');
    }
    setTimeout(() => setCopyFeedback(false), 2000);
  };
  
  const handleStatChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const { name, value } = e.target;
    setStatOverrides(prev => ({ ...prev, [name]: parseInt(value, 10) || 0 }));
  };

  const handleApplyStats = () => {
    const { might, guile, nerve, wit, health, focus } = statOverrides;
    onStatOverride({ might, guile, nerve, wit }, { health, focus });
  };
  
  const handleJump = () => {
    onJumpToScene(jumpChapter, jumpCheckpoint);
  };
  
  const handleAddItem = (e: React.FormEvent) => {
      e.preventDefault();
      if(inventoryItem.trim()){
          onInventoryAdd(inventoryItem);
          setInventoryItem("");
      }
  };

  const turns = state.turnCount > 0 ? state.turnCount : 1;
  const costPerTurn = sessionStats ? (sessionStats.totalCost / turns) : 0;
  const projectedTotalTurns = costPerTurn > 0 ? Math.floor(budget / costPerTurn) : 0;

  if (!isOpen) {
    return (
      <button
        onClick={() => setIsOpen(true)}
        className={`fixed top-2 left-2 z-[200] px-3 py-2 border text-xs font-mono transition-all rounded shadow-md transform -rotate-2 flex items-center gap-2
          bg-red-800 border-red-600 text-white hover:bg-red-700 hover:opacity-100 opacity-90
          ${lastError ? 'animate-pulse' : ''}
        `}
      >
        <span>DIRECTOR'S CUT</span>
        {lastError && <span className="bg-red-500 text-white px-1 font-bold text-[10px] rounded">!</span>}
      </button>
    );
  }

  return (
    <div className="fixed top-0 left-0 h-screen w-96 bg-[#1a1a1a] border-r-4 border-red-800 p-4 z-[150] overflow-y-auto font-mono text-xs text-gray-300 shadow-2xl transition-all duration-300 ease-in-out">
      <div className="flex justify-between items-center mb-6 border-b-2 border-red-800 pb-3">
        <h2 className="text-red-500 font-black text-lg tracking-widest font-typewriter">DIRECTOR'S CUT</h2>
        <button onClick={() => setIsOpen(false)} className="text-gray-400 hover:text-white font-bold text-xl px-2">&#x2715;</button>
      </div>

      <div className="space-y-6 pb-24">
        <section className="bg-black/20 p-3 border border-gray-700/50 rounded-md">
            <h3 className="text-gray-400 mb-2 uppercase text-[10px] tracking-widest">Surveillance</h3>
            <button onClick={handleShare} className={`w-full border py-2 px-3 text-[10px] tracking-widest uppercase flex justify-between items-center transition-all duration-300 rounded-sm ${copyFeedback ? 'bg-green-900/50 text-green-300 border-green-700' : 'text-gray-300 border-gray-600 hover:text-white hover:bg-gray-800'}`}>
                <span>{copyFeedback ? 'SPECTATOR LINK COPIED' : 'COPY SPECTATOR LINK'}</span>
                <span>{copyFeedback ? '\u2713' : '\uD83D\uDD17'}</span>
            </button>
        </section>
        
        <section className="bg-black/20 p-3 border border-gray-700/50 rounded-md">
          <h3 className="text-gray-400 mb-2 uppercase text-[10px] tracking-widest">Script Position</h3>
          <div className="text-red-400 font-bold mb-1 text-sm">{chapter?.title || 'Unknown Chapter'}</div>
          <div className="text-white mb-2 font-typewriter">
            Scene {state.story.checkpointIndex + 1} / {chapter?.checkpoints.length}: {currentCPTitle || 'Unknown'}
          </div>
        </section>

        <section className="bg-black/20 p-3 border border-gray-700/50 rounded-md">
          <h3 className="text-gray-400 mb-2 uppercase text-[10px] tracking-widest">Narrative Engine</h3>
          <div className="flex gap-2">
            <button onClick={() => onModelChange('gemini-3-flash-preview')} className={`flex-1 py-2 px-1 text-center border rounded-sm ${!isPro ? 'bg-gray-200 text-black border-gray-200' : 'bg-transparent text-gray-400 border-gray-600 hover:border-gray-400'} transition-colors`}>
              <div className="font-bold">FLASH</div>
              <div className="text-[9px] opacity-70">Speed/Cost</div>
            </button>
            <button onClick={() => onModelChange('gemini-3-pro-preview')} className={`flex-1 py-2 px-1 text-center border rounded-sm ${isPro ? 'bg-gray-200 text-black border-gray-200' : 'bg-transparent text-gray-400 border-gray-600 hover:border-gray-400'} transition-colors`}>
              <div className="font-bold">PRO</div>
              <div className="text-[9px] opacity-70">Quality/Reasoning</div>
            </button>
          </div>
        </section>

        {sessionStats && (
          <section className="bg-black/20 p-3 border border-gray-700/50 rounded-md">
            <h3 className="text-gray-400 mb-2 uppercase text-[10px] tracking-widest">Production Cost</h3>
            <div className="text-sm space-y-1 text-gray-300">
               <div className="flex justify-between"><span>Input Tokens:</span> <span className="font-bold text-white">{sessionStats.totalInputTokens.toLocaleString()}</span></div>
               <div className="flex justify-between"><span>Output Tokens:</span> <span className="font-bold text-white">{sessionStats.totalOutputTokens.toLocaleString()}</span></div>
               <div className="flex justify-between col-span-2 border-t border-gray-700/50 mt-2 pt-2">
                 <span>Total Cost (USD):</span>
                 <span className="font-bold text-red-500">${sessionStats.totalCost.toFixed(4)}</span>
               </div>
               <div className="flex justify-between col-span-2">
                 <span>Total Cost (ZAR):</span>
                 <span className="font-bold text-gray-400">{formatZAR(sessionStats.totalCost)}</span>
               </div>

               {sessionStats.totalCost > 0 && (
                   <div className="col-span-2 border-t border-gray-700/50 mt-2 pt-2 space-y-2">
                        <div className='flex items-center gap-2'>
                            <label className="text-[10px] uppercase">Budget:</label>
                            <span className='text-gray-500'>$</span>
                            <input type="number" value={budget} onChange={e => setBudget(parseFloat(e.target.value) || 0)} className="god-mode-input w-20 p-1" />
                        </div>
                       <div className="bg-black/30 p-2 rounded-sm text-xs">
                           <div className="flex justify-between">
                               <span>Avg Cost/Turn:</span>
                               <span className="font-bold text-white">${costPerTurn.toFixed(4)}</span>
                           </div>
                           <div className="flex justify-between text-green-400 font-bold mt-1">
                               <span>Est. Total Turns:</span>
                               <span>~{projectedTotalTurns}</span>
                           </div>
                       </div>
                   </div>
               )}
            </div>
          </section>
        )}
        
        <section className="bg-black/20 p-3 border border-gray-700/50 rounded-md">
            <h3 className="text-gray-400 mb-2 uppercase text-[10px] tracking-widest flex justify-between">
                <span>Stat Leveling Curve</span>
                <span className="opacity-50">Max: 20</span>
            </h3>
            <div className="space-y-1">
                {CHAPTER_MAP.map((chap) => {
                    const cap = getDynamicStatCap(chap.id);
                    const isCurrent = state.story.chapterId === chap.id;
                    const percentage = (cap / 20) * 100;

                    return (
                        <div key={chap.id} className={`flex items-center gap-2 text-[9px] ${isCurrent ? 'opacity-100' : 'opacity-50'}`}>
                            <div className={`w-4 text-right font-mono ${isCurrent ? 'text-red-400 font-bold' : 'text-gray-300'}`}>
                                {cap}
                            </div>
                            <div className="flex-1 h-1.5 bg-black/50 rounded-full overflow-hidden">
                                <div
                                    className={`h-full ${isCurrent ? 'bg-red-500' : 'bg-gray-500'}`}
                                    style={{ width: `${percentage}%` }}
                                />
                            </div>
                            <div className={`w-24 truncate ${isCurrent ? 'text-red-400 font-bold' : 'text-gray-300'}`}>
                                {chap.title}
                            </div>
                        </div>
                    );
                })}
            </div>
            <div className="text-[9px] text-gray-500 mt-2 italic leading-tight">
                Current Cap: {getDynamicStatCap(state.story.chapterId)}. Stats cannot exceed this value in the current chapter.
            </div>
        </section>

        <section className="bg-red-950/30 p-3 border-2 border-red-800/50 rounded-md shadow-lg">
            <label className="block text-[10px] uppercase tracking-wider mb-1 text-gray-400">Scene Jumper</label>
            <div className="flex flex-col gap-2">
                <select value={jumpChapter} onChange={e => { setJumpChapter(e.target.value); setJumpCheckpoint(0); }} className="god-mode-select">
                    {CHAPTER_MAP.map(ch => <option key={ch.id} value={ch.id}>{ch.title}</option>)}
                </select>
                <select value={jumpCheckpoint} onChange={e => setJumpCheckpoint(Number(e.target.value))} className="god-mode-select">
                    {CHAPTER_MAP.find(c => c.id === jumpChapter)?.checkpoints.map((cp, i) => <option key={cp.id} value={i}>{i+1}: {cp.title}</option>)}
                </select>
            </div>
            <button onClick={handleJump} className="god-mode-button w-full mt-2">JUMP TO SCENE</button>
            <button onClick={onAdvance} className="god-mode-button-subtle w-full mt-1">FORCE NEXT SCENE</button>
        </section>
        
        <section className="bg-red-950/30 p-3 border-2 border-red-800/50 rounded-md shadow-lg">
            <div className="mb-4">
                <label className="block text-[10px] uppercase tracking-wider mb-2 text-gray-400">Stat & Resource Override</label>
                <div className="grid grid-cols-3 gap-2 mb-2">
                    {Object.keys(state.stats).map(stat => (
                        <div key={stat}>
                            <label className="text-[9px] uppercase text-gray-500">{stat}</label>
                            <input type="number" name={stat} value={statOverrides[stat as keyof PlayerStats]} onChange={handleStatChange} className="god-mode-input" />
                        </div>
                    ))}
                    <div>
                        <label className="text-[9px] uppercase text-gray-500">Health</label>
                        <input type="number" name="health" value={statOverrides.health} onChange={handleStatChange} className="god-mode-input" />
                    </div>
                    <div>
                        <label className="text-[9px] uppercase text-gray-500">Focus</label>
                        <input type="number" name="focus" value={statOverrides.focus} onChange={handleStatChange} className="god-mode-input" />
                    </div>
                </div>
                <button onClick={handleApplyStats} className="god-mode-button w-full">SET STATS</button>
            </div>

            {onTurnCountOverride && (
              <div className="mt-3 pt-3 border-t border-red-900/40">
                <label className="block text-[10px] uppercase tracking-wider mb-1 text-gray-400">Set Turn Count</label>
                <div className="flex gap-2">
                  <input
                    type="number"
                    value={turnCountOverride}
                    placeholder={String(state.turnCount)}
                    onChange={e => setTurnCountOverride(e.target.value)}
                    className="god-mode-input flex-1"
                    min="0"
                  />
                  <button
                    className="god-mode-button"
                    onClick={() => {
                      const val = parseInt(turnCountOverride, 10);
                      if (!isNaN(val) && val >= 0) {
                        onTurnCountOverride(val);
                        setTurnCountOverride('');
                      }
                    }}
                  >
                    SET
                  </button>
                </div>
                <div style={{ color: '#666', fontSize: '9px', marginTop: '3px' }}>
                  Current: {state.turnCount} | Max: {state.config?.limits?.maxTurns ?? '∞'}
                </div>
              </div>
            )}

            <div className="mt-3 pt-3 border-t border-red-900/40">
                <label className="block text-[10px] uppercase tracking-wider mb-1 text-gray-400">Add to Inventory</label>
                <form onSubmit={handleAddItem} className="flex gap-2">
                    <input type="text" value={inventoryItem} onChange={e => setInventoryItem(e.target.value)} placeholder="Item name..." className="god-mode-input flex-grow" />
                    <button type="submit" className="god-mode-button">ADD</button>
                </form>
            </div>
        </section>

        <section className="bg-black/20 p-3 border-2 border-dashed border-gray-700/50 rounded-md transform rotate-1">
            <h3 className="text-gray-400 mb-1 uppercase text-[10px] tracking-widest">Internal Analysis</h3>
            <p className="text-gray-300 font-serif italic text-sm leading-relaxed">
              {lastDirectorNote ? `"${lastDirectorNote}"` : <span className="text-gray-500">No analysis yet.</span>}
            </p>
          </section>

        {lastError && (
          <section className="bg-red-950/80 p-3 border-2 border-red-500 shadow-lg rounded-md">
            <h3 className="text-red-400 mb-2 uppercase text-[10px] tracking-widest font-bold flex items-center gap-2"><span className="animate-pulse">{'⚠️'}</span> API FAILURE</h3>
            <div className="text-red-300 font-mono text-[10px] break-all leading-tight bg-black/50 p-2 rounded">{lastError}</div>
          </section>
        )}

        <section className="bg-black/20 p-3 border border-gray-700/50 rounded-md">
            <h3 className="text-green-400 mb-2 uppercase text-[10px] tracking-widest">Ask The Director (Debug)</h3>
            <form onSubmit={handleDebugSubmit} className="flex gap-2 mb-2">
                <input type="text" value={debugInput} onChange={(e) => setDebugInput(e.target.value)} placeholder={lastError ? "Why did the API fail?" : "e.g., Why am I stuck?"} className="flex-1 bg-black border border-gray-600 text-white px-2 py-1 text-[10px] focus:outline-none focus:border-green-500 rounded-sm"/>
                <button type="submit" disabled={isDebugLoading} className="bg-green-900/30 text-green-400 px-3 py-1 border border-green-800 hover:bg-green-900/50 rounded-sm">{isDebugLoading ? '...' : '>'}</button>
            </form>
            {debugResponse && (
                <div className="mt-2 p-2 bg-black border border-green-900/30 text-green-300 font-mono text-[10px] leading-relaxed max-h-32 overflow-y-auto rounded-sm">{debugResponse}</div>
            )}
        </section>

        <section className="border-t-2 border-red-800 pt-4 mt-6">
          <button onClick={onReset} className="bg-red-800 text-white py-3 px-4 border border-transparent hover:bg-red-700 transition-colors mt-4 font-bold tracking-widest w-full rounded-sm">
            BURN SCRIPT (RESET GAME)
          </button>
        </section>
      </div>
    </div>
  );
};
