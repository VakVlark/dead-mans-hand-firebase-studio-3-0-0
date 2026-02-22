
import React, { useState, useEffect, useRef, useCallback } from 'react';
import { GameState, LogEntry, MessageType, GamePhase, GameMode, GameConfig, PlayerStats, CheckpointMemory, CheckpointAttempt, NpcMemoryUpdate, TriggerMode, MemoryUpdates } from './types';
import { generateNextTurn, verifyAdminPanelPassword } from './services/geminiService';
import { createNewGame, subscribeToGame, saveTurn } from './services/firebaseService';
import { InputBar } from './components/InputBar';
import { HUD } from './components/HUD';
import { AdminPanel } from './components/AdminPanel';
import { CipherPuzzle } from './components/CipherPuzzle';
import { KeypadPuzzle } from './components/KeypadPuzzle';
import { DialPuzzle } from './components/DialPuzzle';
import { EndingSequence } from './components/EndingSequence';
import { ThinkingLoader } from './components/ThinkingLoader';
import { CinematicBackground } from './components/CinematicBackground';
import { BleedingQuestionMark } from './components/BleedingQuestionMark';
import { LogFeed } from './components/LogFeed';
import { CHAPTER_MAP, getCheckpointId } from './data/storyData';

// --- CONFIGURATION ---

const DEMO_TURN_LIMIT = 15;
const TURNS_WARNING_THRESHOLD = 300;
const DEMO_MAX_PLAYS = 2;
const DEMO_STORAGE_KEY = 'dmh_demo_count';
const SCROLL_TO_BOTTOM_VIEWPORT_THRESHOLD = 2;
const MIN_SCROLL_TO_BOTTOM_DURATION_MS = 420;
const MAX_SCROLL_TO_BOTTOM_DURATION_MS = 1500;
const MOBILE_MIN_SCROLL_TO_BOTTOM_DURATION_MS = 280;
const MOBILE_MAX_SCROLL_TO_BOTTOM_DURATION_MS = 580;
const DESKTOP_CONTENT_SCROLL_DURATION_MS = 950;
const MOBILE_CONTENT_SCROLL_DURATION_MS = 500;
const ADMIN_UNLOCK_STORAGE_KEY = 'dmh_admin_unlock';
// Easy master toggle for the tutorial "HOW TO USE" helper.
const ENABLE_HOW_TO_USE_TUTORIAL = false;
const CHECKPOINT_ATTEMPT_CAP = 8;
const NPC_FACT_CAP = 8;
const NPC_THREAD_CAP = 8;
const NPC_TRUST_MIN = -100;
const NPC_TRUST_MAX = 100;
const SCENE_RECAP_MAX = 220;
const GLOBAL_SUMMARY_FALLBACK_TURNS = 8;

const getDemoPlaysCount = () => parseInt(localStorage.getItem(DEMO_STORAGE_KEY) || '0', 10);
const incrementDemoPlays = () => localStorage.setItem(DEMO_STORAGE_KEY, String(getDemoPlaysCount() + 1));

const INTRO_SEQUENCE: LogEntry[] = [
  {
    id: 'intro-1',
    type: MessageType.NARRATIVE,
    content: "The water is cold. That's the first thing. Porcelain against my spine. A steady *drip, drip, drip* from the faucet."
  },
  {
    id: 'intro-2',
    type: MessageType.NARRATIVE,
    content: "I look down. I'm fully dressed in a soaking wet suit. In my hand is a playing card: the King of Spades. Written on the back in black marker: 'FIND THE ARCHITECT.'",
    metadata: { traitGained: "Item: King of Spades" }
  },
  {
      id: 'intro-3',
      type: MessageType.SYSTEM,
      content: "MEMORY CORRUPTED. IDENTITY UNKNOWN."
  },
  {
      id: 'intro-4',
      type: MessageType.SYSTEM,
      content: "WHO AM I? [ENTER NAME]\nCould be 'Bob', 'Slippers', 'Not Henry' ... heck anything"
  }
];

// Initial Game State
const INITIAL_STATE: GameState = {
  stats: { might: 1, guile: 1, nerve: 1, wit: 1 },
  identity: { name: null },
  traits: [],
  inventory: ["King of Spades Card"], 
  currentInjury: null,
  storySummary: "The subject woke up in a bathtub in the Starlight Motel with amnesia and is acting very confused as they regain consciousness, the year is 1972.",
  globalStorySummary: "Frank wakes in a bathtub at the Starlight Motel in 1972 with amnesia, a fresh wound, and a King of Spades card that reads 'Find the Architect.'",
  resources: { health: 15, focus: 10 }, 
  story: { chapterId: 'chapter-intro', checkpointIndex: 0, isChapterComplete: false },
  turnCount: 0,
  location: 'Very Dodgy Motel, Bathtub',
  isGameOver: false,
  solvedPuzzleIds: [],
  lastDirectorNote: "",
  checkpointMemory: {},
  lastGlobalSummaryTurn: 0,
};

let contentScrollAnimationRef: number | null = null;

const prefersReducedMotion = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const isMobileViewport = () => window.matchMedia('(max-width: 768px)').matches;

const cancelContentScrollAnimation = () => {
  if (contentScrollAnimationRef !== null) {
    window.cancelAnimationFrame(contentScrollAnimationRef);
    contentScrollAnimationRef = null;
  }
};

// Custom smooth scroll function with offset
const smoothScrollTo = (elementId: string) => {
  const element = document.getElementById(elementId);
  if (!element) return;
  
  const offset = 120; // Padding from top (pixels)
  const elementPosition = element.getBoundingClientRect().top;
  const offsetPosition = elementPosition + window.scrollY - offset;
  
  const startPosition = window.scrollY;
  const distance = offsetPosition - startPosition;
  const duration = isMobileViewport() ? MOBILE_CONTENT_SCROLL_DURATION_MS : DESKTOP_CONTENT_SCROLL_DURATION_MS;

  if (prefersReducedMotion() || Math.abs(distance) < 24) {
    cancelContentScrollAnimation();
    window.scrollTo(0, offsetPosition);
    return;
  }

  cancelContentScrollAnimation();
  let start: number | null = null;
  
  contentScrollAnimationRef = window.requestAnimationFrame(function step(timestamp) {
    if (!start) start = timestamp;
    const progress = timestamp - start;
    const percentage = Math.min(progress / duration, 1);
    const ease = 1 - Math.pow(1 - percentage, 4);
    window.scrollTo(0, startPosition + distance * ease);
    if (progress < duration) {
      contentScrollAnimationRef = window.requestAnimationFrame(step);
    } else {
      contentScrollAnimationRef = null;
    }
  });
};

const easeInOutCubic = (t: number) => {
  if (t < 0.5) return 4 * t * t * t;
  return 1 - Math.pow(-2 * t + 2, 3) / 2;
};

const clamp = (value: number, min: number, max: number) => Math.max(min, Math.min(max, value));

const sanitizeSnippet = (text: string | undefined, fallback: string, max = 160) => {
  const value = (text || fallback).replace(/\s+/g, ' ').trim();
  if (!value) return fallback;
  return value.length > max ? `${value.slice(0, max - 1)}…` : value;
};

const normalizeNpcId = (npcId: string) => npcId.trim().toLowerCase().replace(/\s+/g, '_').replace(/[^a-z0-9_]/g, '').slice(0, 40);

