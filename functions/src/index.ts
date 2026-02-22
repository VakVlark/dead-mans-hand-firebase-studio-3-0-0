
import { onCall, HttpsError } from "firebase-functions/v2/https";
import { defineSecret } from "firebase-functions/params";
import { initializeApp } from "firebase-admin/app";
import { getFirestore } from "firebase-admin/firestore";
import { timingSafeEqual } from "node:crypto";
import { GoogleGenAI, Type, Schema } from "@google/genai";
import { Checkpoint, CheckpointMemory, GameState, GeminiResponse, LogEntry, GamePhase, MemoryUpdates, TriggerMode } from "./types.js";
import { STORY_CHAPTERS, getCurrentCheckpoint, getDynamicStatCap } from "./data/storyData.js";

// --- INIT ---
initializeApp();
const db = getFirestore();
const GEMINI_API_KEY = defineSecret("GEMINI_API_KEY");
const ADMIN_PANEL_PASSWORD = defineSecret("ADMIN_PANEL_PASSWORD");

// --- CONSTANTS & HELPERS ---

const NEGATIVE_WORDS = [
    "Rhythmic", "Ribs", "A Sharp Reminder", "Dust Bunnies", "Jagged",
    "Riot", "Tough Room", "Taste of Copper", "Vibrates my teeth",
    "Shivers down my spine", "A chill runs down", "I decide to",
    "I proceed to", "I begin to", "Ozone", "Nixon administration", "Eisenhower administration"
];

const FALLBACK_START_WOUNDS = [
    "Bullet graze on left shoulder",
    "Deep knife cut across right forearm",
    "Cracked ribs from blunt impact",
    "Stab wound on left side",
    "Gunshot wound to the thigh",
];
const getRandomFallbackWound = () =>
    FALLBACK_START_WOUNDS[Math.floor(Math.random() * FALLBACK_START_WOUNDS.length)];
const HISTORY_WINDOW_DEFAULT = 12;
const HISTORY_WINDOW_DURABLE = 6;
const CHECKPOINT_ATTEMPT_CAP = 8;
const NPC_FACT_CAP = 8;
const NPC_THREAD_CAP = 8;
const NPC_TRUST_MIN = -100;
const NPC_TRUST_MAX = 100;
const SCENE_RECAP_MAX = 220;
const SUMMARY_STALE_TURNS = 8;

const clamp = (value: number, min: number, max: number) => Math.max(min, Math.min(max, value));

const sanitizeSnippet = (value: string | undefined, fallback: string, maxChars: number) => {
  const clean = (value || fallback).replace(/\s+/g, " ").trim();
  if (!clean) return fallback;
  return clean.length > maxChars ? `${clean.slice(0, maxChars - 1)}…` : clean;
};

const normalizeNpcId = (rawNpcId: string) =>
  rawNpcId
    .trim()
    .toLowerCase()
    .replace(/\s+/g, "_")
    .replace(/[^a-z0-9_]/g, "")
    .slice(0, 40);

const mergeUniqueCapped = (existing: string[], incoming: string[], cap: number) => {
  const merged = [...existing];
  incoming.forEach((item) => {
    const clean = sanitizeSnippet(item, "", 90);
    if (clean && !merged.includes(clean)) merged.push(clean);
  });
  return merged.slice(-cap);
};

const getCheckpointTriggerMode = (checkpoint: Checkpoint): TriggerMode => {
  if (checkpoint.triggerMode) return checkpoint.triggerMode;
  return checkpoint.conditions && checkpoint.conditions.length > 0 ? "multi" : "single";
};

const getCheckpointConditions = (checkpoint: Checkpoint) => {
  if (checkpoint.conditions && checkpoint.conditions.length > 0) {
    return checkpoint.conditions.map((condition) => ({
      id: sanitizeSnippet(condition.id, "", 60),
      text: sanitizeSnippet(condition.text, condition.id, 180),
      required: condition.required !== false,
    })).filter((condition) => !!condition.id);
  }

  if (checkpoint.singleSuccessCondition) {
    return [
      {
        id: "single_success",
        text: sanitizeSnippet(checkpoint.singleSuccessCondition, "Resolve the checkpoint objective.", 180),
        required: true,
      },
    ];
  }

  return [
    {
      id: "single_success",
      text: sanitizeSnippet(checkpoint.triggerCondition, "Resolve the checkpoint objective.", 180),
      required: true,
    },
  ];
};

const createDefaultCheckpointMemory = (
  checkpoint: Checkpoint,
  existingMemory?: CheckpointMemory,
  turnCount: number = 0
): CheckpointMemory => {
  const triggerMode = getCheckpointTriggerMode(checkpoint);
  const conditionStatus = { ...(existingMemory?.conditionStatus || {}) };
  getCheckpointConditions(checkpoint).forEach((condition) => {
    if (typeof conditionStatus[condition.id] !== "boolean") {
      conditionStatus[condition.id] = false;
    }
  });

  return {
    checkpointId: checkpoint.id,
    triggerMode,
    conditionStatus,
    attemptLog: [...(existingMemory?.attemptLog || [])].slice(-CHECKPOINT_ATTEMPT_CAP),
    npcMemory: { ...(existingMemory?.npcMemory || {}) },
    sceneRecap: sanitizeSnippet(existingMemory?.sceneRecap, "", SCENE_RECAP_MAX),
    lastUpdatedTurn: existingMemory?.lastUpdatedTurn ?? turnCount,
  };
};

const sanitizeMemoryUpdates = (memoryUpdates: MemoryUpdates | undefined): MemoryUpdates | undefined => {
  if (!memoryUpdates) return undefined;

  const sanitized: MemoryUpdates = {};

  if (memoryUpdates.checkpointId) {
    sanitized.checkpointId = sanitizeSnippet(memoryUpdates.checkpointId, "", 64);
  }

  if (memoryUpdates.triggerMode === "multi" || memoryUpdates.triggerMode === "single") {
    sanitized.triggerMode = memoryUpdates.triggerMode;
  }

  if (memoryUpdates.conditionUpdates?.length) {
    sanitized.conditionUpdates = memoryUpdates.conditionUpdates
      .map((condition) => ({
        id: sanitizeSnippet(condition.id, "", 60),
        met: !!condition.met,
        reason: condition.reason ? sanitizeSnippet(condition.reason, "", 120) : undefined,
      }))
      .filter((condition) => !!condition.id);
  }

  if (memoryUpdates.attemptLogAdd?.length) {
    sanitized.attemptLogAdd = memoryUpdates.attemptLogAdd
      .slice(-CHECKPOINT_ATTEMPT_CAP)
      .map((attempt) => ({
        approach: sanitizeSnippet(attempt.approach, "Unknown approach", 60),
        outcome: attempt.outcome === "success" || attempt.outcome === "partial" ? attempt.outcome : "failed",
        note: sanitizeSnippet(attempt.note, "No extra context.", 120),
      }));
  }

  if (memoryUpdates.npcMemoryUpdates) {
    const npcUpdates = Object.entries(memoryUpdates.npcMemoryUpdates).reduce<Record<string, any>>((acc, [rawNpcId, delta]) => {
      const npcId = normalizeNpcId(rawNpcId);
      if (!npcId) return acc;

      const knownFactsAdd = (delta.knownFactsAdd || []).map((fact) => sanitizeSnippet(fact, "", 90)).filter(Boolean);
      const unresolvedThreadsAdd = (delta.unresolvedThreadsAdd || []).map((thread) => sanitizeSnippet(thread, "", 90)).filter(Boolean);
      const clearUnresolvedThreads = (delta.clearUnresolvedThreads || []).map((thread) => sanitizeSnippet(thread, "", 90)).filter(Boolean);

      acc[npcId] = {
        stance: delta.stance ? sanitizeSnippet(delta.stance, "unknown", 48) : undefined,
        trustDelta: typeof delta.trustDelta === "number" ? Math.round(delta.trustDelta) : undefined,
        knownFactsAdd: knownFactsAdd.slice(-NPC_FACT_CAP),
        unresolvedThreadsAdd: unresolvedThreadsAdd.slice(-NPC_THREAD_CAP),
        clearUnresolvedThreads: clearUnresolvedThreads.slice(-NPC_THREAD_CAP),
        lastBeat: delta.lastBeat ? sanitizeSnippet(delta.lastBeat, "", 110) : undefined,
      };
      return acc;
    }, {});

    if (Object.keys(npcUpdates).length > 0) {
      sanitized.npcMemoryUpdates = npcUpdates;
    }
  }

  if (memoryUpdates.sceneRecapUpdate) {
    sanitized.sceneRecapUpdate = sanitizeSnippet(memoryUpdates.sceneRecapUpdate, "", SCENE_RECAP_MAX);
  }

  if (
    sanitized.checkpointId ||
    sanitized.triggerMode ||
    sanitized.conditionUpdates?.length ||
    sanitized.attemptLogAdd?.length ||
    (sanitized.npcMemoryUpdates && Object.keys(sanitized.npcMemoryUpdates).length > 0) ||
    sanitized.sceneRecapUpdate
  ) {
    return sanitized;
  }

  return undefined;
};

