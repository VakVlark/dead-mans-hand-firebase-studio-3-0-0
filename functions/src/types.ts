// Shared types used by both frontend and Cloud Functions backend.
// This is the server-side copy. Keep in sync with the frontend types.ts.

export enum MessageType {
  NARRATIVE = 'NARRATIVE',
  SYSTEM = 'SYSTEM',
  THOUGHT = 'THOUGHT',
  ERROR = 'ERROR',
  ACTION = 'ACTION',
  TUTORIAL = 'TUTORIAL',
  OBSERVATION = 'OBSERVATION'
}

export interface LogEntry {
  id: string;
  type: MessageType;
  content: string;
  metadata?: {
    traitGained?: string;
    statChange?: string;
    alertLevel?: 'info' | 'warning' | 'critical' | 'checkpoint';
    label?: string;
    puzzleData?: {
      type: PuzzleType;
      solution: string;
      context: string;
    };
  };
}

export interface PlayerStats {
  might: number;
  guile: number;
  nerve: number;
  wit: number;
}

export interface PlayerIdentity {
  name: string | null;
}

export type PuzzleType = 'CIPHER' | 'KEYPAD' | 'DIAL';

export interface ScenePacingRules {
  minTurns?: number;
  noRush?: boolean;
}

export interface SceneRevealMilestone {
  id: string;
  rule: string;
}

export interface SceneOptionalBeat {
  id: string;
  tags: string[];
  beat: string;
}

export interface Checkpoint {
  id: string;
  title: string;
  distance: 'immediate' | 'short' | 'far';
  sceneSetting: string;
  objective: string;
  advanceCondition: string;
  pacingRules?: ScenePacingRules;
  requiredCanon?: string[];
  revealMilestones?: SceneRevealMilestone[];
  optionalBeats?: SceneOptionalBeat[];
  statReq?: {
    stat: string;
    level: number;
    failureMsg: string;
  };
  puzzleConfig?: {
    type: PuzzleType;
    solution: string;
    context: string;
  };
}

export interface Chapter {
  id: string;
  title: string;
  setting: string;
  checkpoints: Checkpoint[];
}

export interface StoryProgress {
  chapterId: string;
  checkpointIndex: number;
  isChapterComplete: boolean;
}

export interface ActivePuzzle {
  isActive: boolean;
  type: PuzzleType;
  solution: string;
  context: string;
  difficulty: 'easy' | 'hard';
}

export type GameMode = 'DEMO' | 'FULL';

export interface GameLimits {
  maxTurns?: number;
  maxTokens?: number;
}

export interface GameConfig {
  mode: GameMode;
  limits?: GameLimits;
  recipientName?: string;
  senderName?: string;
  customStartWound?: string;
  customFinalNote?: string;
  benefactorPortrait?: string;
  ownerEmail?: string;
}

export interface GameState {
  gameId?: string;
  config?: GameConfig;
  stats: PlayerStats;
  identity: PlayerIdentity;
  traits: string[];
  inventory: string[];
  currentInjury: string | null;
  storySummary: string;
  sceneId: string;
  sceneSummary: string;
  sceneRawLog: Array<{ user: string; narrative: string }>;
  sceneEvents: string[];
  resources: {
    health: number;
    focus: number;
    [key: string]: number;
  };
  story: StoryProgress;
  turnCount: number;
  location: string;
  isGameOver: boolean;
  activePuzzle?: ActivePuzzle;
  solvedPuzzleIds: string[];
  lastDirectorNote: string;
}

export interface GeminiResponse {
  directorNotes: string;
  narrativeSegment: string;
  suggestedActions?: string[];
  systemUpdates?: {
    newTraits?: string[];
    statUpdates?: Array<{
      stat: keyof PlayerStats;
      value: number;
      reason: string;
    }>;
    resourceChanges?: {
      health?: number;
      focus?: number;
      healthReason?: string;
      focusReason?: string;
    };
    locationUpdate?: string;
    systemMessage?: string;
    identityUpdate?: Partial<PlayerIdentity>;
    advanceStory?: boolean;
    inventoryUpdates?: {
      add?: string[];
      remove?: string[];
    };
    currentInjury?: string;
    storySummaryUpdate?: string;
    sceneSummaryUpdate?: string;
    sceneEventsAdd?: string[];
    triggerPuzzle?: {
      type: PuzzleType;
      solution: string;
      context: string;
    };
    randomEvent?: {
      type: string;
      content: string;
      resourceMod?: { health?: number; focus?: number };
    };
    hint?: string;
    blockedByRequirement?: { stat: 'health' | 'focus'; required: number } | null;
  };
  tokenUsage?: {
    inputTokens: number;
    outputTokens: number;
    totalTokens: number;
  };
}

export enum GamePhase {
  MENU = 'MENU',
  BOOT = 'BOOT',
  NAMING = 'NAMING',
  PLAYING = 'PLAYING',
  ENDED = 'ENDED'
}