const createEmptyCheckpointMemory = (checkpointId: string, triggerMode: TriggerMode = 'single'): CheckpointMemory => ({
  checkpointId,
  triggerMode,
  conditionStatus: {},
  attemptLog: [],
  npcMemory: {},
  sceneRecap: "",
  lastUpdatedTurn: 0,
});

const mergeUniqueCapped = (existing: string[], incoming: string[], cap: number) => {
  const merged = [...existing];
  incoming.forEach(value => {
    const clean = sanitizeSnippet(value, "", 90);
    if (clean && !merged.includes(clean)) merged.push(clean);
  });
  return merged.slice(-cap);
};

const mergeCheckpointMemory = (
  existing: CheckpointMemory,
  updates: MemoryUpdates,
  turnCount: number
): CheckpointMemory => {
  const next: CheckpointMemory = {
    ...existing,
    triggerMode: updates.triggerMode || existing.triggerMode,
    conditionStatus: { ...existing.conditionStatus },
    attemptLog: [...existing.attemptLog],
    npcMemory: { ...existing.npcMemory },
    sceneRecap: existing.sceneRecap,
    lastUpdatedTurn: turnCount,
  };

  updates.conditionUpdates?.forEach(update => {
    const id = sanitizeSnippet(update.id, "", 60);
    if (!id) return;
    next.conditionStatus[id] = !!update.met;
  });

  updates.attemptLogAdd?.forEach((attempt: CheckpointAttempt) => {
    const approach = sanitizeSnippet(attempt.approach, "Unknown approach", 60);
    const note = sanitizeSnippet(attempt.note, "No extra context.", 120);
    const outcome = attempt.outcome === 'success' || attempt.outcome === 'partial' ? attempt.outcome : 'failed';
    next.attemptLog.push({ approach, note, outcome });
  });
  next.attemptLog = next.attemptLog.slice(-CHECKPOINT_ATTEMPT_CAP);

  if (updates.npcMemoryUpdates) {
    Object.entries(updates.npcMemoryUpdates).forEach(([rawNpcId, npcDelta]: [string, NpcMemoryUpdate]) => {
      const npcId = normalizeNpcId(rawNpcId);
      if (!npcId) return;

      const existingNpc = next.npcMemory[npcId] || {
        stance: "unknown",
        trust: 0,
        knownFacts: [],
        unresolvedThreads: [],
        lastBeat: "",
      };

      let unresolvedThreads = [...existingNpc.unresolvedThreads];
      if (npcDelta.clearUnresolvedThreads?.length) {
        unresolvedThreads = unresolvedThreads.filter(thread => !npcDelta.clearUnresolvedThreads!.includes(thread));
      }

      next.npcMemory[npcId] = {
        stance: sanitizeSnippet(npcDelta.stance, existingNpc.stance || "unknown", 48),
        trust: clamp(existingNpc.trust + (npcDelta.trustDelta || 0), NPC_TRUST_MIN, NPC_TRUST_MAX),
        knownFacts: mergeUniqueCapped(existingNpc.knownFacts, npcDelta.knownFactsAdd || [], NPC_FACT_CAP),
        unresolvedThreads: mergeUniqueCapped(unresolvedThreads, npcDelta.unresolvedThreadsAdd || [], NPC_THREAD_CAP),
        lastBeat: sanitizeSnippet(npcDelta.lastBeat, existingNpc.lastBeat || "", 110),
      };
    });
  }

  if (updates.sceneRecapUpdate) {
    next.sceneRecap = sanitizeSnippet(updates.sceneRecapUpdate, existing.sceneRecap, SCENE_RECAP_MAX);
  }

  return next;
};

const buildFallbackSummary = (currentSummary: string, checkpointId: string, sceneRecap: string) => {
  const base = sanitizeSnippet(currentSummary, "The night keeps moving and the case grows stranger.", 350);
  const recap = sanitizeSnippet(sceneRecap, "Progress was made in the current scene.", 140);
  const combined = `${base} Latest (${checkpointId}): ${recap}`;
  return combined.length > 500 ? `${combined.slice(0, 499)}…` : combined;
};