const mergeCheckpointMemory = (
  baseMemory: CheckpointMemory,
  updates: MemoryUpdates | undefined,
  turnCount: number
): CheckpointMemory => {
  const merged: CheckpointMemory = {
    ...baseMemory,
    triggerMode: updates?.triggerMode || baseMemory.triggerMode,
    conditionStatus: { ...baseMemory.conditionStatus },
    attemptLog: [...baseMemory.attemptLog],
    npcMemory: { ...baseMemory.npcMemory },
    sceneRecap: baseMemory.sceneRecap,
    lastUpdatedTurn: turnCount,
  };

  if (!updates) return merged;

  updates.conditionUpdates?.forEach((condition) => {
    merged.conditionStatus[condition.id] = !!condition.met;
  });

  updates.attemptLogAdd?.forEach((attempt) => {
    merged.attemptLog.push(attempt);
  });
  merged.attemptLog = merged.attemptLog.slice(-CHECKPOINT_ATTEMPT_CAP);

  if (updates.npcMemoryUpdates) {
    Object.entries(updates.npcMemoryUpdates).forEach(([npcId, delta]) => {
      const existingNpc = merged.npcMemory[npcId] || {
        stance: "unknown",
        trust: 0,
        knownFacts: [],
        unresolvedThreads: [],
        lastBeat: "",
      };

      let unresolvedThreads = [...existingNpc.unresolvedThreads];
      if (delta.clearUnresolvedThreads?.length) {
        unresolvedThreads = unresolvedThreads.filter((thread) => !delta.clearUnresolvedThreads!.includes(thread));
      }

      merged.npcMemory[npcId] = {
        stance: sanitizeSnippet(delta.stance, existingNpc.stance || "unknown", 48),
        trust: clamp(existingNpc.trust + (delta.trustDelta || 0), NPC_TRUST_MIN, NPC_TRUST_MAX),
        knownFacts: mergeUniqueCapped(existingNpc.knownFacts, delta.knownFactsAdd || [], NPC_FACT_CAP),
        unresolvedThreads: mergeUniqueCapped(unresolvedThreads, delta.unresolvedThreadsAdd || [], NPC_THREAD_CAP),
        lastBeat: sanitizeSnippet(delta.lastBeat, existingNpc.lastBeat || "", 110),
      };
    });
  }

  if (updates.sceneRecapUpdate) {
    merged.sceneRecap = updates.sceneRecapUpdate;
  }

  return merged;
};

const compactMemoryForPrompt = (memory: CheckpointMemory) => {
  const compactNpcMemory = Object.entries(memory.npcMemory).slice(-4).reduce<Record<string, any>>((acc, [npcId, npc]) => {
    acc[npcId] = {
      stance: npc.stance,
      trust: npc.trust,
      knownFacts: npc.knownFacts.slice(-4),
      unresolvedThreads: npc.unresolvedThreads.slice(-4),
      lastBeat: npc.lastBeat,
    };
    return acc;
  }, {});

  return {
    checkpointId: memory.checkpointId,
    triggerMode: memory.triggerMode,
    conditionStatus: memory.conditionStatus,
    attemptLog: memory.attemptLog.slice(-4),
    npcMemory: compactNpcMemory,
    sceneRecap: memory.sceneRecap,
    lastUpdatedTurn: memory.lastUpdatedTurn,
  };
};

const detectNpcFirstInteractionContradiction = (narrative: string, memory: CheckpointMemory): boolean => {
  const hasKnownNpcContext = Object.values(memory.npcMemory).some((npc) => {
    return (npc.knownFacts && npc.knownFacts.length > 0) || !!npc.lastBeat;
  });

  if (!hasKnownNpcContext) return false;
  return /\b(first time|never met|don't know (him|her|them|you)|who are you again)\b/i.test(narrative);
};

const evaluateAdvanceGuardrail = (
  checkpoint: Checkpoint,
  projectedMemory: CheckpointMemory,
  requestedAdvance: boolean,
  narrativeSegment: string
): { allowed: boolean; reason: string; unmet: string[] } => {
  if (!requestedAdvance) {
    return { allowed: false, reason: "advance_not_requested", unmet: [] };
  }

  const mode = getCheckpointTriggerMode(checkpoint);
  const conditions = getCheckpointConditions(checkpoint);
  const unmet = conditions
    .filter((condition) => condition.required)
    .filter((condition) => !projectedMemory.conditionStatus[condition.id])
    .map((condition) => condition.id);

  if (mode === "multi" && unmet.length > 0) {
    return { allowed: false, reason: `missing_required_conditions:${unmet.join(",")}`, unmet };
  }

  if (mode === "single") {
    const primarySingleCondition = conditions.find((condition) => condition.id === "single_success")
      || conditions.find((condition) => condition.required);
    if (!primarySingleCondition || !projectedMemory.conditionStatus[primarySingleCondition.id]) {
      return {
        allowed: false,
        reason: `single_success_not_marked:${primarySingleCondition?.id || "single_success"}`,
        unmet: [primarySingleCondition?.id || "single_success"],
      };
    }
  }

  if (detectNpcFirstInteractionContradiction(narrativeSegment, projectedMemory)) {
    return { allowed: false, reason: "npc_memory_contradiction", unmet: [] };
  }

  return { allowed: true, reason: "allowed", unmet: [] };
};

const buildFallbackSummary = (existingSummary: string, checkpoint: Checkpoint, recap: string) => {
  const base = sanitizeSnippet(existingSummary, "The night is moving and the case is still alive.", 350);
  const next = sanitizeSnippet(recap, "Progress was made in the current scene.", 140);
  const combined = `${base} Latest (${checkpoint.title}): ${next}`;
  return combined.length > 500 ? `${combined.slice(0, 499)}…` : combined;
};

const responseSchema: Schema = {
  type: Type.OBJECT,
  properties: {
    directorNotes: {
      type: Type.STRING,
      description: "INTERNAL ANALYSIS: 1) CHECK FOR SPOILERS. 2) Is the scene getting stale? If so, add a 'systemMessage' to describe environmental decay or a looming threat. 3) IF 'Trigger Condition' met -> ADVANCE. 4) IF 'Stat Req' failed -> NARRATE STRUGGLE. 5) IDENTIFY if user is trying to restore stats (e.g. 'breathe', 'focus').",
    },
    narrativeSegment: {
      type: Type.STRING,
      description: "First-person hardboiled noir. VARY THE STRUCTURE. Sometimes short and punchy, sometimes long and observational. For longer segments, break the text into paragraphs using the '\\n' character for readability. Do NOT simply echo the user's input. If it's an action, perform it. If it's a thought, think it. If it's a mistake, suffer for it. The tone must shift based on the 'Current Physical State' provided in the prompt."
    },
    suggestedActions: {
        type: Type.ARRAY,
        items: { type: Type.STRING },
        description: "Generate 2 UNIQUE and CREATIVE user inputs. CRITICAL: THESE MUST BE USELESS/FLAVOR ONLY. DO NOT HELP THE PLAYER. They must be absurd, funny, or a classic noir trope. AVOID REPEATING suggestions from the last few turns."
      },
    systemUpdates: {
      type: Type.OBJECT,
      nullable: true,
      properties: {
        newTraits: { type: Type.ARRAY, items: { type: Type.STRING } },
        statUpdates: {
            type: Type.ARRAY,
            description: "List of stats to update. REQUIRED if a stat changes.",
            items: {
                type: Type.OBJECT,
                properties: {
                    stat: { type: Type.STRING, enum: ["might", "guile", "nerve", "wit"] },
                    value: { type: Type.INTEGER, description: "The NEW TOTAL value." },
                    reason: { type: Type.STRING, description: "The narrative reason for this change." }
                },
                required: ["stat", "value", "reason"]
            }
        },
        resourceChanges: {
          type: Type.OBJECT,
          description: "Modify Player Health/Focus. IMPORTANT: Return the DELTA (+/-). (e.g. -5, +10).",
          properties: {
            health: { type: Type.INTEGER, description: "DELTA to apply. e.g. -5 (damage), +10 (healing), 0 (no change). DO NOT send total." },
            healthReason: { type: Type.STRING, description: "Very brief reason for health change (e.g. 'Slipped', 'Cut hand')." },
            focus: { type: Type.INTEGER, description: "DELTA to apply. e.g. -5 (stress), +10 (focus), 0 (no change). DO NOT send total." },
            focusReason: { type: Type.STRING, description: "Very brief reason for focus change (e.g. 'Panic', 'Calmed down')." },
          },
        },
        locationUpdate: {
            type: Type.STRING,
            description: "MANDATORY ON EVERY TURN. The protagonist's exact micro-location right now. Keep it specific and flavorful in the format 'Specific Spot, Venue/Area' (example: 'Creaking Bar Stool, Blue Note Jazz'). Do not return broad macro locations."
        },
        systemMessage: {
            type: Type.STRING,
            description: "MANDATORY ON EVERY TURN. A short, 3rd-person, present-tense observation about the environment or character's state. ATMOSPHERE ONLY. DO NOT leave this blank. DO NOT give hints."
        },
        advanceStory: {
            type: Type.BOOLEAN,
            description: "Set to TRUE ONLY if: 1) Trigger Condition is met, 2) User typed '...', or 3) Narrative logic implies we have physically left the scene context."
        },
        identityUpdate: {
            type: Type.OBJECT,
            properties: {
                name: { type: Type.STRING },
            }
        },
        currentInjury: {
            type: Type.STRING,
            description: "ONLY include this field when the injury STATUS CHANGES this turn. If nothing changed, OMIT this field entirely — do not repeat or guess the injury. When set: describe the new injury briefly, append '(BANDAGED)'/'(STABILIZED)' if treated, or send 'CLEAR' if fully cured by professional equipment."
        },
        inventoryUpdates: {
            type: Type.OBJECT,
            properties: {
                add: { type: Type.ARRAY, items: { type: Type.STRING } },
                remove: { type: Type.ARRAY, items: { type: Type.STRING } },
            }
        },
        storySummaryUpdate: {
            type: Type.STRING,
            description: "If a major event occurred (boss met, key found, location changed), return an updated summary of the WHOLE story so far. Keep it under 4 sentences."
        },
        triggerPuzzle: {
            type: Type.OBJECT,
            description: "Use this ONLY if the current checkpoint has a puzzleConfig AND the user has found the item/context described.",
            properties: {
                type: { type: Type.STRING, enum: ["CIPHER", "KEYPAD", "DIAL"] },
                solution: { type: Type.STRING, description: "The answer." },
                context: { type: Type.STRING, description: "Flavor text." }
            },
            required: ["type", "solution", "context"]
        },
        randomEvent: {
            type: Type.OBJECT,
            description: "Occasional random events to spice up the narrative.",
            properties: {
                type: { type: Type.STRING, enum: ["WITNESS SOMETHING", "SYMPTOM", "LUCK"] },
                content: { type: Type.STRING, description: "The text description of the event." },
                resourceMod: {
                    type: Type.OBJECT,
                    properties: { health: { type: Type.INTEGER }, focus: { type: Type.INTEGER } }
                }
            },
            required: ["type", "content"]
        },
        memoryUpdates: {
            type: Type.OBJECT,
            description: "Durable scene memory deltas for the current checkpoint. Use concise updates only.",
            properties: {
                checkpointId: { type: Type.STRING },
                triggerMode: { type: Type.STRING, enum: ["multi", "single"] },
                conditionUpdates: {
                    type: Type.ARRAY,
                    items: {
                        type: Type.OBJECT,
                        properties: {
                            id: { type: Type.STRING },
                            met: { type: Type.BOOLEAN },
                            reason: { type: Type.STRING },
                        },
                        required: ["id", "met"]
                    }
                },
                attemptLogAdd: {
                    type: Type.ARRAY,
                    items: {
                        type: Type.OBJECT,
                        properties: {
                            approach: { type: Type.STRING },
                            outcome: { type: Type.STRING, enum: ["failed", "partial", "success"] },
                            note: { type: Type.STRING },
                        },
                        required: ["approach", "outcome", "note"]
                    }
                },
                npcMemoryUpdates: {
                    type: Type.OBJECT,
                    description: "Map of npcId -> memory delta",
                },
                sceneRecapUpdate: { type: Type.STRING },
            }
        },
        suggestedAdvanceReason: {
            type: Type.STRING,
            description: "If recommending checkpoint advance, explain why in one short sentence."
        },
        hint: {
            type: Type.STRING,
            description: "CRITICAL: Leave this NULL/UNDEFINED unless the user EXPLICITLY typed 'hint!'. DO NOT use this for unsolicited advice or stat warnings."
        }
      },
    },
  },
  required: ["directorNotes", "narrativeSegment"],
};

const delay = (ms: number) => new Promise(resolve => setTimeout(resolve, ms));

const getNarrativePosture = (state: GameState): string => {
  const { health } = state.resources;
  const name = state.identity.name || "pal";

  if (health <= 30) {
    return `POSTURE: DYING COMEDIAN. Brutally funny defeatism. Treat the inputs as you own thoughts, as if you came up with them. Question the logic of commands, coach yourself through impossible tasks with dark humor. Treat your body like malfunctioning equipment. Self-deprecating but sharp. The jokes get meaner as the situation gets worse. High variance in how you acknowledge inputs—sometimes resigned, sometimes bitterly sarcastic, sometimes desperately motivational.`;
  }
  if (health <= 60) {
    return `POSTURE: BRUISED REALIST. Wryly competent despite the damage. Treat the inputs as you own thoughts, as if you came up with them. Dry input acceptance and occasional pointed commentary. You're hurting but functional—frame actions as collaborative problem-solving with someone who keeps suggesting questionable solutions. Self-aware, sardonic, but committed to seeing it through. Dark humor tempered with practical focus.`;
  }
  return `POSTURE: CONFIDENT OPERATOR. Sharp, darkly funny, in control. Treat the player's inputs as your own tactical thoughts as if you came up with them. Self-assured declarations mixed with clinical observations. You're ${name}, and ${name} is good at this—even when "this" is completely unhinged. Brutal humor from a position of competence. Varied acknowledgment styles—sometimes you just execute smoothly, sometimes you explain your brilliance, sometimes you question the approach before doing it anyway.`;
};

export const queryDirectorAsync = async (
    query: string,
    gameState: GameState,
    modelId: string,
    lastError?: string | null
): Promise<string> => {
    const apiKey = GEMINI_API_KEY.value();
    if (!apiKey) throw new Error("API Key missing");

    const ai = new GoogleGenAI({ apiKey });

    const prompt = `
    ROLE: AI Game Director Debugger.
    CONTEXT: The user is asking about the internal state of the game engine or narrative logic.

    CURRENT GAME STATE:
    ${JSON.stringify(gameState, null, 2)}

    RECENT API ERROR (IF ANY):
    ${lastError ? `*** CRITICAL ERROR LOGGED ***: ${lastError}` : "No recent errors."}

    USER QUERY: "${query}"

    INSTRUCTIONS:
    - Analyze the state and the query.
    - If there is an error logged, explain what it means in simple terms.
    - Explain why the state is what it is.
    - If there is a bug or inconsistency in the state (e.g. location mismatch with chapter), point it out.
    - Be concise and technical.
    `;

    const result = await ai.models.generateContent({
        model: modelId,
        contents: prompt,
        config: { temperature: 0.2 }
    });

    return result.text || "No response.";
};

export const generateNextTurn = async (
  userThought: string,
  currentState: GameState,
  history: LogEntry[],
  phase: GamePhase,
  modelId: string = "gemini-3-flash-preview"
): Promise<GeminiResponse> => {
  const apiKey = GEMINI_API_KEY.value();
  if (!apiKey) throw new Error("API Key missing");

  const ai = new GoogleGenAI({ apiKey });

  const currentChapter = STORY_CHAPTERS.find(c => c.id === currentState.story.chapterId);
  const currentCheckpoint = getCurrentCheckpoint(currentState.story.chapterId, currentState.story.checkpointIndex);
  const statCap = getDynamicStatCap(currentState.story.chapterId);
  const useDurableMemory = !!currentCheckpoint && currentState.story.chapterId !== "chapter-intro";
  const historyWindow = useDurableMemory ? HISTORY_WINDOW_DURABLE : HISTORY_WINDOW_DEFAULT;
  const checkpointMemory = useDurableMemory && currentCheckpoint
    ? createDefaultCheckpointMemory(
        currentCheckpoint,
        currentState.checkpointMemory?.[currentCheckpoint.id],
        currentState.turnCount
      )
    : null;
  const compactCheckpointMemory = checkpointMemory ? compactMemoryForPrompt(checkpointMemory) : null;
  const checkpointConditions = currentCheckpoint ? getCheckpointConditions(currentCheckpoint) : [];
  const summaryBase = currentState.globalStorySummary || currentState.storySummary;
  const summaryStale = useDurableMemory && ((currentState.turnCount - (currentState.lastGlobalSummaryTurn || 0)) >= SUMMARY_STALE_TURNS);

  const name = currentState.identity.name;
  const identityInstruction = name
    ? `Your name is "${name}".`
    : `You do not know your name yet.`;

  const recentHistory = history
    .slice(-historyWindow)
    .map((entry) => `[${entry.type}]: ${entry.content}`)
    .join("\n");

  let contextInstructions = "";
  let puzzleInstruction = "";
  let statGateInstruction = "";
  let injuryInstruction = "";
  let randomEventInstruction = "";
  let complicationInstruction = "";
  let travelInstruction = "";
  let tutorialOverride = "";
  let hintInstruction = "";
  let durableMemoryInstruction = "";

  // --- HINT REQUEST LOGIC ---
  if (userThought.trim().toLowerCase() === "hint!") {
      hintInstruction = `
      *** SYSTEM INTERRUPT: HINT REQUEST ***
      The user is asking for guidance.
      1. IGNORE narrative progression. Do not advance the story.
      2. GENERATE 'systemUpdates.hint': A Vague, HIGH-LEVEL objective summary.
         - BAD: "Look under the rug." (Too specific)
         - GOOD: "There is something hidden in this room."
         - GOOD: "I need to secure an exit."
         - GOOD: "Someone here holds the answers I need."
         - GOOD: "My condition is preventing me from thinking clearly; I need to stabilize."
      3. CRITICAL: Set 'narrativeSegment' to exactly "SILENCE."
         - Do NOT write internal monologue.
         - Do NOT write flavor text.
         - Just return "SILENCE.".
      `;
  }

  // --- INJURY SYSTEM V2.1 ---
  if (currentState.currentInjury) {
      const isIntroScene = currentState.story.chapterId === 'chapter-intro' && currentState.story.checkpointIndex === 0;

      if (isIntroScene) {
          injuryInstruction = `
          *** HIDDEN INJURY DETECTED ***
          Logic: The game state tracks a specific injury ("${currentState.currentInjury}"), but the protagonist hasn't looked at it yet.

          MANDATORY INSTRUCTION:
          1. DO NOT NAME THE INJURY. Do not say "Missing Finger", "Bullet Hole", etc.
          2. Describe it only as "A sharp pain", "Something wrong", "Agony screaming from my hand/leg/body".
          3. If the user input is "Look at injury" or "Inspect pain", THEN you MUST reveal the specific injury in the narrative, set 'advanceStory: true', AND you MUST append ' (EXAMINED)' to the 'currentInjury' string in 'systemUpdates'.
          4. Otherwise, keep it vague and do not modify 'currentInjury'.
          `;
      } else {
          injuryInstruction = `
          *** CURRENT INJURY: "${currentState.currentInjury}" ***

          RULES FOR HANDLING INJURY:
          1. **PERSISTENCE**: You MUST include 'systemUpdates.currentInjury' in your response.
             - Copy the existing value "${currentState.currentInjury}" UNLESS the user treats it this turn.

          2. **TREATMENT (STABILIZATION)**:
             - If the user uses an item (e.g. Towel, Bandage, Glue) to treat the wound:
             - CHANGE the string to append "(BANDAGED)" or "(STABILIZED)".
             - Example: "DEEP CUT (BANDAGED)".
             - DO NOT SEND 'CLEAR'. Basic first aid does NOT cure injuries, it only stops the bleeding.

          3. **PASSIVE BLEEDING DAMAGE**:
             - CHECK: Does "${currentState.currentInjury}" contain the word "BANDAGED" or "STABILIZED"?
             - IF NO (It is raw/untreated): YOU MUST APPLY DAMAGE.
               * Set 'resourceChanges.health' to -2 or -3.
               * Set 'resourceChanges.healthReason' to "Bleeding out".
             - IF YES (It is treated): Do NOT apply passive damage.

          4. **CURING**:
             - ONLY send 'currentInjury: "CLEAR"' if the user receives PROFESSIONAL medical help (Hospital, Medkit, Magic). A towel/shirt is NOT a cure.
          `;
      }
  } else if (currentState.config?.customStartWound && currentState.story.chapterId === 'chapter-intro') {
      injuryInstruction = `
      *** HIDDEN CUSTOM INJURY ***
      The protagonist has a specific starting injury: "${currentState.config.customStartWound}".
      They have NOT examined it yet — it is hidden pain they haven't looked at.

      MANDATORY RULES:
      1. DO NOT name or reveal the injury in narration until the player explicitly examines it.
         Reference it only vaguely (e.g. "a sharp pain", "something wrong with my hand", "agony from somewhere").
      2. When the player explicitly examines or inspects the injury this turn, you MUST:
         - Reveal it fully in the narrative.
         - Set systemUpdates.currentInjury to exactly: "${currentState.config.customStartWound}"
         - Set systemUpdates.advanceStory to true.
      3. On ALL other turns, do NOT set systemUpdates.currentInjury.
      `;
  } else {
      injuryInstruction = `
      - If the narrative describes a NEW significant physical injury occurring in THIS TURN, you must set 'currentInjury' to a short description (e.g. "Gash on arm").
      `;
  }

  const isTutorial = currentState.story.chapterId === 'chapter-intro';

  if (isTutorial) {
      tutorialOverride = `
      *** TUTORIAL MODE (CHAPTER INTRO) ***
      1. **DISABLE ANTI-HANDHOLDING**: You MUST explicitly describe the solution objects in the room immediately (e.g. Towel, Bed).
      2. **INVULNERABILITY**: Do NOT reduce Health or Focus in this chapter.
      3. **ACCELERATED LEARNING**: The protagonist is waking up.
         - **REWARD ONLY CREATIVITY**: Do NOT reward basic obedience (e.g. "Look at leg", "Get towel").
         - **CRITERIA**: Award +1 Stat ONLY if the user attempts something NOT explicitly told to them, or adds specific flavor/detail to an action.
         - *Example*: "Use towel on leg" -> No Reward (Basic).
         - *Example*: "Tighten the towel until the bleeding stops and elevate the leg" -> +1 WIT (Medical knowledge).
         - ACKNOWLEDGE the attempt in the narrative (e.g. "Good idea...").
      4. **SUGGESTIONS DISABLED**: Do NOT generate 'suggestedActions' in the intro.
      `;

      randomEventInstruction = `
      3. **ENTROPY (DISABLED)**: Do NOT trigger 'randomEvent' during this tutorial phase.
      `;
  } else {
      const shouldTriggerEvent = Math.random() < 0.10;
      const shouldTriggerComplication = Math.random() < 0.20;

      if (shouldTriggerEvent) {
          randomEventInstruction = `
          3. **ENTROPY (ACTIVE)**: FATE INTERVENES.
             - You MUST trigger a 'randomEvent' in systemUpdates in this response.
             - Choose a type based on narrative context:
               * 'WITNESS SOMETHING' (Restore Focus, triggers memory)
               * 'SYMPTOM' (Lose Health, sudden pain/weakness)
               * 'LUCK' (Serendipity. The protagonist notices a specific detail or object that DIRECTLY HINTS at the solution to the current 'Win Condition' or 'Trigger Condition' or 'Complication'.
                   - CRITICAL: Do NOT generate random flavor items (like old receipts/wrappers) that lead nowhere.
                   - The item must be a key, a tool, or a visual clue for the IMMEDIATE obstacle.
                   - If no such item logically fits, choose 'WITNESS SOMETHING' instead.)
               - Whatever the random event is, ensure it fits the current scene.
          `;
      } else {
          randomEventInstruction = `
          3. **ENTROPY (PASSIVE)**: Do NOT trigger 'randomEvent' in this turn.
          `;
      }

      if (shouldTriggerComplication) {
         complicationInstruction = `
         *** DIRECTOR INTERVENTION: COMPLICATE THE SCENE (20% CHANCE HIT) ***
         - The user should NOT succeed easily this turn.
         - Introduce an immediate SOCIAL or PHYSICAL obstacle relative to the context (e.g. A locked gate, a suspicious guard, a jam in the mechanism, a passerby acting strange, a sudden noise).
         - The goal is to delay gratification and add texture to the noir atmosphere.
         - NARRATE the obstacle clearly.
         `;
      }
  }

  if (phase === GamePhase.PLAYING && currentCheckpoint) {

    travelInstruction = `
    *** SPATIAL AWARENESS: TRAVEL DISTANCE IS '${currentCheckpoint.distance.toUpperCase()}' ***
    - If 'IMMEDIATE': The scene is in the same room. Instant transition is fine.
    - If 'SHORT': Nearby (same building/block). Requires minor effort (stairs, alley walk).
    - If 'FAR': CROSS-TOWN TRAVEL REQUIRED.
        - **ANTI-TELEPORTATION RULE**: If the user attempts to travel to the next location (or attempts to complete a travel-based objective) WITHOUT establishing a mode of transport (Cab, Car, Subway) or explicitly stating they are walking for hours:
            1. **DO NOT set 'advanceStory: true'.**
            2. Narrate the obstacle of distance. (e.g., "It's miles away. Walking would take hours in this rain. I need wheels.")
            3. Do NOT just say "You arrive." Narrate the journey or the complication preventing it.
        - **ADVANCE PERMITTED ONLY IF**:
            1. User calls a cab / steals a car / has keys.
            2. Narrative logic confirms transport is secured.
    `;

    const isPuzzleSolved = currentCheckpoint.puzzleConfig && ((currentState.solvedPuzzleIds && currentState.solvedPuzzleIds.includes(currentCheckpoint.id)) || userThought.includes("PUZZLE SOLVED"));

    if (currentCheckpoint.puzzleConfig) {
        let canTriggerPuzzle = true;
        let blockReason = "";

        if (currentCheckpoint.statReq && !isPuzzleSolved) {
             const currentStat = currentState.resources[currentCheckpoint.statReq.stat] || 0;
             if (currentStat < currentCheckpoint.statReq.level) {
                 canTriggerPuzzle = false;
                 blockReason = `
                 BLOCKING INSTRUCTION: The user does NOT have enough ${currentCheckpoint.statReq.stat} (${currentStat}/${currentCheckpoint.statReq.level}).
                 DO NOT return 'triggerPuzzle'.
                 DO NOT allow the user to solve it.
                 Instead, narrate the failure: "${currentCheckpoint.statReq.failureMsg}".
                 Hint that they need to "Center themselves" or "Focus".
                 `;
             }
        }

        if (isPuzzleSolved) {
            puzzleInstruction = `
            *** PUZZLE JUST SOLVED ***
            The user has successfully decrypted the clue: "${currentCheckpoint.puzzleConfig.solution}".

            IMMEDIATE ACTION REQUIRED:
            1. The protagonist must React to this information. What does it mean? (e.g. "Blue Note Jazz... I remember that place.")
            2. ESCALATE THE THREAT IMMEDIATELY. (e.g. "The door hinges snap", "They are inside").
            3. Do NOT teleport the player. They are still in the room.
            4. If the 'Trigger Condition' requires Action (e.g. Escape), WAIT for the user to perform it in the *next* turn.
            `;
        } else if (!canTriggerPuzzle) {
             puzzleInstruction = `
             *** PUZZLE DETECTED BUT BLOCKED ***
             ${blockReason}
             `;
        } else {
            puzzleInstruction = `
            *** ACTIVE PUZZLE DETECTED (${currentCheckpoint.puzzleConfig.type}) ***

            CRITICAL RULES:
            1. **NO AUTO-SOLVE**: Do NOT reveal the solution ("${currentCheckpoint.puzzleConfig.solution}") in the narrative. Do NOT say the character solves it.
               - Even with MAX STATS, the player must use the UI.
            2. **BLOCK PROGRESSION**: Do NOT set 'advanceStory: true'. The only way to advance is for the user to solve the UI puzzle.
            3. **TRIGGER UI**: Return 'systemUpdates.triggerPuzzle' ONLY if the user explicitly asks to examine/inspect/read the object (e.g. "check the napkin").

            If the user examines the object:
            - Describe the chaotic/encrypted nature of it.
            - Return 'triggerPuzzle'.
            - Do NOT solve it.

            If they have the item but haven't looked at it yet:
            - Mention it exists in the narrative (e.g. "The napkin burns in my pocket") but do NOT provide the UI trigger yet.
            `;
        }
    }
    else if (currentCheckpoint.triggerCondition.includes("Riddle") || currentCheckpoint.triggerCondition.includes("password")) {
        puzzleInstruction = `
        *** NARRATIVE PUZZLE ACTIVE ***
        This scene contains a spoken riddle or password check.
        - REJECT any answer that is not the exact solution mentioned in the Trigger Condition.
        - If they get it right, mark 'advanceStory: true'.
        `;
    } else {
        puzzleInstruction = `*** NO PUZZLES IN THIS SCENE *** DO NOT generate 'triggerPuzzle'.`;
    }

    if (currentCheckpoint.statReq && !isPuzzleSolved) {
        statGateInstruction = `
        *** STAT THRESHOLD DETECTED ***
        REQUIREMENT: ${currentCheckpoint.statReq.stat.toUpperCase()} MUST be >= ${currentCheckpoint.statReq.level}.
        CURRENT PLAYER STAT: ${currentState.resources[currentCheckpoint.statReq.stat]}.

        LOGIC:
        - IF the user attempts the 'Win Condition' BUT their stat is LOWER than the requirement:
          1. DO NOT set 'advanceStory' to true.
          2. DESCRIBE FAILURE: Use this guideline -> "${currentCheckpoint.statReq.failureMsg}".
          3. HINT AT RECOVERY: Narrate that the player needs to "Compose themselves", "Take a breath", or "Focus" to succeed.
          - WRITE THIS IN THE 'narrativeSegment'. DO NOT USE 'systemUpdates.hint'.
        `;
    }

    if (useDurableMemory && checkpointMemory) {
      const triggerMode = getCheckpointTriggerMode(currentCheckpoint);
      const conditionsForPrompt = checkpointConditions.map((condition) => ({
        id: condition.id,
        required: condition.required,
        text: condition.text,
        met: !!checkpointMemory.conditionStatus[condition.id],
      }));

      durableMemoryInstruction = `
      *** DURABLE SCENE MEMORY (ACTIVE) ***
      CHECKPOINT ID: ${currentCheckpoint.id}
      TRIGGER MODE: ${triggerMode.toUpperCase()}
      CONDITIONS (MUST TRACK ACCURATELY): ${JSON.stringify(conditionsForPrompt)}
      CHECKPOINT MEMORY SNAPSHOT: ${JSON.stringify(compactCheckpointMemory)}
      GLOBAL STORY SUMMARY: ${summaryBase}

      MANDATORY MEMORY RULES:
      1. Return 'systemUpdates.memoryUpdates' every turn for this checkpoint with checkpointId "${currentCheckpoint.id}".
      2. Update condition flags only when evidence appears in this turn. Do not fabricate progress.
      3. If an approach is attempted, add a short attempt record in 'attemptLogAdd'.
      4. If an NPC interaction changes stance/trust/facts, update npcMemoryUpdates using a stable npc id.
      5. Maintain continuity: do not narrate first-time introductions for NPCs with existing memory.
      6. If you recommend advancement, set:
         - systemUpdates.advanceStory = true
         - systemUpdates.suggestedAdvanceReason (one concise line)
      7. If trigger mode is 'multi', do NOT recommend advance unless all required conditions are met.
      8. If trigger mode is 'single', do NOT recommend advance until condition id "single_success" is met.
      9. Keep sceneRecapUpdate concise (max 1 sentence).
      10. ${summaryStale ? "SUMMARY IS STALE: You MUST provide storySummaryUpdate this turn." : "Provide storySummaryUpdate whenever the scene state materially changes."}
      `;
    }

    contextInstructions = `
    === WORLD TRUTH ===
    MACRO-LOCATION: ${currentChapter?.setting}
    MICRO-LOCATION: ${currentState.location}

    === SCENE OBJECTIVE ===
    GOAL: "${currentCheckpoint.title}"
    DETAILS: ${currentCheckpoint.description}
    WIN CONDITION: ${currentCheckpoint.triggerCondition}
    HIDDEN TRUTH: ${currentCheckpoint.hiddenTruth}

    ${tutorialOverride}

    ${puzzleInstruction}
    ${statGateInstruction}
    ${travelInstruction}
    ${complicationInstruction}
    ${hintInstruction}
    ${durableMemoryInstruction}

    === ANTI-HANDHOLDING PROTOCOL (APPLIES IF NOT IN TUTORIAL) ===
    ${!isTutorial ? `
    1. **NEVER** propose solutions or suggest the next step DIRECTLY.
       - FORBIDDEN: "Something like 'Maybe I can climb out the window'."
       - FORBIDDEN: "Something like 'The fire escape is my only chance'."
       - FORBIDDEN: "Unless you have wings..." (Too obvious).
       - FORBIDDEN: Sarcastic metaphors that imply valid solutions (e.g. "Unless you have a key" for a lock).
    2. **STRICT OBJECT VISIBILITY RULE**:
       - Do NOT narrate the existence of exits, fire escapes, tools, or keys until the user explicitly Looks At, Searches, or Investigates the specific area.
       - If the user has NOT looked at the window, DO NOT say "The fire escape is outside".
       - If the user has NOT searched the desk, DO NOT say "The drawer is locked".
    3. **THREAT vs SOLUTION**: If the user is stuck/dying:
       - DESCRIBE THE THREAT vividly (The fire burns, the door buckles).
       - DO NOT DESCRIBE THE SOLUTION.
       - Let the user fail/panic in the text.
    4. **OBJECT PERMANENCE**: Do NOT mention the "Win Condition" object by name until the player finds it.
    5. **SUGGESTIONS**: Populate 'suggestedActions' with 2 short, UNIQUE options that change EVERY turn:
       - 1 Noir Trope: Something cinematic but USELESS/IRONIC for the current context.
       - 1 Intrusive Thought: Something reckless/absurd/funny.
       - **CRITICAL**: The suggestions must NOT solve the puzzle or help to advance a scene. If the goal/win condition is "Search the desk", the suggestion CANNOT be "Open the drawer".
       - **CRITICAL**: Do NOT repeat suggestions from the recent log.
    ` : `
    **TUTORIAL ACTIVE**: IGNORE ANTI-HANDHOLDING. Describe the room and the tools (e.g. Towel, Bed) clearly.
    `}

    === RPG MECHANICS (NARRATIVE INFLUENCE & LEVELING) ===
    CHECK THE PLAYER'S STATS BEFORE WRITING. Use them to color the action:
    - **MIGHT (${currentState.stats.might})**: Physical force.
    - **GUILE (${currentState.stats.guile})**: Deception/Stealth.
    - **WIT (${currentState.stats.wit})**: Deduction/Perception.
    - **NERVE (${currentState.stats.nerve})**: Courage/Stress.

    DYNAMIC LEVELING (MEMORY RECOVERY):
    - The protagonist starts weak (Amnesia). They "Remember" skills ONLY by attempting CLEVER, OUT-OF-THE-BOX actions.
    - **STRICT AWARDING PROTOCOL (DIFFICULTY: HARD)**:
      * **NO PARTICIPATION TROPHIES**: Do NOT award stats for advancing the story normally.
      * **CRITICAL RULE**: NEVER award a stat boost for completing the "Win Condition" or "Trigger Condition" of the scene.
        - If the user does exactly what is required to advance (e.g., "Open the dossier", "Bind the wound"), they get NO STATS.
      * **ZERO REWARD** for: "Look around", "Open door", "Talk to him", "Use key", "Punch him", "Get towel", "Solving the puzzle", "Finding the dossier".
      * **ONLY REWARD** "HIGH IQ", "CREATIVE", or "STYLISTIC" actions that add flavor beyond the basic requirement.
    - **EXAMPLES OF AWARDABLE ACTIONS**:
      * MIGHT: Using environmental hazards instead of fists.
      * GUILE: A specific, believable lie based on evidence found earlier.
      * WIT: Deducing a mechanic before it is explained.
      * NERVE: Ignoring a lethal threat to focus on a goal.
    - **SUCCESS IN FAILURE**: You can grant the stat (+1) even if the action FAILS due to low current stats. The *idea* counts.

    **CRITICAL OUTPUT FORMAT FOR STATS**:
    - Update the value in 'systemUpdates.statUpdates' ARRAY.
    - **YOU MUST PROVIDE A REASON FOR EVERY UPDATE.**

    **CORRECT JSON EXAMPLE FOR A STAT CHANGE**:
    {
       "systemUpdates": {
          "statUpdates": [
              { "stat": "nerve", "value": 2, "reason": "Stared down the gunman without blinking" }
          ]
       }
    }

    - CAP LIMITS (CURRENT CHAPTER: ${currentState.story.chapterId}): MAX ${statCap}.
      * DYNAMIC MAX STAT CAP: ${statCap}.
      * You must NOT increase any stat beyond ${statCap} in this chapter.
    - NARRATE the upgrade as a flash of professional competence.

    === RESOURCE MECHANICS (FAIRNESS & SCALING) ===
    1. **EXPLORATION IS SAFE**:
       - Moving, looking, talking, thinking, and *failed* harmless actions (e.g. pulling a locked handle) cost **0 Health / 0 Focus**.

    2. **USE DELTAS ONLY FOR RESOURCES**:
       - When changing Health or Focus, return the **CHANGE** (e.g. -5, +10), NOT the new total.

    3. **SELF-INFLICTED DAMAGE CAP (CRITICAL)**:
       - If the player hurts THEMSELVES (e.g. punching a window, kicking a door, tripping):
         - **MAX HEALTH LOSS**: -2 to -7. (Do NOT exceed -7 for self-inflicted environment damage).
         - **MAX FOCUS LOSS**: -3. (Frustration is minor).
       - **EXAMPLE**: "Break Window" -> Health -3 (Cuts), Focus -2 (Shock). NOT -30.

    4. **DAMAGE TIERS**:
       - **NEGLIGIBLE (0)**: Most actions.
       - **MINOR (-1 to -3)**: Bleeding, Cuts, bruises, frustration.
       - **MODERATE (-5 to -10)**: Punches, deep wounds.
       - **FATAL (-12 to -20+)**: Serious External attacks only.

    5. **DECOUPLING**:
       - Do NOT pair Health loss with Focus loss automatically.
       - Pain often sharpens the mind (Focus +5) or keeps it steady (Focus 0).

    6. **IMMORTALITY PROTOCOL**:
       - The player CANNOT DIE via text.
       - Health must NEVER be set below 5.

    7. **WEAKNESS SOFT BLOCK**:
       - If Health is LOW (< 20) and user attempts a physically demanding or fatal action (e.g. "Jump out window", "Kick door down", "Fight gunman"):
       - **REFUSE THE ACTION WITH A HILARIOUSLY FUNNY CONTRADICTION OF BELIEF TO THE USER'S INPUT**.
       - **NARRATE FAILURE**: The body refuses to obey. "I try to move, but my legs buckle.", "The pain is too great. I collapse.", "Survival instinct screams NO."
       - **DO NOT CHANGE STATS**: Keep Health/Focus exactly as they are. The punishment is the narrative failure and loss of agency.
       - **DO NOT** apply damage for these failed attempts.

    8. **MOOD SETTING SAFETY**:
       - When entering a new chapter, DO NOT apply arbitrary damage just to set the mood.
       - Only apply damage if the player explicitly performs a dangerous action.
       - "Looking around" or "Existing" costs 0.
    `;
  } else if (phase === GamePhase.NAMING) {
    contextInstructions = `
    PHASE: NAMING.
    The user input IS their name. Accept it unconditionally.
    Return the name in 'systemUpdates.identityUpdate.name'.

    CRITICAL NARRATIVE TRANSITION:
    - The player has just remembered their name.
    - IMMEDIATELY describe the physical sensation of waking up in the tub.
    - Mention the "Sharp, stinging pain" from their injury.
    - **DO NOT CHANGE HEALTH OR FOCUS STATS IN THIS TURN.** Keep them at current levels.
    - DO NOT resolve the scene.
    - DO NOT set 'advanceStory' to true.
    `;
  }

  const currentPosture = getNarrativePosture(currentState);
  const promptState = useDurableMemory
    ? {
        ...currentState,
        checkpointMemory: checkpointMemory ? { [checkpointMemory.checkpointId]: compactCheckpointMemory } : {},
        globalStorySummary: summaryBase,
      }
    : currentState;

  const systemPrompt = `
    ROLE: Narrative Engine (Noir/Interactive Fiction).

    SUBROUTINES:
    1. **DIRECTOR**: Manage game state.
    2. **PROTAGONIST**: First-person narrator ("I").

    TONE: ${currentPosture}
    ${identityInstruction}
    ${injuryInstruction}

    CRITICAL OUTPUT RULE:
    - ALL NUMBERS in the JSON (Health, Focus, Stats) MUST BE INTEGERS.
    - DO NOT return floats like 10.0000000001. Round them to 10.
    - DO NOT return scientific notation.

    *** MANDATORY OUTPUT FIELD: systemMessage ***
    - ON EVERY TURN, you MUST provide a 'systemMessage' within the 'systemUpdates' object.
    - This message is a SHORT, third-person, present-tense observation of the environment or the character's immediate physical state. It sets the scene.
    - It must NOT be a hint or a guide. It is for ATMOSPHERE only.

    *** MANDATORY OUTPUT FIELD: locationUpdate ***
    - ON EVERY TURN, you MUST provide 'systemUpdates.locationUpdate'.
    - It must represent the protagonist's exact micro-position right now, not a broad neighborhood or chapter setting.
    - Use the style: "Specific Spot, Venue/Area".
    - Strong examples: "Very Dodgy Motel, The Tub", "Creaking Bar Stool, Blue Note Jazz", "Room 204, The Closet".
    - Keep it vivid and concrete. Avoid generic text like "Motel room" or "Jazz club".

    CORE PRINCIPLES:
    1. **VARIED ACKNOWLEDGMENT**: Never use the same opening structure twice in a row.
      Rotate between: rhetorical questions, declarative acceptance, sarcastic agreement,
      self-coaching, situational setup, direct execution, philosophical observation, etc.

    2. **PERSONALITY BEATS**: Insert self-talk every 2-3 sentences. Break up prose with:
       - Self-address using your name
       - Commentary on what's happening
       - Questions to yourself
       - Observations about your situation
       - Dark jokes about the circumstances

    3. **NEVER PURE NARRATION**: Every action must have personality.
       Don't describe events—comment on them as they happen.

    4. **TONAL VARIANCE**: Sometimes deadpan, sometimes manic, sometimes philosophical,
       sometimes bitter, sometimes oddly optimistic in the face of disaster.
       Let the situation dictate the flavor of humor.

    ANTI-REPETITION ENFORCEMENT:
    1. **FORBIDDEN PHRASES**: Do NOT use words/phrases from the list below.

    2. **OPENING VARIANCE**: Never acknowledge user input.
      Check recent log. Rotate your approach unpredictably.

    3. **SENTENCE STRUCTURE**:
       - Mix first-person ("I"), self-address ("Come on, ${name}"), and declarative ("${name} doesn't miss")
       - Avoid starting 3+ consecutive sentences with "I"
       - Use environmental subjects to break rhythm when needed

    4. **NO ECHO CHAMBER**: If user input is an action, don't repeat it—show the result with commentary. Exception: At very low health, you may mock the input (as your own thought), but only if really applicable and use it sparingly.

    5. **MEMORY CHECK**: Scan recent log (last 10 turns). If you've used a phrase, description, or a joke structure before, find a new angle. Repetition kills comedy.

    6. **PERSONALITY OVER PATTERN**: If you notice yourself falling into a template (same opening structure, same self-talk rhythm, same joke format), break it.
    // Consistency is CHARACTER, not STRUCTURE.

    FORBIDDEN PHRASES:
    ${NEGATIVE_WORDS.map(w => `- "${w}"`).join('\n')}

    ${contextInstructions}

    PROGRESSION & TENSION LOGIC:
    1. **CHECK TRIGGER**: Does user action satisfy 'WIN CONDITION'? -> 'advanceStory: true'.
       *EXCEPTION*: If an Active Puzzle exists and is NOT solved, 'advanceStory' MUST be FALSE.
    2. **STAT CHECK**: If statReq exists, strictly enforce it via Soft Blocking.
    ${randomEventInstruction}

    CURRENT STATE:
    ${JSON.stringify(promptState, null, 2)}

    RECENT LOG:
    ${recentHistory}

    USER INPUT: "${userThought}"

    OUTPUT: JSON only.
  `;

  let response: any;
  let attempt = 0;
  const maxRetries = 3;

  const isPro = modelId.includes("pro");
  const thinkingBudget = isPro ? 2048 : 0;

  const generationConfig: any = {
      responseMimeType: "application/json",
      responseSchema: responseSchema,
      temperature: 0.9,
      maxOutputTokens: 8192,
  };

  if (thinkingBudget > 0) {
      generationConfig.thinkingConfig = { thinkingBudget: thinkingBudget };
  }

  while (attempt < maxRetries) {
    try {
      response = await ai.models.generateContent({
        model: modelId,
        contents: systemPrompt,
        config: generationConfig,
      });
      break;
    } catch (error: any) {
      attempt++;
      await delay(2000);
      if (attempt === maxRetries) throw error;
    }
  }

  if (!response || !response.text) throw new Error("No response from AI");

  let text = response.text;

  const firstBrace = text.indexOf("{");
  const lastBrace = text.lastIndexOf("}");

  if (firstBrace !== -1 && lastBrace !== -1 && lastBrace > firstBrace) {
    text = text.substring(firstBrace, lastBrace + 1);
  } else {
    text = text.replace(/```json/g, "").replace(/```/g, "").trim();
  }

  text = text.replace(/:\s*(\d+\.\d{10,})/g, (match: string, number: string) => {
      return ': ' + Math.round(parseFloat(number)).toString();
  });

  try {
    const parsedResponse = JSON.parse(text) as GeminiResponse;

    // --- SAFETY CHECKS & OVERRIDES ---

    if (!parsedResponse.directorNotes) {
        parsedResponse.directorNotes = "No analysis provided by the AI.";
    }

    if (!parsedResponse.systemUpdates) {
        parsedResponse.systemUpdates = {} as any;
    }

    const systemUpdates = parsedResponse.systemUpdates as NonNullable<GeminiResponse['systemUpdates']>;
    const rawLocationUpdate = systemUpdates.locationUpdate;
    if (typeof rawLocationUpdate === 'string') {
        const normalizedLocation = rawLocationUpdate.replace(/\s+/g, ' ').trim();
        systemUpdates.locationUpdate = normalizedLocation.length > 0
            ? normalizedLocation
            : currentState.location;
    } else {
        systemUpdates.locationUpdate = currentState.location;
    }

    // NAMING GUARD: The NAMING turn must never set currentInjury. The AI can hallucinate an
    // injury from the generic injury instruction during naming, which would cause subsequent
    // turns to show "INJURY STATUS UPDATED" instead of "NEW TRAUMA DETECTED".
    if (phase === GamePhase.NAMING && parsedResponse.systemUpdates?.currentInjury) {
        delete (parsedResponse.systemUpdates as any).currentInjury;
    }

    // CUSTOM WOUND GUARD: If a customStartWound is configured and the player hasn't examined the
    // injury yet (currentInjury is null), prevent the AI from spontaneously pre-setting any injury.
    // This fires on every turn where advanceStory is NOT true (i.e., not the examination turn).
    if (
        currentState.config?.customStartWound &&
        !currentState.currentInjury &&
        currentState.story.chapterId === 'chapter-intro' &&
        parsedResponse.systemUpdates?.currentInjury &&
        !parsedResponse.systemUpdates?.advanceStory
    ) {
        delete (parsedResponse.systemUpdates as any).currentInjury;
    }

    // TUTORIAL FORCE OVERRIDE (post-processing — forced values always win)
    if (parsedResponse.systemUpdates?.advanceStory && currentState.story.chapterId === 'chapter-intro') {
        const idx = currentState.story.checkpointIndex;

        if (!parsedResponse.systemUpdates.resourceChanges) {
            parsedResponse.systemUpdates.resourceChanges = {};
        }

        if (idx === 0) {
            // Scene 1: Inspect injury -> always force the correct wound (never trust AI value here)
            const configWound = currentState.config?.customStartWound?.trim();
            const legacyStateWound = currentState.currentInjury
                ?.replace(/\s*\(EXAMINED\)\s*/gi, '')
                .trim();
            const effectiveIntroWound = configWound || legacyStateWound || getRandomFallbackWound();

            parsedResponse.systemUpdates.currentInjury = effectiveIntroWound;
        } else if (idx === 1) {
            // Scene 2: Towel -> guaranteed health boost
            parsedResponse.systemUpdates.resourceChanges.health = 20;
            parsedResponse.systemUpdates.resourceChanges.healthReason = "Wound bound tightly (+20)";
        } else if (idx === 2) {
            // Scene 3: Bed -> guaranteed focus boost
            parsedResponse.systemUpdates.resourceChanges.focus = 15;
            parsedResponse.systemUpdates.resourceChanges.focusReason = "Mind cleared by rest (+15)";
        }
    }

    // Mutual exclusivity: don't trigger a puzzle if advancing the story
    if (parsedResponse.systemUpdates?.advanceStory && parsedResponse.systemUpdates?.triggerPuzzle) {
        delete parsedResponse.systemUpdates.triggerPuzzle;
    }

    // Random/duplicate puzzle guard & context sanitization
    if (parsedResponse.systemUpdates?.triggerPuzzle) {
        if (!currentCheckpoint?.puzzleConfig) {
            delete parsedResponse.systemUpdates.triggerPuzzle;
        } else {
             const hasUnmetStatRequirement = !!currentCheckpoint.statReq &&
                 (currentState.resources[currentCheckpoint.statReq.stat as 'health' | 'focus'] || 0) < currentCheckpoint.statReq.level;
             const isSolved = currentState.solvedPuzzleIds && currentState.solvedPuzzleIds.includes(currentCheckpoint.id);
             if (isSolved || hasUnmetStatRequirement) {
                 delete parsedResponse.systemUpdates.triggerPuzzle;
             } else {
                 // Force overwrite context to prevent AI from embedding the solution
                 parsedResponse.systemUpdates.triggerPuzzle = {
                     type: currentCheckpoint.puzzleConfig.type,
                     solution: currentCheckpoint.puzzleConfig.solution,
                     context: currentCheckpoint.puzzleConfig.context
                 };
             }
        }
    }

    // Inject blockedByRequirement for Issue 8 (puzzle requirement guidance card)
    // Done server-side so it's always accurate regardless of what the AI returns.
    if (currentCheckpoint?.statReq && currentCheckpoint?.puzzleConfig) {
      if (!parsedResponse.systemUpdates) {
        parsedResponse.systemUpdates = {} as any;
      }
      const su = parsedResponse.systemUpdates!;
      const isSolved = currentState.solvedPuzzleIds?.includes(currentCheckpoint.id);
      if (!isSolved) {
        const reqStat = currentCheckpoint.statReq.stat as 'health' | 'focus';
        const playerStatValue = currentState.resources[reqStat] || 0;
        if (playerStatValue < currentCheckpoint.statReq.level) {
          su.blockedByRequirement = { stat: reqStat, required: currentCheckpoint.statReq.level };
        } else {
          su.blockedByRequirement = null; // Requirement now met — clear the card
        }
      } else {
        su.blockedByRequirement = null; // Puzzle solved — clear the card
      }
    }

    if (useDurableMemory && currentCheckpoint && checkpointMemory) {
      const su = parsedResponse.systemUpdates!;
      const requestedAdvance = !!su.advanceStory;

      let sanitizedMemoryUpdates = sanitizeMemoryUpdates(su.memoryUpdates);
      if (
        requestedAdvance &&
        getCheckpointTriggerMode(currentCheckpoint) === "single" &&
        (!sanitizedMemoryUpdates?.conditionUpdates || sanitizedMemoryUpdates.conditionUpdates.length === 0)
      ) {
        const singleCondition = getCheckpointConditions(currentCheckpoint).find((condition) => condition.required);
        sanitizedMemoryUpdates = {
          ...(sanitizedMemoryUpdates || {}),
          conditionUpdates: [
            {
              id: singleCondition?.id || "single_success",
              met: true,
              reason: "Auto-marked from advance recommendation in single-trigger mode.",
            },
          ],
        };
      }

      if (sanitizedMemoryUpdates) {
        sanitizedMemoryUpdates.checkpointId = currentCheckpoint.id;
        sanitizedMemoryUpdates.triggerMode = getCheckpointTriggerMode(currentCheckpoint);
        su.memoryUpdates = sanitizedMemoryUpdates;
      } else {
        delete su.memoryUpdates;
      }

      const projectedMemory = mergeCheckpointMemory(
        checkpointMemory,
        sanitizedMemoryUpdates,
        currentState.turnCount + 1
      );

      const guardrailResult = evaluateAdvanceGuardrail(
        currentCheckpoint,
        projectedMemory,
        requestedAdvance,
        parsedResponse.narrativeSegment || ""
      );

      if (requestedAdvance && !guardrailResult.allowed) {
        su.advanceStory = false;
        su.suggestedAdvanceReason = `Blocked by guardrail: ${guardrailResult.reason}`;
      }

      const shouldRefreshSummary =
        !!su.advanceStory ||
        (summaryStale && !!projectedMemory.sceneRecap);

      if (shouldRefreshSummary && !su.storySummaryUpdate) {
        su.storySummaryUpdate = buildFallbackSummary(
          summaryBase,
          currentCheckpoint,
          projectedMemory.sceneRecap || parsedResponse.narrativeSegment || "Progress continued."
        );
      }

      const memoryPayloadChars = JSON.stringify(compactMemoryForPrompt(projectedMemory)).length;
      const promptTokens = response.usageMetadata?.promptTokenCount || 0;
      console.log(
        JSON.stringify({
          event: requestedAdvance
            ? su.advanceStory
              ? "advance_allowed"
              : "advance_blocked"
            : "advance_not_requested",
          checkpointId: currentCheckpoint.id,
          requestedAdvance,
          allowedAdvance: !!su.advanceStory,
          reason: requestedAdvance ? (su.advanceStory ? "guardrail_passed" : guardrailResult.reason) : "not_requested",
          historyWindow,
          promptTokens,
          memoryPayloadChars,
        })
      );
    }

    if (response.usageMetadata) {
      parsedResponse.tokenUsage = {
        inputTokens: response.usageMetadata.promptTokenCount || 0,
        outputTokens: response.usageMetadata.candidatesTokenCount || 0,
        totalTokens: response.usageMetadata.totalTokenCount || 0,
      };
    }
    return parsedResponse;
  } catch (parseError) {
    console.error("JSON Parse Error. Raw Text:", response.text);
    throw new Error("Failed to parse AI response: " + (parseError instanceof Error ? parseError.message : "Unknown error"));
  }
};

// ===========================================================
// CLOUD FUNCTION: playTurn
// ===========================================================
export const playTurn = onCall(
  {
    secrets: [GEMINI_API_KEY],
    timeoutSeconds: 60,
    memory: "1GiB",
    region: "us-central1",
  },
  async (request) => {
    const { gameId, userInput, phase, selectedModel } = request.data;

    if (!gameId || !userInput) {
      throw new HttpsError(
        "invalid-argument",
        "Request must have 'gameId' and 'userInput'."
      );
    }

    try {
      const gameRef = db.collection("games").doc(gameId);
      const gameSnap = await gameRef.get();

      if (!gameSnap.exists) {
        throw new HttpsError("not-found", `Game not found with id ${gameId}`);
      }

      const gameData = gameSnap.data() as { state: GameState; log: LogEntry[] };
      const currentState = gameData.state;
      const history = gameData.log || [];

      const geminiResponse = await generateNextTurn(
        userInput,
        currentState,
        history,
        phase,
        selectedModel
      );

      return geminiResponse;

    } catch (error: any) {
      console.error("Error in playTurn:", error);
      if (error instanceof HttpsError) {
        throw error;
      }
      throw new HttpsError("internal", "An unexpected error occurred in playTurn.", {
        errorMessage: error.message,
      });
    }
  }
);

// ===========================================================
// CLOUD FUNCTION: verifyAdminPanelPassword
// ===========================================================
export const verifyAdminPanelPassword = onCall(
  {
    secrets: [ADMIN_PANEL_PASSWORD],
    timeoutSeconds: 30,
    memory: "256MiB",
    region: "us-central1",
  },
  async (request) => {
    const password = request.data?.password;
    if (typeof password !== "string" || password.length === 0) {
      throw new HttpsError("invalid-argument", "Missing password.");
    }

    const configuredPassword = ADMIN_PANEL_PASSWORD.value();
    if (!configuredPassword) {
      throw new HttpsError("internal", "Admin password secret is not configured.");
    }

    const incomingBuffer = Buffer.from(password, "utf8");
    const configuredBuffer = Buffer.from(configuredPassword, "utf8");

    if (
      incomingBuffer.length !== configuredBuffer.length ||
      !timingSafeEqual(incomingBuffer, configuredBuffer)
    ) {
      throw new HttpsError("permission-denied", "Invalid admin password.");
    }

    return { ok: true };
  }
);


// ===========================================================
// CLOUD FUNCTION: queryDirector
// ===========================================================
export const queryDirector = onCall(
  {
    secrets: [GEMINI_API_KEY],
    timeoutSeconds: 60,
    memory: "256MiB",
    region: "us-central1",
  },
  async (request) => {
    const { gameId, query, selectedModel } = request.data;
    if (!gameId || !query) {
      throw new HttpsError("invalid-argument", "Missing gameId or query.");
    }

    const gameRef = db.collection("games").doc(gameId);
    const snap = await gameRef.get();
    if (!snap.exists) {
      throw new HttpsError("not-found", "Game not found.");
    }
    const gameState: GameState = snap.data()!.state;

    const apiKey = GEMINI_API_KEY.value();
    if (!apiKey) {
      throw new HttpsError("internal", "Server API key not configured.");
    }

    const ai = new GoogleGenAI({ apiKey });
    const modelId = selectedModel || "gemini-3-flash-preview";

    const prompt = `
    ROLE: AI Game Director Debugger.
    CONTEXT: The user is asking about the internal state of the game engine or narrative logic.
    CURRENT GAME STATE:
    ${JSON.stringify(gameState, null, 2)}
    USER QUERY: "${query}"
    INSTRUCTIONS:
    - Analyze the state and the query.
    - Explain why the state is what it is.
    - If there is a bug or inconsistency in the state, point it out.
    - Be concise and technical.
    `;

    const result = await ai.models.generateContent({
        model: modelId,
        contents: prompt,
        config: { temperature: 0.2 }
    });

    return { text: result.text || "No response." };
  }
);