const App: React.FC = () => {
  const [gameState, setGameState] = useState<GameState>(INITIAL_STATE);
  const [log, setLog] = useState<LogEntry[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [phase, setPhase] = useState<GamePhase>(GamePhase.MENU);
  const [lastDirectorNote, setLastDirectorNote] = useState<string>("");
  const [selectedModel, setSelectedModel] = useState<string>('gemini-3-flash-preview');
  const [lastError, setLastError] = useState<string | null>(null);
  const [suggestedActions, setSuggestedActions] = useState<string[]>([]);
  const [showScrollToBottom, setShowScrollToBottom] = useState(false);
  
  // Menu State
  const [inputGameId, setInputGameId] = useState("");
  const [isSpectator, setIsSpectator] = useState(false);
  const [isAdminQueryEnabled, setIsAdminQueryEnabled] = useState(false);
  const [isAdminUnlocked, setIsAdminUnlocked] = useState(false);

  // Note overlay state (lifted from EndingSequence so it survives mercy overlay open/close)
  const [isNoteOpen, setIsNoteOpen] = useState(false);
  // Controls the mercy ending overlay (timer mercy only)
  const [isMercyOverlayOpen, setIsMercyOverlayOpen] = useState(false);
  const [isHowToUseOpen, setIsHowToUseOpen] = useState(false);

  const [sessionStats, setSessionStats] = useState({
    totalInputTokens: 0,
    totalOutputTokens: 0,
    totalCost: 0,
  });
  const isPuzzleActive = !!(gameState.activePuzzle && gameState.activePuzzle.isActive);

  const logEndRef = useRef<HTMLDivElement>(null);
  const prevLogLengthRef = useRef(0);
  const unsubscribeRef = useRef<(() => void) | undefined | null>(null);
  const scrollToBottomAnimationRef = useRef<number | null>(null);
  const scrollVisibilityRafRef = useRef<number | null>(null);
  const adminPromptedRef = useRef(false);

  // --- ADMIN / GOD MODE FUNCTIONS ---

  const handleAdvance = () => {
    setGameState(advanceStoryCheckpoint);
  };

  const handleJumpToScene = (chapterId: string, checkpointIndex: number) => {
    const jumpingPastIntro = chapterId !== 'chapter-intro';
    setGameState(prev => {
        const needsIdentity = jumpingPastIntro && !prev.identity.name;
        const needsStats = jumpingPastIntro && prev.resources.health < 50;
        return {
            ...prev,
            story: { ...prev.story, chapterId, checkpointIndex, isChapterComplete: false },
            identity: needsIdentity ? { name: 'DEBUG' } : prev.identity,
            resources: needsStats
                ? { ...prev.resources, health: Math.max(prev.resources.health, 50), focus: Math.max(prev.resources.focus, 50) }
                : prev.resources,
            isGameOver: false,
            activePuzzle: undefined,
        };
    });
    if (jumpingPastIntro) {
        setPhase(GamePhase.PLAYING);
    }
  };

  const handleStatOverride = (stats: Partial<PlayerStats>, resources: Partial<{ health: number; focus: number }>) => {
    setGameState(prev => ({
        ...prev,
        stats: { ...prev.stats, ...stats },
        resources: { ...prev.resources, ...resources },
    }));
  };
    
  const handleInventoryAdd = (item: string) => {
      setGameState(prev => ({
          ...prev,
          inventory: [...new Set([...prev.inventory, item])]
      }));
  };

  const handleMercyEnding = () => {
      const updatedState = { ...gameState, isMercyEnding: 'timer' as const };
      setGameState(updatedState);
      setIsMercyOverlayOpen(true);
      if (gameState.gameId) saveTurn(gameState.gameId, updatedState, log);
  };

  const handleTimerExpired = () => {
      // Idempotent â€” safe to call even with stale closure state.
      // The id-based guard prevents duplicate entries.
      setLog(prev => {
          if (prev.some(e => e.id === 'timer-expired')) return prev;
          return [...prev, {
              id: 'timer-expired',
              type: MessageType.SYSTEM,
              content: "It is important that you take a moment to read this now â€” you can complete the rest of the investigation on your own time afterwards.",
              metadata: { alertLevel: 'critical', label: 'YOUR TIME HAS EXPIRED' }
          }];
      });
  };

  const handleCloseMercyOverlay = () => {
      setIsMercyOverlayOpen(false);
  };

  const handleTurnCountOverride = (count: number) => {
      setGameState((prev: GameState) => ({ ...prev, turnCount: count }));
  };

  const cancelScrollToBottomAnimation = () => {
      if (scrollToBottomAnimationRef.current !== null) {
          window.cancelAnimationFrame(scrollToBottomAnimationRef.current);
          scrollToBottomAnimationRef.current = null;
      }
  };

  const handleSmoothScrollToBottom = () => {
      const startY = window.scrollY;
      const targetY = Math.max(0, document.documentElement.scrollHeight - window.innerHeight);
      const distance = targetY - startY;
      const mobileViewport = isMobileViewport();
      const reducedMotion = prefersReducedMotion();
      if (Math.abs(distance) < 24) {
          window.scrollTo(0, targetY);
          return;
      }
      if (reducedMotion) {
          cancelScrollToBottomAnimation();
          window.scrollTo(0, targetY);
          return;
      }

      const duration = Math.min(
          mobileViewport ? MOBILE_MAX_SCROLL_TO_BOTTOM_DURATION_MS : MAX_SCROLL_TO_BOTTOM_DURATION_MS,
          Math.max(
              mobileViewport ? MOBILE_MIN_SCROLL_TO_BOTTOM_DURATION_MS : MIN_SCROLL_TO_BOTTOM_DURATION_MS,
              Math.abs(distance) * (mobileViewport ? 0.28 : 0.36)
          )
      );

      let startTime: number | null = null;
      cancelScrollToBottomAnimation();

      const step = (timestamp: number) => {
          if (!startTime) startTime = timestamp;
          const progress = Math.min((timestamp - startTime) / duration, 1);
          const easedProgress = easeInOutCubic(progress);
          window.scrollTo(0, startY + (distance * easedProgress));

          if (progress < 1) {
              scrollToBottomAnimationRef.current = window.requestAnimationFrame(step);
          } else {
              scrollToBottomAnimationRef.current = null;
          }
      };

      scrollToBottomAnimationRef.current = window.requestAnimationFrame(step);
  };

  const updateScrollToBottomVisibility = () => {
      const logEnd = logEndRef.current;
      if (!logEnd) {
          setShowScrollToBottom(false);
          return;
      }

      const distanceFromBottom = logEnd.getBoundingClientRect().top - window.innerHeight;
      const shouldShow = distanceFromBottom > (window.innerHeight * SCROLL_TO_BOTTOM_VIEWPORT_THRESHOLD);
      setShowScrollToBottom(prev => (prev === shouldShow ? prev : shouldShow));
  };

  // --- INITIALIZATION ---
  
  // Helper to load game
  const initGameSubscription = (id: string) => {
      // Clear previous subscription
      if (unsubscribeRef.current) {
          unsubscribeRef.current();
          unsubscribeRef.current = null;
      }

      setPhase(GamePhase.BOOT);
      setLastError(null);

      const sub = subscribeToGame(id, (data) => {
          if (!data) {
              setLastError("CASE FILE NOT FOUND. CHECK ID.");
              setPhase(GamePhase.MENU);
              // Clean up if we failed
              if (unsubscribeRef.current) unsubscribeRef.current();
              unsubscribeRef.current = null;
              return;
          }

          setGameState(data.state);
          setLastDirectorNote(data.state.lastDirectorNote || ""); // Restore director note
          
          const currentLog = data.log || [];
          const hasIntro = currentLog.some(e => e.id === 'intro-1');
          const isFreshGame = data.state.turnCount === 0;

          if (isFreshGame && !hasIntro) {
               setLog(INTRO_SEQUENCE);  // Set immediately to prevent layout jump

               setTimeout(() => {
                  setPhase(GamePhase.NAMING);
                  saveTurn(id, data.state, INTRO_SEQUENCE);
               }, 1000);
          } else {
              // Standard Resume
              setLog(currentLog);
              setPhase(data.state.identity.name ? GamePhase.PLAYING : GamePhase.NAMING);
          }
      });
      unsubscribeRef.current = sub;
  };

  useEffect(() => {
    let isMounted = true;

    const initializeFromUrl = async () => {
      // Check URL params for access mode and Game ID
      const params = new URLSearchParams(window.location.search);
      let urlGameId = params.get('gameId');
      const spectateParam = params.get('spectate');
      const adminParam = params.get('admin');
      const adminRequested = adminParam === '1';

      if (spectateParam === 'true') {
          setIsSpectator(true);
      }

      setIsAdminQueryEnabled(adminRequested);

      if (!adminRequested) {
          sessionStorage.removeItem(ADMIN_UNLOCK_STORAGE_KEY);
          setIsAdminUnlocked(false);
      } else if (sessionStorage.getItem(ADMIN_UNLOCK_STORAGE_KEY) === '1') {
          setIsAdminUnlocked(true);
      } else if (!adminPromptedRef.current) {
          adminPromptedRef.current = true;
          const enteredPassword = window.prompt('Enter admin password');
          if (enteredPassword && enteredPassword.trim()) {
              const verified = await verifyAdminPanelPassword(enteredPassword.trim());
              if (verified) {
                  sessionStorage.setItem(ADMIN_UNLOCK_STORAGE_KEY, '1');
                  if (isMounted) setIsAdminUnlocked(true);
              } else {
                  sessionStorage.removeItem(ADMIN_UNLOCK_STORAGE_KEY);
                  if (isMounted) setIsAdminUnlocked(false);
                  window.alert('Invalid admin password.');
              }
          } else if (isMounted) {
              setIsAdminUnlocked(false);
          }
      }

      if (!urlGameId && window.location.hash.includes('gameId')) {
          const match = window.location.hash.match(/gameId=([^&]*)/);
          if (match) urlGameId = match[1];
      }

      if (urlGameId) {
          initGameSubscription(urlGameId);
      }
    };

    void initializeFromUrl();

    return () => {
        isMounted = false;
        if (unsubscribeRef.current) unsubscribeRef.current();
    };
  }, []);

  // Scroll Logic
  useEffect(() => {
    const isNewContent = log.length > prevLogLengthRef.current;
    if (isNewContent) {
      const firstNewEntry = log[prevLogLengthRef.current];
      if (firstNewEntry?.id === 'intro-1') {
          prevLogLengthRef.current = log.length;
          return;
      }
      if (firstNewEntry && (firstNewEntry.type === MessageType.NARRATIVE || firstNewEntry.type === MessageType.SYSTEM || firstNewEntry.type === MessageType.ACTION || firstNewEntry.type === MessageType.TUTORIAL)) {
        requestAnimationFrame(() => smoothScrollTo(firstNewEntry.id));
      } else if (firstNewEntry?.type === MessageType.THOUGHT) {
        logEndRef.current?.scrollIntoView({ behavior: prefersReducedMotion() ? 'auto' : 'smooth' });
      }
      prevLogLengthRef.current = log.length;
    }
  }, [log]);

  // Loader Scroll
  useEffect(() => {
    if (isLoading) requestAnimationFrame(() => logEndRef.current?.scrollIntoView({ behavior: prefersReducedMotion() ? 'auto' : 'smooth' }));
  }, [isLoading]);

  useEffect(() => {
      const scheduleVisibilityUpdate = () => {
          if (scrollVisibilityRafRef.current !== null) return;
          scrollVisibilityRafRef.current = window.requestAnimationFrame(() => {
              scrollVisibilityRafRef.current = null;
              updateScrollToBottomVisibility();
          });
      };

      scheduleVisibilityUpdate();
      window.addEventListener('scroll', scheduleVisibilityUpdate, { passive: true });
      window.addEventListener('resize', scheduleVisibilityUpdate);

      return () => {
          window.removeEventListener('scroll', scheduleVisibilityUpdate);
          window.removeEventListener('resize', scheduleVisibilityUpdate);
          if (scrollVisibilityRafRef.current !== null) {
              window.cancelAnimationFrame(scrollVisibilityRafRef.current);
              scrollVisibilityRafRef.current = null;
          }
      };
  }, []);

  useEffect(() => {
      if (isPuzzleActive) {
          setShowScrollToBottom(false);
          return;
      }
      requestAnimationFrame(() => updateScrollToBottomVisibility());
  }, [log.length, isLoading, phase, isPuzzleActive]);

  useEffect(() => {
      return () => {
          cancelScrollToBottomAnimation();
          cancelContentScrollAnimation();
      };
  }, []);

  const startDemoGame = async () => {
      if (getDemoPlaysCount() >= DEMO_MAX_PLAYS) {
          setLastError(`TRIAL LIMIT REACHED. You have already used your ${DEMO_MAX_PLAYS} free trials. Enter a Case ID or purchase the full experience.`);
          return;
      }
      incrementDemoPlays();
      const demoConfig: GameConfig = {
          mode: 'DEMO',
          limits: { maxTurns: DEMO_TURN_LIMIT }
      };
      await startNewGame(demoConfig);
  };

  const startNewGame = async (config: GameConfig) => {
      setIsLoading(true);
      try {
          const newId = await createNewGame(INITIAL_STATE, config);
          
          try {
              const newUrl = new URL(window.location.href);
              newUrl.searchParams.set('gameId', newId);
              window.history.pushState({ path: newUrl.toString() }, '', newUrl.toString());
          } catch (e) {
              console.warn("Could not pushState. Using hash.");
              try { window.location.hash = `gameId=${newId}`; } catch (e2) {}
          }
          
          setGameState(prev => ({ ...prev, gameId: newId, config }));
          setLog(INTRO_SEQUENCE);  // Set immediately to prevent layout jump
          setPhase(GamePhase.BOOT);

          setTimeout(() => {
             setPhase(GamePhase.NAMING);
             saveTurn(newId, { ...INITIAL_STATE, gameId: newId, config }, INTRO_SEQUENCE);
          }, 1500);
          
      } catch (e) {
          console.error(e);
          setLastError("Failed to create game on server.");
      } finally {
          setIsLoading(false);
      }
  };

  // --- GAME LOGIC ---

  const advanceStoryCheckpoint = (currentState: GameState): GameState => {
    const chapterIndex = CHAPTER_MAP.findIndex(c => c.id === currentState.story.chapterId);
    if (chapterIndex === -1) return currentState;

    const currentChapter = CHAPTER_MAP[chapterIndex];
    const nextCheckpointIndex = currentState.story.checkpointIndex + 1;

    if (nextCheckpointIndex >= currentChapter.checkpoints.length) {
       const nextChapter = CHAPTER_MAP[chapterIndex + 1];
       if (nextChapter) {
           return {
               ...currentState,
               story: { chapterId: nextChapter.id, checkpointIndex: 0, isChapterComplete: false },
               activePuzzle: undefined
           };
       } else {
           return {
               ...currentState,
               isGameOver: true,
               story: { ...currentState.story, isChapterComplete: true }
           };
       }
    }
    return { ...currentState, story: { ...currentState.story, checkpointIndex: nextCheckpointIndex } };
  };

  const executeTurn = async (inputText: string, currentState: GameState, currentLog: LogEntry[], isSystemEvent: boolean = false) => {
    const maxTurns = currentState.config?.limits?.maxTurns;
    if (maxTurns && currentState.turnCount >= maxTurns && !isSystemEvent) {
        const endMsg: LogEntry = {
            id: `end-${Date.now()}`,
            type: MessageType.SYSTEM,
            content: "SESSION LIMIT REACHED.\nTHE STORY CLOSES IN.",
            metadata: { alertLevel: 'critical', label: 'TIME IS UP' }
        };
        const updatedState = { ...currentState, isMercyEnding: 'turns' as const };
        const newLog = [...currentLog, endMsg];
        setGameState(updatedState);
        setLog(newLog);
        if (updatedState.gameId) saveTurn(updatedState.gameId, updatedState, newLog);
        return;
    }

    setIsLoading(true);
    setLastError(null);
    setSuggestedActions([]);

    try {
      const response = await generateNextTurn(inputText, currentState, currentLog, phase, selectedModel);
      console.log("Turn Response:", response);
      
      const directorNote = response.directorNotes || "";
      setLastDirectorNote(directorNote);

      if (response.suggestedActions) {
        // Filter out any suggestions that were just used
        const lowerCaseInput = inputText.toLowerCase();
        const filteredSuggestions = response.suggestedActions.filter(s => s.toLowerCase() !== lowerCaseInput);
        setSuggestedActions(filteredSuggestions);
      }

      if (response.tokenUsage) {
          setSessionStats(prev => ({
            totalInputTokens: prev.totalInputTokens + response.tokenUsage!.inputTokens,
            totalOutputTokens: prev.totalOutputTokens + response.tokenUsage!.outputTokens,
            totalCost: prev.totalCost + ((response.tokenUsage!.inputTokens/1e6)*0.5) + ((response.tokenUsage!.outputTokens/1e6)*3)
          }));
      }

      const prevState = { ...currentState };
      let nextState = { ...currentState, lastDirectorNote: directorNote };
      nextState.turnCount = (nextState.turnCount || 0) + 1;

      const newEntries: LogEntry[] = [];

      if (response.systemUpdates) {
          const updates = response.systemUpdates;
          
          if (updates.statUpdates) {
             updates.statUpdates.forEach(u => nextState.stats = { ...nextState.stats, [u.stat]: u.value });
          }
          if (updates.resourceChanges) {
             const { health = 0, focus = 0 } = updates.resourceChanges;
             let newHealth = nextState.resources.health + health;
             let newFocus = nextState.resources.focus + focus;
             if (nextState.story.chapterId === 'chapter-intro') {
                 if (health < 0) newHealth = nextState.resources.health; 
                 if (focus < 0) newFocus = nextState.resources.focus;
             }
             nextState.resources = { health: Math.max(5, Math.min(100, newHealth)), focus: Math.max(0, Math.min(100, newFocus)) };
          }
          if (updates.newTraits) nextState.traits = [...new Set([...nextState.traits, ...updates.newTraits])];
          if (updates.identityUpdate) nextState.identity = { ...nextState.identity, ...updates.identityUpdate };
          if (updates.locationUpdate) {
              nextState.location = updates.locationUpdate;
          }
          if (updates.storySummaryUpdate) {
              nextState.storySummary = updates.storySummaryUpdate;
              nextState.globalStorySummary = updates.storySummaryUpdate;
              nextState.lastGlobalSummaryTurn = nextState.turnCount;
          }
          
          if (updates.currentInjury !== undefined) {
              const injuryText = updates.currentInjury.trim();
              if (injuryText.toUpperCase() === "CLEAR") nextState.currentInjury = null;
              else if (injuryText.length > 0) nextState.currentInjury = injuryText;
          }

          if (updates.inventoryUpdates) {
             const { add = [], remove = [] } = updates.inventoryUpdates;
             if (remove.length > 0) nextState.inventory = nextState.inventory.filter(i => !remove.includes(i));
             if (add.length > 0) nextState.inventory = [...new Set([...nextState.inventory, ...add])];
          }

          if (nextState.story.chapterId !== 'chapter-intro' && updates.memoryUpdates) {
              const checkpointId = updates.memoryUpdates.checkpointId || getCheckpointId(nextState.story.chapterId, nextState.story.checkpointIndex);
              if (checkpointId) {
                  const existingMemory = nextState.checkpointMemory?.[checkpointId] || createEmptyCheckpointMemory(checkpointId, updates.memoryUpdates.triggerMode || 'single');
                  const mergedMemory = mergeCheckpointMemory(existingMemory, updates.memoryUpdates, nextState.turnCount);
                  nextState.checkpointMemory = {
                      ...(nextState.checkpointMemory || {}),
                      [checkpointId]: mergedMemory
                  };

                  const isSummaryStale = nextState.turnCount - (nextState.lastGlobalSummaryTurn || 0) >= GLOBAL_SUMMARY_FALLBACK_TURNS;
                  if (!updates.storySummaryUpdate && updates.memoryUpdates.sceneRecapUpdate && isSummaryStale) {
                      const fallbackSummary = buildFallbackSummary(
                          nextState.globalStorySummary || nextState.storySummary,
                          checkpointId,
                          mergedMemory.sceneRecap
                      );
                      nextState.storySummary = fallbackSummary;
                      nextState.globalStorySummary = fallbackSummary;
                      nextState.lastGlobalSummaryTurn = nextState.turnCount;
                  }
              }
          }
          
          if (updates.advanceStory) {
              if (!updates.storySummaryUpdate) {
                  const currentCheckpointId = getCheckpointId(nextState.story.chapterId, nextState.story.checkpointIndex) || 'current-scene';
                  const recap = nextState.checkpointMemory?.[currentCheckpointId]?.sceneRecap || "Progress was made and the scene transitioned.";
                  const fallbackSummary = buildFallbackSummary(
                      nextState.globalStorySummary || nextState.storySummary,
                      currentCheckpointId,
                      recap
                  );
                  nextState.storySummary = fallbackSummary;
                  nextState.globalStorySummary = fallbackSummary;
                  nextState.lastGlobalSummaryTurn = nextState.turnCount;
              }

              const advancedState = advanceStoryCheckpoint(nextState);
              if (advancedState.story.chapterId !== prevState.story.chapterId || advancedState.story.checkpointIndex !== prevState.story.checkpointIndex) {
                  const chapter = CHAPTER_MAP.find(c => c.id === advancedState.story.chapterId);
                  const checkpoint = chapter?.checkpoints[advancedState.story.checkpointIndex];
                  if (checkpoint) {
                      newEntries.push({
                          id: `cp-${Date.now()}`,
                          type: MessageType.SYSTEM,
                          content: checkpoint.title,
                          metadata: { alertLevel: 'checkpoint' }
                      });
                  }
              }
              nextState = advancedState;
          }
      }

      const narrativeText = response.narrativeSegment;
      if (narrativeText && narrativeText.toUpperCase() !== "SILENCE.") {
        newEntries.push({ id: `nar-${Date.now()}`, type: MessageType.NARRATIVE, content: narrativeText });
      }

      if (response.systemUpdates?.systemMessage) {
        newEntries.push({ 
            id: `obs-${Date.now()}`,
            type: MessageType.OBSERVATION, 
            content: response.systemUpdates.systemMessage
        });
      }

      if (response.systemUpdates?.resourceChanges) {
          const { health, healthReason, focus, focusReason } = response.systemUpdates.resourceChanges;
          const formatReason = (reason: string, value: number) => {
              if (!reason) return `(${value > 0 ? '+' : ''}${value})`;
              if (reason.includes('(') && reason.includes(')')) return reason;
              const sign = value > 0 ? '+' : '';
              return `${reason} (${sign}${value})`
          };

          if (health && healthReason) {
              const prefix = health > 0 ? "HEALTH GAINED" : "HEALTH LOST";
              newEntries.push({ id: `res-h-${Date.now()}`, type: MessageType.SYSTEM, content: `${prefix}\n"${formatReason(healthReason, health)}"` });
          }
          if (focus && focusReason) {
              const prefix = focus > 0 ? "FOCUS GAINED" : "FOCUS LOST";
              newEntries.push({ id: `res-f-${Date.now()}`, type: MessageType.SYSTEM, content: `${prefix}\n"${formatReason(focusReason, focus)}"` });
          }
      }
      
      if (response.systemUpdates?.statUpdates) {
          response.systemUpdates.statUpdates.forEach(update => {
              const oldVal = prevState.stats[update.stat];
              if (update.value !== oldVal) {
                  const change = update.value > oldVal ? "IMPROVED" : "DEGRADED";
                  newEntries.push({
                      id: `stat-${Date.now()}-${update.stat}`,
                      type: MessageType.SYSTEM,
                      content: `STAT ${change}: ${update.stat.toUpperCase()}\n"${update.reason}"`
                  });
              }
          });
      }

      const justAdvanced = nextState.story.checkpointIndex !== prevState.story.checkpointIndex || nextState.story.chapterId !== prevState.story.chapterId;
      const injuryChanged = nextState.currentInjury !== prevState.currentInjury;
      const isIntroFirstReveal =
          prevState.story.chapterId === 'chapter-intro' &&
          prevState.story.checkpointIndex === 0 &&
          nextState.story.checkpointIndex === 1;

      if (!injuryChanged && isIntroFirstReveal && nextState.currentInjury) {
          newEntries.push({
              id: `inj-new-${Date.now()}`,
              type: MessageType.SYSTEM,
              content: `"${nextState.currentInjury.replace(/ \(EXAMINED\)/gi, '').trim()}"`,
              metadata: { alertLevel: 'critical', label: 'NEW TRAUMA DETECTED' }
          });
      }

      if (injuryChanged) {
          const newInjury = nextState.currentInjury;
          const oldInjury = prevState.currentInjury;
          // Treat intro-0 advance as a first reveal even if a stale injury existed in state.

          if (newInjury && (!oldInjury || isIntroFirstReveal)) {
              newEntries.push({
                  id: `inj-new-${Date.now()}`,
                  type: MessageType.SYSTEM,
                  content: `"${newInjury.replace(/ \(EXAMINED\)/i, '')}"`,
                  metadata: { alertLevel: 'critical', label: 'NEW TRAUMA DETECTED' }
              });
          } else if (newInjury && oldInjury) {
              const cleanInjury = newInjury.replace(/ \(EXAMINED\)/gi, '').trim();
              newEntries.push({ 
                  id: `inj-upd-${Date.now()}`,
                  type: MessageType.SYSTEM, 
                  content: `"${cleanInjury}"`,
                  metadata: { alertLevel: 'warning', label: 'INJURY STATUS UPDATED' }
              });
          } else if (!newInjury && oldInjury) {
              newEntries.push({ 
                  id: `inj-clr-${Date.now()}`,
                  type: MessageType.SYSTEM, 
                  content: `INJURY CLEARED: ${oldInjury.toUpperCase()}`,
                  metadata: { alertLevel: 'info', label: 'HEALTH UPDATE' } 
              });
          }
      }
      
      if (nextState.story.chapterId === 'chapter-intro') {
          if (phase === GamePhase.NAMING) {
              newEntries.push({
                  id: `tut-1-${Date.now()}`,
                  type: MessageType.TUTORIAL,
                  content: "PROBABLY A GOOD IDEA TO INSPECT YOUR INJURY"
              });
          }
          else if (justAdvanced && prevState.story.checkpointIndex === 0) { // Advanced to CP 1
              newEntries.push({
                  id: `tut-dossier-${Date.now()}`,
                  type: MessageType.TUTORIAL,
                  content: "CHECK THE DOSSIER (TOP RIGHT) TO MONITOR VITALS AND INJURIES."
              });
              newEntries.push({
                  id: `tut-2-${Date.now()}`,
                  type: MessageType.TUTORIAL,
                  content: "GET OUT OF THE TUB AND USE THE TOWEL ON YOUR INJURY"
              });
              if (ENABLE_HOW_TO_USE_TUTORIAL) {
                  newEntries.push({
                      id: `how-to-use-${Date.now()}`,
                      type: MessageType.ACTION,
                      content: "HOW TO USE",
                      metadata: { label: "HOW TO USE" }
                  });
              }
          }
          else if (justAdvanced && prevState.story.checkpointIndex === 1) { // Advanced to CP 2
              newEntries.push({
                  id: `tut-3-${Date.now()}`,
                  type: MessageType.TUTORIAL,
                  content: "LIE DOWN ON THE BED TO REGAIN FOCUS."
              });
          }
      } else if (justAdvanced && prevState.story.chapterId === 'chapter-intro') { // Finished Tutorial
           newEntries.push({
               id: `tut-mechanics-${Date.now()}`,
               type: MessageType.TUTORIAL,
               content: "TUTORIAL COMPLETE. THE EXPERIENCE WILL RELY ENTIRELY UPON YOUR UNIQUE THOUGHTS AND SUGGESTIONS. THE REST IS UP TO YOU. GOOD LUCK."
           });
      }

      const addedItems = nextState.inventory.filter(item => !prevState.inventory.includes(item));
      if (addedItems.length > 0) {
          addedItems.forEach(item => {
              newEntries.push({ id: `item-${Date.now()}-${item}`, type: MessageType.SYSTEM, content: `ITEM ACQUIRED\n"${item}"` });
          });
      }

      
      if (response.systemUpdates?.hint) {
        newEntries.push({ 
            id: `hint-${Date.now()}`, 
            type: MessageType.TUTORIAL, 
            content: response.systemUpdates.hint,
            metadata: { label: 'HINT' }
        });
      }
      
      if (response.systemUpdates?.triggerPuzzle) {
          newEntries.push({
              id: `act-${Date.now()}`,
              type: MessageType.ACTION,
              content: `FOUND: ${response.systemUpdates.triggerPuzzle.context.toUpperCase()}`,
              metadata: { puzzleData: { type: response.systemUpdates.triggerPuzzle.type as any, solution: response.systemUpdates.triggerPuzzle.solution, context: response.systemUpdates.triggerPuzzle.context } }
          });
      }
      
      // Turns warning: fire once when remaining turns first drop below threshold
      const warningMaxTurns = nextState.config?.limits?.maxTurns;
      if (warningMaxTurns && nextState.config?.turnsWarningEnabled && !nextState.turnsWarningTriggered) {
          const remaining = warningMaxTurns - nextState.turnCount;
          if (remaining > 0 && remaining <= TURNS_WARNING_THRESHOLD) {
              newEntries.push({
                  id: `turns-warn-${Date.now()}`,
                  type: MessageType.SYSTEM,
                  content: `YOU HAVE ${remaining} TURNS REMAINING.\nMonitor your progress in the DOSSIER.`,
                  metadata: { alertLevel: 'critical', label: 'TIME IS RUNNING OUT' }
              });
              nextState.turnsWarningTriggered = true;
          }
      }

      setGameState(nextState);
      setLog(prev => [...prev, ...newEntries]);
      
      if (nextState.gameId) {
          const finalLog = [...currentLog, ...newEntries];
          saveTurn(nextState.gameId, nextState, finalLog);
      }
      
      if (phase === GamePhase.NAMING && response.systemUpdates?.identityUpdate?.name) {
          setPhase(GamePhase.PLAYING);
      }

    } catch (error) {
      console.error(error);
      const msg = error instanceof Error && error.message.includes("time") ? "Network Timeout." : "Static. API Error.";
      setLog(prev => [...prev, { id: `err-${Date.now()}`, type: MessageType.SYSTEM, content: msg, metadata: { alertLevel: 'critical', label: 'API ERROR' } }]);
    } finally {
      setIsLoading(false);
    }
  };

  const handleThoughtSubmit = async (thought: string) => {
    if (!thought.trim() || isSpectator) return;
    
    const thoughtEntry: LogEntry = { 
        id: `thought-${Date.now()}`,
        type: MessageType.THOUGHT, 
        content: thought 
    };
    
    const newLog = [...log, thoughtEntry];
    setLog(newLog);
    
    await executeTurn(thought, gameState, newLog);
  };

  const handleInteractionClick = useCallback((entry: LogEntry) => {
      if (isSpectator) return;
      if (entry.id.startsWith('how-to-use-')) {
          setIsHowToUseOpen(true);
          return;
      }
      if (!entry.metadata?.puzzleData) return;
      setGameState(prev => ({ ...prev, activePuzzle: { isActive: true, type: entry.metadata!.puzzleData!.type, solution: entry.metadata!.puzzleData!.solution, context: entry.metadata!.puzzleData!.context, difficulty: 'easy' } }));
  }, [isSpectator]);

  const handlePuzzleSolve = () => {
      const solution = gameState.activePuzzle?.solution;
      const currentCPId = getCheckpointId(gameState.story.chapterId, gameState.story.checkpointIndex);
      const updatedState = { ...gameState, activePuzzle: undefined, solvedPuzzleIds: [...(gameState.solvedPuzzleIds || []), currentCPId || ''] };
      setGameState(updatedState);
      const successLog: LogEntry = { id: `puz-solved-${Date.now()}`, type: MessageType.SYSTEM, content: `DECRYPTED: "${solution}"`, metadata: { alertLevel: 'info' } };
      const newLog = [...log, successLog];
      setLog(newLog);
      if (gameState.gameId) saveTurn(gameState.gameId, updatedState, newLog);
      
      const systemTrigger = `[SYSTEM EVENT]: PUZZLE SOLVED. SOLUTION: "${solution}". CONTEXT: "${gameState.activePuzzle?.context}". React immediately.`;
      executeTurn(systemTrigger, updatedState, newLog, true);
  };

  const handleMenuSubmit = (e: React.FormEvent) => {
      e.preventDefault();
      if (!inputGameId) return;

      try {
          const url = new URL(window.location.href);
          url.searchParams.set('gameId', inputGameId);
          window.history.pushState({}, '', url.toString());
      } catch (err) {
          console.warn("URL update failed", err);
      }

      initGameSubscription(inputGameId);
  };

  const handleReset = () => {
    try {
        const url = new URL(window.location.href);
        url.searchParams.delete('gameId');
        url.searchParams.delete('spectate');
        window.history.replaceState({}, '', url.pathname + url.search);
        if (window.location.hash.includes('gameId')) {
             window.history.replaceState({}, '', url.pathname + url.search);
        }
    } catch (e) {
        console.warn("Could not clear URL:", e);
    }
    
    if (unsubscribeRef.current) {
        unsubscribeRef.current();
        unsubscribeRef.current = null;
    }

    setGameState({ ...INITIAL_STATE });
    setLog([]);
    setPhase(GamePhase.MENU);
    setLastDirectorNote("");
    setLastError(null);
    setSuggestedActions([]);
    setInputGameId("");
    setIsSpectator(false);
    setIsNoteOpen(false);
    setIsMercyOverlayOpen(false);
    setIsHowToUseOpen(false);
  };


  if (phase === GamePhase.MENU) {
      return (
          <div className="min-h-screen font-sans text-ink relative overflow-hidden flex items-center justify-center">
              <CinematicBackground />
              <div className="relative z-20 w-full max-w-md p-8 bg-paper-dark border-2 border-ink shadow-2xl">
                  <BleedingQuestionMark />
                  <div className="text-center mb-8">
                      <h1 className="font-display text-4xl text-ink tracking-widest mb-2">DEAD MAN'S HAND</h1>
                      <div className="text-blood font-typewriter text-xs tracking-[0.5em]">INTERACTIVE NOIR</div>
                  </div>

                  <div className="space-y-8 font-typewriter">
                      
                      <div className="border-b border-ink-faint pb-6">
                          <button 
                             onClick={startDemoGame}
                             className="w-full py-4 border-2 border-ink bg-ink text-paper-dark hover:bg-white hover:text-black transition-all uppercase tracking-widest font-bold text-lg"
                          >
                             INITIATE DEMO
                          </button>
                          <div className="text-center mt-2 text-[10px] text-ink-light uppercase tracking-wider opacity-60">
                              {(() => {
                                  const remaining = DEMO_MAX_PLAYS - getDemoPlaysCount();
                                  return remaining > 0
                                      ? `Trial Version â€¢ ${DEMO_TURN_LIMIT} Turns â€¢ ${remaining} attempt${remaining === 1 ? '' : 's'} remaining`
                                      : 'No trials remaining â€” enter a Case ID below';
                              })()}
                          </div>
                      </div>

                      <div>
                          <div className="text-center text-xs text-ink-light mb-4 tracking-[0.2em] uppercase">
                              ACCESS SECURE TERMINAL
                          </div>
                          
                          <form onSubmit={handleMenuSubmit} className="flex flex-col gap-3">
                              <input 
                                 type="text" 
                                 value={inputGameId} 
                                 onChange={(e) => setInputGameId(e.target.value)}
                                 placeholder="ENTER CASE ID"
                                 className="w-full bg-black border border-ink-faint p-3 text-ink focus:border-blood outline-none uppercase text-center tracking-widest"
                              />
                              <button 
                                type="submit" 
                                disabled={!inputGameId}
                                className="w-full bg-ink-faint/20 border border-ink-faint text-ink px-4 py-3 hover:bg-blood hover:border-blood hover:text-white transition-colors uppercase tracking-widest disabled:opacity-50"
                              >
                                LOAD CASE FILE
                              </button>
                          </form>
                          {lastError && <div className="text-red-500 text-[10px] mt-2 text-center font-bold tracking-widest bg-red-900/20 p-2 border border-red-900">{lastError}</div>}
                      </div>

                  </div>
              </div>
          </div>
      );
  }

  if (phase === GamePhase.ENDED) {
      return (
        <div className="min-h-screen font-sans text-ink relative overflow-hidden flex items-center justify-center">
            <CinematicBackground />
            <div className="relative z-20 text-center max-w-lg p-6 bg-paper-dark border-4 border-blood">
                <h1 className="font-display text-4xl text-blood mb-4">CONNECTION TERMINATED</h1>
                <p className="font-typewriter text-ink mb-6">
                    {gameState.config?.mode === 'DEMO'
                        ? "The demo limit has been reached. Purchase the full experience to uncover the truth."
                        : "Session limit reached."}
                </p>
                <button
                    onClick={handleReset}
                    className="px-8 py-3 bg-ink text-paper-dark font-bold hover:bg-white uppercase tracking-widest"
                >
                    Return to Menu
                </button>
            </div>
        </div>
      );
  }

  const hasVisibleSuggestionCards =
      !isSpectator &&
      !isLoading &&
      !isPuzzleActive &&
      !gameState.isGameOver &&
      gameState.isMercyEnding !== 'turns' &&
      gameState.story.chapterId !== 'chapter-intro' &&
      suggestedActions.length > 0;

  return (
    <div className="min-h-screen font-sans text-ink selection:bg-blood-dried selection:text-white relative overflow-hidden">
        <style>{`
            .god-mode-select {
                background-color: #111;
                border: 1px solid #c00;
                color: #eee;
                padding: 6px 8px;
                flex-grow: 1;
                font-size: 11px;
            }
            .god-mode-button {
                background-color: #c00;
                color: white;
                border: none;
                padding: 8px;
                text-transform: uppercase;
                font-weight: bold;
                font-size: 10px;
                letter-spacing: 0.1em;
                cursor: pointer;
                transition: background-color 0.2s;
            }
            .god-mode-button:hover { background-color: #900; }
            .god-mode-button-subtle {
                background-color: #500;
                color: #fdd;
            }
            .god-mode-button-subtle:hover { background-color: #700; }
            .god-mode-input {
                background-color: #000;
                border: 1px solid #777;
                color: #fff;
                width: 100%;
                padding: 4px;
                font-size: 12px;
            }
            @keyframes timer-edge-pulse {
                0% {
                    box-shadow: 0 0 0 0 rgba(153, 27, 27, 0.28), 0 0 0 1px rgba(153, 27, 27, 0.12) inset;
                }
                50% {
                    box-shadow: 0 0 0 8px rgba(153, 27, 27, 0.06), 0 0 16px 2px rgba(153, 27, 27, 0.22), 0 0 0 1px rgba(153, 27, 27, 0.18) inset;
                }
                100% {
                    box-shadow: 0 0 0 0 rgba(153, 27, 27, 0), 0 0 0 1px rgba(153, 27, 27, 0.12) inset;
                }
            }
            .timer-expired-card {
                animation: timer-edge-pulse 2.1s ease-in-out infinite;
            }
        `}</style>

      <CinematicBackground />

      <div className="relative z-10 min-h-screen">
        {!isSpectator && isAdminQueryEnabled && isAdminUnlocked && (
            <AdminPanel
                state={gameState}
                onAdvance={handleAdvance}
                onJumpToScene={handleJumpToScene}
                onStatOverride={handleStatOverride}
                onInventoryAdd={handleInventoryAdd}
                onReset={handleReset}
                lastDirectorNote={lastDirectorNote}
                sessionStats={sessionStats}
                currentModel={selectedModel}
                onModelChange={setSelectedModel}
                lastError={lastError}
                onTurnCountOverride={handleTurnCountOverride}
            />
        )}
        <HUD state={gameState} onMercyEnding={handleMercyEnding} onTimerExpired={handleTimerExpired} />
        
        {isPuzzleActive && (
            <>
            {gameState.activePuzzle?.type === 'CIPHER' && (
                <CipherPuzzle 
                    solution={gameState.activePuzzle.solution}
                    context={gameState.activePuzzle.context}
                    onSolve={handlePuzzleSolve}
                    onClose={() => setGameState(p => ({...p, activePuzzle: undefined}))}
                />
            )}
            {gameState.activePuzzle?.type === 'KEYPAD' && (
                <KeypadPuzzle
                    solution={gameState.activePuzzle.solution}
                    context={gameState.activePuzzle.context}
                    onSolve={handlePuzzleSolve}
                    onClose={() => setGameState(p => ({...p, activePuzzle: undefined}))}
                />
            )}
            {gameState.activePuzzle?.type === 'DIAL' && (
                <DialPuzzle
                    solution={gameState.activePuzzle.solution}
                    context={gameState.activePuzzle.context}
                    onSolve={handlePuzzleSolve}
                    onClose={() => setGameState(p => ({...p, activePuzzle: undefined}))}
                />
            )}
            </>
        )}
        
        <div className="max-w-3xl mx-auto px-6 pt-12 pb-72 min-h-screen flex flex-col">
            <div className="flex flex-col gap-8">
            <BleedingQuestionMark />
            <LogFeed
                log={log}
                isSpectator={isSpectator}
                gameConfig={gameState.config}
                onInteractionClick={handleInteractionClick}
            />
            
            {isLoading && <ThinkingLoader model={selectedModel} />}

            {(gameState.isGameOver || gameState.isMercyEnding === 'turns') && (
                <div id="ending-sequence">
                    <EndingSequence
                        config={gameState.config}
                        playerName={gameState.identity.name}
                        caseId={gameState.gameId}
                        onReset={handleReset}
                        isMercyEnding={gameState.isMercyEnding}
                        isNoteOpen={isNoteOpen}
                        onNoteChange={setIsNoteOpen}
                    />
                </div>
            )}

            <div ref={logEndRef} className="h-1" />
            </div>
        </div>

        {phase === GamePhase.PLAYING && showScrollToBottom && !isPuzzleActive && !isMercyOverlayOpen && (
            <button
                onClick={handleSmoothScrollToBottom}
                className={`fixed right-4 md:right-8 ${hasVisibleSuggestionCards ? 'bottom-48 md:bottom-52' : 'bottom-28 md:bottom-32'} z-[60] px-4 py-2 bg-blood/90 text-white border border-blood/80 font-typewriter text-[11px] md:text-xs uppercase tracking-[0.18em] shadow-lg hover:bg-blood transition-colors`}
                aria-label="Scroll to latest content"
            >
                Scroll to Bottom
            </button>
        )}


        {gameState.isMercyEnding === 'timer' && isMercyOverlayOpen && (
            <div className="fixed inset-0 z-50 bg-black/90 backdrop-blur-sm overflow-y-auto">
                <div className="relative min-h-full flex flex-col items-center justify-start py-12 px-4">
                    <button
                        onClick={handleCloseMercyOverlay}
                        className="fixed top-4 right-4 z-[60] w-12 h-12 bg-blood text-white text-2xl font-bold rounded-full flex items-center justify-center hover:bg-blood/80 transition-colors shadow-lg"
                        aria-label="Close â€” return to story"
                    >
                        Ã—
                    </button>
                    <EndingSequence
                        config={gameState.config}
                        playerName={gameState.identity.name}
                        caseId={gameState.gameId}
                        onReset={handleReset}
                        isMercyEnding="timer"
                        isNoteOpen={isNoteOpen}
                        onNoteChange={setIsNoteOpen}
                        returnActionLabel="RETURN TO GAME"
                        onReturnAction={handleCloseMercyOverlay}
                    />
                </div>
            </div>
        )}

        {ENABLE_HOW_TO_USE_TUTORIAL && isHowToUseOpen && (
            <div className="fixed inset-0 z-50 bg-black/85 backdrop-blur-sm overflow-y-auto">
                <div className="min-h-full flex items-center justify-center px-4 py-10">
                    <div className="relative w-full max-w-2xl border-2 border-ink-faint bg-paper-dark/95 shadow-2xl">
                        <button
                            onClick={() => setIsHowToUseOpen(false)}
                            className="absolute top-3 right-3 h-9 w-9 border border-ink-faint text-ink-light hover:text-white hover:border-blood hover:bg-blood/20 transition-colors"
                            aria-label="Close how to use"
                        >
                            X
                        </button>

                        <div className="px-6 md:px-8 py-6 md:py-8 space-y-6 font-typewriter text-ink-light">
                            <div>
                                <div className="text-blood text-xs tracking-[0.22em] uppercase mb-2">How To Use</div>
                                <h3 className="font-display text-xl md:text-2xl text-ink tracking-wide">Play Like You Mean It</h3>
                            </div>

                            <p className="text-sm md:text-base leading-relaxed">
                                Your choices shape the scene. Stats like <span className="text-ink font-bold">NERVE</span> and <span className="text-ink font-bold">WIT</span> can open or block paths, and stronger choices usually create richer outcomes.
                            </p>

                            <div className="space-y-2 text-sm md:text-base leading-relaxed">
                                <p>
                                    Improve stats by roleplaying with intent: specific, bold, and creative actions are more likely to earn gains.
                                </p>
                                <p className="italic text-ink">
                                    Example: "In a tactical pinch, I mimic three voices arguing so the intruder thinks I am not alone."
                                </p>
                            </div>

                            <div className="space-y-2 text-sm md:text-base leading-relaxed">
                                <p className="text-ink font-bold uppercase tracking-[0.12em]">Prompt Upgrades</p>
                                <p>Instead of "Get out and use the towel," try "Get out, use the towel, then get back in the tub."</p>
                                <p>Instead of "Go lie in the bed," try "Go lie on the bed and cuddle the pillow like a pregnant woman."</p>
                            </div>

                            <div className="border-t border-ink-faint pt-4 text-sm md:text-base leading-relaxed">
                                <p>
                                    <span className="text-blood font-bold">Hint!</span> is a safety net. Use it rarely, or the story gets shorter and shallower.
                                </p>
                            </div>
                        </div>
                    </div>
                </div>
            </div>
        )}

        {!gameState.isGameOver && gameState.isMercyEnding !== 'turns' && (
            <InputBar
                onSubmit={handleThoughtSubmit}
                isLoading={isLoading}
                disabled={!!isPuzzleActive}
                placeholder={isPuzzleActive ? "SOLVE THE PUZZLE..." : "Form a thought..."}
                suggestions={gameState.story.chapterId === 'chapter-intro' ? [] : suggestedActions}
                isSpectator={isSpectator}
            />
        )}
      </div>
    </div>
  );
};

export default App;
