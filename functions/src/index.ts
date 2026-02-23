import { onCall, HttpsError } from "firebase-functions/v2/https";
import { defineSecret } from "firebase-functions/params";
import { initializeApp } from "firebase-admin/app";
import { getFirestore } from "firebase-admin/firestore";
import { timingSafeEqual } from "node:crypto";
import { GoogleGenAI, Type, Schema } from "@google/genai";
import { GamePhase, GameState, GeminiResponse, LogEntry } from "./types.js";
import { STORY_CHAPTERS, getCurrentCheckpoint, getDynamicStatCap } from "./data/storyData.js";

initializeApp();
const db = getFirestore();
const GEMINI_API_KEY = defineSecret("GEMINI_API_KEY");
const ADMIN_PANEL_PASSWORD = defineSecret("ADMIN_PANEL_PASSWORD");

const RAW_SCENE_WINDOW_PAIRS = 25;
const SCENE_SUMMARY_MAX_CHARS = 1000;
const SCENE_RAW_MAX_PAIRS_STORED = 120;
const STORY_SUMMARY_MAX_CHARS = 600;

const NEGATIVE_WORDS = [
  "Rhythmic",
  "Ribs",
  "A Sharp Reminder",
  "Dust Bunnies",
  "Jagged",
  "Riot",
  "Tough Room",
  "Taste of Copper",
  "Vibrates my teeth",
  "Shivers down my spine",
  "A chill runs down",
  "I decide to",
  "I proceed to",
  "I begin to",
  "Ozone",
  "Eisenhower administration",
  "Nixon administration"
];

const FALLBACK_START_WOUNDS = [
  "Bullet graze on left shoulder",
  "Deep knife cut across right forearm",
  "Cracked ribs from blunt impact",
  "Stab wound on left side",
  "Gunshot wound to the thigh"
];

const responseSchema: Schema = {
  type: Type.OBJECT,
  properties: {
    directorNotes: { type: Type.STRING, description: "Internal reasoning notes." },
    narrativeSegment: { type: Type.STRING, description: "Narrative output text." },
    suggestedActions: {
      type: Type.ARRAY,
      items: { type: Type.STRING },
      description: "Exactly 2 flavor-only suggestions on normal turns for setting the mood or scene; omitted in tutorial or hint interrupt."
    },
    systemUpdates: {
      type: Type.OBJECT,
      nullable: true,
      properties: {
        newTraits: { type: Type.ARRAY, items: { type: Type.STRING } },
        statUpdates: {
          type: Type.ARRAY,
          items: {
            type: Type.OBJECT,
            properties: {
              stat: { type: Type.STRING, enum: ["might", "guile", "nerve", "wit"] },
              value: { type: Type.INTEGER },
              reason: { type: Type.STRING }
            },
            required: ["stat", "value", "reason"]
          }
        },
        resourceChanges: {
          type: Type.OBJECT,
          properties: {
            health: { type: Type.INTEGER },
            healthReason: { type: Type.STRING },
            focus: { type: Type.INTEGER },
            focusReason: { type: Type.STRING }
          }
        },
        locationUpdate: { type: Type.STRING },
        systemMessage: { type: Type.STRING },
        sceneSummaryUpdate: { type: Type.STRING },
        sceneEventsAdd: { type: Type.ARRAY, items: { type: Type.STRING } },
        advanceStory: { type: Type.BOOLEAN },
        identityUpdate: {
          type: Type.OBJECT,
          properties: { name: { type: Type.STRING } }
        },
        currentInjury: { type: Type.STRING },
        inventoryUpdates: {
          type: Type.OBJECT,
          properties: {
            add: { type: Type.ARRAY, items: { type: Type.STRING } },
            remove: { type: Type.ARRAY, items: { type: Type.STRING } }
          }
        },
        storySummaryUpdate: { type: Type.STRING },
        triggerPuzzle: {
          type: Type.OBJECT,
          properties: {
            type: { type: Type.STRING, enum: ["CIPHER", "KEYPAD", "DIAL"] },
            solution: { type: Type.STRING },
            context: { type: Type.STRING }
          },
          required: ["type", "solution", "context"]
        },
        randomEvent: {
          type: Type.OBJECT,
          properties: {
            type: { type: Type.STRING, enum: ["WITNESS SOMETHING", "SYMPTOM", "LUCK"] },
            content: { type: Type.STRING },
            resourceMod: {
              type: Type.OBJECT,
              properties: {
                health: { type: Type.INTEGER },
                focus: { type: Type.INTEGER }
              }
            }
          },
          required: ["type", "content"]
        },
        hint: { type: Type.STRING },
        blockedByRequirement: {
          type: Type.OBJECT,
          nullable: true,
          properties: {
            stat: { type: Type.STRING, enum: ["health", "focus"] },
            required: { type: Type.INTEGER }
          }
        }
      }
    }
  },
  required: ["directorNotes", "narrativeSegment"]
};

const delay = (ms: number) => new Promise(resolve => setTimeout(resolve, ms));
const getSceneId = (chapterId: string, checkpointIndex: number): string => `${chapterId}:${checkpointIndex}`;
const getRandomFallbackWound = () =>
  FALLBACK_START_WOUNDS[Math.floor(Math.random() * FALLBACK_START_WOUNDS.length)];

const compactSceneSummary = (
  existingSummary: string,
  overflowPairs: Array<{ user: string; narrative: string }>
): string => {
  if (overflowPairs.length === 0) return existingSummary.slice(0, SCENE_SUMMARY_MAX_CHARS);
  const compact = overflowPairs
    .map(pair => `U:${pair.user.slice(0, 120)} | N:${pair.narrative.slice(0, 180)}`)
    .join(" || ");
  const merged = existingSummary ? `${existingSummary} || ${compact}` : compact;
  return merged.slice(0, SCENE_SUMMARY_MAX_CHARS);
};

const appendSceneRawPair = (
  state: GameState,
  user: string,
  narrative: string
): Pick<GameState, "sceneRawLog" | "sceneSummary"> => {
  const nextRaw = [...state.sceneRawLog, { user, narrative }].slice(-SCENE_RAW_MAX_PAIRS_STORED);
  const overflowCount = Math.max(0, nextRaw.length - RAW_SCENE_WINDOW_PAIRS);
  if (overflowCount === 0) return { sceneRawLog: nextRaw, sceneSummary: state.sceneSummary };
  const overflow = nextRaw.slice(0, overflowCount);
  const kept = nextRaw.slice(overflowCount);
  return {
    sceneRawLog: kept,
    sceneSummary: compactSceneSummary(state.sceneSummary, overflow)
  };
};

const resetSceneMemoryOnAdvance = (chapterId: string, checkpointIndex: number) => ({
  sceneId: getSceneId(chapterId, checkpointIndex),
  sceneSummary: "",
  sceneRawLog: [] as Array<{ user: string; narrative: string }>,
  sceneEvents: [] as string[]
});

const ensureSceneState = (state: GameState): GameState => {
  const sceneId = getSceneId(state.story.chapterId, state.story.checkpointIndex);
  return {
    ...state,
    sceneId: state.sceneId || sceneId,
    sceneSummary: (state.sceneSummary || "").slice(0, SCENE_SUMMARY_MAX_CHARS),
    sceneRawLog: Array.isArray(state.sceneRawLog) ? state.sceneRawLog.slice(-SCENE_RAW_MAX_PAIRS_STORED) : [],
    sceneEvents: Array.isArray(state.sceneEvents) ? state.sceneEvents : []
  };
};

const buildCompactStateSnapshot = (state: GameState) => ({
  sceneId: state.sceneId,
  chapterId: state.story.chapterId,
  checkpointIndex: state.story.checkpointIndex,
  name: state.identity.name,
  location: state.location,
  injury: state.currentInjury,
  stats: state.stats,
  resources: state.resources,
  inventory: state.inventory.slice(0, 20),
  storySummary: (state.storySummary || "").slice(-STORY_SUMMARY_MAX_CHARS),
  sceneSummary: (state.sceneSummary || "").slice(-SCENE_SUMMARY_MAX_CHARS),
  sceneEvents: state.sceneEvents.slice(-40),
  activePuzzle: state.activePuzzle
    ? {
        type: state.activePuzzle.type,
        context: state.activePuzzle.context,
        isActive: state.activePuzzle.isActive
      }
    : null,
  solvedPuzzleIds: state.solvedPuzzleIds.slice(-20)
});

const getNarrativePosture = (state: GameState): string => {
  const { health } = state.resources;
  const name = state.identity.name || "pal";
  if (health <= 30) {
    return `POSTURE: DYING COMEDIAN. Brutal dark humor, high physical strain, uneven confidence, and body-as-broken-machine commentary.`;
  }
  if (health <= 60) {
    return `POSTURE: BRUISED REALIST. Dry competence, practical tone, sardonic self-talk, pain-aware but controlled.`;
  }
  return `POSTURE: CONFIDENT OPERATOR. Sharp noir confidence with dark wit. You are ${name}, and ${name} acts decisively.`;
};

const serializeRawSceneWindow = (state: GameState): string => {
  const pairs = state.sceneRawLog.slice(-RAW_SCENE_WINDOW_PAIRS);
  if (pairs.length === 0) return "(none yet)";
  return pairs
    .map((pair, idx) => `${idx + 1}. USER: ${pair.user}\n   NARRATIVE: ${pair.narrative}`)
    .join("\n");
};

const getSceneTags = (state: GameState, userThought: string): string[] => {
  const tags: string[] = [];
  if (state.resources.health < 25) tags.push("low_health");
  if (state.resources.focus < 25) tags.push("low_focus");
  if (state.sceneRawLog.length > 8) tags.push("stagnation");
  if (/\b(look|inspect|search|examine|read)\b/i.test(userThought)) tags.push("inspect");
  if (/\b(talk|ask|bluff|lie|convince|negotiate)\b/i.test(userThought)) tags.push("social");
  if (/\b(distraction|divert|noise|throw|alarm)\b/i.test(userThought)) tags.push("distraction");
  tags.push("tone");
  return tags;
};

const selectOptionalBeats = (
  optionalBeats: Array<{ id: string; tags: string[]; beat: string }> | undefined,
  tags: string[]
): Array<{ id: string; beat: string }> => {
  if (!optionalBeats || optionalBeats.length === 0) return [];
  const selected = optionalBeats
    .filter(beat => beat.tags.some(tag => tags.includes(tag)))
    .slice(0, 2)
    .map(beat => ({ id: beat.id, beat: beat.beat }));
  if (selected.length > 0) return selected;
  return optionalBeats.slice(0, 2).map(beat => ({ id: beat.id, beat: beat.beat }));
};

const buildMilestonePacket = (
  state: GameState,
  revealMilestones: Array<{ id: string; rule: string }> | undefined
) => {
  if (!revealMilestones || revealMilestones.length === 0) return "REVEAL MILESTONES: none.";
  const completed = new Set(state.sceneEvents);
  const lines = revealMilestones.map(milestone => {
    const done = completed.has(`milestone:${milestone.id}`);
    return `- ${milestone.id}: ${milestone.rule} [${done ? "DONE" : "PENDING"}]`;
  });
  const nextPending = revealMilestones.find(m => !completed.has(`milestone:${m.id}`));
  const nextLine = nextPending
    ? `NEXT REQUIRED MILESTONE: ${nextPending.id}. If achieved this turn, add sceneEventsAdd:["milestone:${nextPending.id}"].`
    : "All milestone gates complete.";
  return `REVEAL MILESTONES:\n${lines.join("\n")}\n${nextLine}`;
};

const buildInjuryInstruction = (state: GameState): string => {
  if (state.currentInjury) {
    const isIntroScene = state.story.chapterId === "chapter-intro" && state.story.checkpointIndex === 0;
    if (isIntroScene) {
      return `
      INJURY MODE (HIDDEN):
      - Injury exists but must stay vague until explicit inspect action.
      - If user inspects injury now: reveal it, set advanceStory=true, and set currentInjury with " (EXAMINED)" suffix.
      `;
    }
    return `
    INJURY MODE (ACTIVE):
    - Keep injury persistent in currentInjury unless treatment changes it.
    - Untreated injuries may apply small bleed damage (-2 or -3 health).
    - Basic first aid can stabilize but not fully cure.
    - Use currentInjury="CLEAR" only for genuine professional-level treatment.
    `;
  }
  if (state.config?.customStartWound && state.story.chapterId === "chapter-intro") {
    return `
    HIDDEN CUSTOM INJURY:
    - Do not reveal exact wound until explicit inspect action.
    - On inspect: reveal wound and set currentInjury to "${state.config.customStartWound}" with advanceStory=true.
    `;
  }
  return `INJURY MODE: Set currentInjury only when a new meaningful injury occurs this turn.`;
};

const buildHintInstruction = (userThought: string): string => {
  if (userThought.trim().toLowerCase() !== "hint!") return "";
  return `
  HINT INTERRUPT:
  - Do not advance story.
  - Return narrativeSegment exactly "SILENCE.".
  - Return systemUpdates.hint as vague objective-level guidance.
  `;
};

const shouldForceTutorialTowelAdvance = (
  state: GameState,
  userThought: string,
  narrativeSegment: string,
  alreadyAdvancing: boolean | undefined
): boolean => {
  if (alreadyAdvancing) return false;
  if (state.story.chapterId !== "chapter-intro" || state.story.checkpointIndex !== 1) return false;
  const thought = userThought.toLowerCase();
  const narrative = narrativeSegment.toLowerCase();
  const mentionsTowel = /\btowel\b/.test(thought);
  const treatmentIntent = /\b(use|wrap|bandage|bind|dress|press|compress|apply|stabiliz|treat|clean)\b/.test(thought);
  const treatmentLanded =
    /\b(bandag|stabiliz|wrapped|bound|compression|pressure|bleeding (?:slowed|stopped|eased)|towel (?:around|over|against))\b/.test(narrative) ||
    /\btowel\b.*\b(wound|injury|cut|blood)\b/.test(narrative);
  return (mentionsTowel && treatmentIntent) || (mentionsTowel && treatmentLanded);
};

const extractGateKeywords = (text: string): Set<string> => {
  const stopWords = new Set([
    "the", "and", "with", "from", "that", "this", "when", "only", "once",
    "after", "before", "into", "your", "player", "must", "then", "while",
    "scene", "story", "goal", "turn", "through"
  ]);
  return new Set(
    (text.toLowerCase().match(/\b[a-z]{4,}\b/g) || []).filter(word => !stopWords.has(word))
  );
};

const sanitizeSuggestedActions = (
  candidate: string[] | undefined,
  userThought: string,
  history: LogEntry[],
  isTutorial: boolean,
  hintRequested: boolean,
  gateText: string
): string[] => {
  if (isTutorial || hintRequested) return [];

  const gateKeywords = extractGateKeywords(gateText);
  const recentLower = history
    .slice(-16)
    .map(entry => entry.content.replace(/\s+/g, " ").trim().toLowerCase());
  const normalizedInput = userThought.replace(/\s+/g, " ").trim().toLowerCase();
  const seen = new Set<string>();

  return (candidate || [])
    .map(item => item.replace(/\s+/g, " ").trim())
    .filter(item => item.length >= 6 && item.length <= 110)
    .filter(item => {
      const lower = item.toLowerCase();
      if (lower === normalizedInput) return false;
      if (seen.has(lower)) return false;
      if (recentLower.includes(lower)) return false;
      if ([...gateKeywords].some(keyword => lower.includes(keyword))) return false;
      seen.add(lower);
      return true;
    })
    .slice(0, 2);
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
  const normalizedState = ensureSceneState(gameState);
  const prompt = `
  ROLE: AI Game Director Debugger.
  CONTEXT: Technical state inspection for live narrative engine.
  CURRENT GAME STATE:
  ${JSON.stringify(buildCompactStateSnapshot(normalizedState), null, 2)}
  RECENT API ERROR:
  ${lastError ? lastError : "None"}
  USER QUERY: "${query}"
  INSTRUCTIONS:
  - Explain state and query with concise technical reasoning.
  - Point out inconsistencies or impossible combinations.
  - Prefer direct actionable diagnosis.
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
  currentStateRaw: GameState,
  history: LogEntry[],
  phase: GamePhase,
  modelId: string = "gemini-3-flash-preview"
): Promise<GeminiResponse> => {
  const apiKey = GEMINI_API_KEY.value();
  if (!apiKey) throw new Error("API Key missing");

  const ai = new GoogleGenAI({ apiKey });
  const currentState = ensureSceneState(currentStateRaw);
  const currentChapter = STORY_CHAPTERS.find(c => c.id === currentState.story.chapterId);
  const currentCheckpoint = getCurrentCheckpoint(currentState.story.chapterId, currentState.story.checkpointIndex);
  const statCap = getDynamicStatCap(currentState.story.chapterId);
  const hintRequested = userThought.trim().toLowerCase() === "hint!";
  const isTutorial = currentState.story.chapterId === "chapter-intro";

  const identityInstruction = currentState.identity.name
    ? `Identity: Name known as "${currentState.identity.name}".`
    : `Identity: Name unknown.`;

  const sceneTags = getSceneTags(currentState, userThought);
  const optionalBeats = selectOptionalBeats(currentCheckpoint?.optionalBeats, sceneTags);
  const optionalBeatText = optionalBeats.length > 0
    ? optionalBeats.map(beat => `- ${beat.beat} (${beat.id})`).join("\n")
    : "- none";

  const isPuzzleSolved = !!(
    currentCheckpoint?.puzzleConfig &&
    ((currentState.solvedPuzzleIds && currentState.solvedPuzzleIds.includes(currentCheckpoint.id)) ||
      userThought.includes("PUZZLE SOLVED"))
  );

  let puzzleInstruction = "*** PUZZLES: none active in this scene. Do not return triggerPuzzle.";
  if (phase === GamePhase.PLAYING && currentCheckpoint?.puzzleConfig) {
    if (isPuzzleSolved) {
      puzzleInstruction = `
      *** PUZZLE SOLVED THIS TURN ***
      - React to the solved clue in narrative.
      - Keep physical continuity (no teleport).
      - If scene gate needs another action, do not auto-advance yet.
      `;
    } else {
      puzzleInstruction = `
      *** ACTIVE PUZZLE (${currentCheckpoint.puzzleConfig.type}) ***
      - Never auto-solve in prose.
      - Return triggerPuzzle only on explicit inspect/read action.
      - While unsolved, do not set advanceStory true.
      `;
    }
  } else if (
    phase === GamePhase.PLAYING &&
    currentCheckpoint &&
    /\b(riddle|password)\b/i.test(currentCheckpoint.advanceCondition)
  ) {
    puzzleInstruction = `
    *** NARRATIVE RIDDLE/PASSWORD GATE ***
    - Reject wrong answers.
    - Advance only on correct answer.
    `;
  }

  let statGateInstruction = "";
  if (phase === GamePhase.PLAYING && currentCheckpoint?.statReq && !isPuzzleSolved) {
    const currentValue = currentState.resources[currentCheckpoint.statReq.stat] || 0;
    statGateInstruction = `
    *** STAT GATE ***
    Required: ${currentCheckpoint.statReq.stat.toUpperCase()} >= ${currentCheckpoint.statReq.level}.
    Current: ${currentValue}.
    If gate fails on objective attempt:
    - keep advanceStory false
    - narrate struggle using this guidance: "${currentCheckpoint.statReq.failureMsg}"
    `;
  }

  const travelInstruction =
    phase === GamePhase.PLAYING && currentCheckpoint
      ? `
      TRAVEL DISTANCE: ${currentCheckpoint.distance.toUpperCase()}.
      - immediate: same room continuity.
      - short: short transition effort.
      - far: require believable transport or explicit long walk before arrival.
      `
      : "";

  const randomEventInstruction = isTutorial
    ? "RANDOM EVENT: disabled in tutorial."
    : Math.random() < 0.1
      ? "RANDOM EVENT: trigger one scene-appropriate randomEvent this turn."
      : "RANDOM EVENT: do not trigger randomEvent this turn.";

  const complicationInstruction =
    !isTutorial && Math.random() < 0.2
      ? "COMPLICATION MODE: introduce one immediate social/physical obstacle to delay easy success."
      : "";

  const tutorialInstruction = isTutorial
    ? `
    TUTORIAL MODE:
    - Reveal obvious solution objects directly.
    - Do not apply negative health/focus changes.
    - Do not emit suggestedActions.
    - In intro checkpoint 2, if towel-based wound treatment appears, set advanceStory=true immediately even when combined with extra actions.
    `
    : "";

  const memoryModule = `
  MEMORY PACKET:
  - Story summary: ${(currentState.storySummary || "").slice(-STORY_SUMMARY_MAX_CHARS)}
  - Scene summary: ${(currentState.sceneSummary || "None yet").slice(-SCENE_SUMMARY_MAX_CHARS)}
  - Scene raw window (last ${RAW_SCENE_WINDOW_PAIRS} user+narrative pairs):
  ${serializeRawSceneWindow(currentState)}
  - Scene events:
  ${currentState.sceneEvents.length > 0 ? currentState.sceneEvents.join(", ") : "(none)"}
  `;

  const sceneModule =
    phase === GamePhase.PLAYING && currentCheckpoint
      ? `
      SCENE PACKET:
      - Scene ID: ${currentState.sceneId}
      - Macro location: ${currentChapter?.setting || "Unknown"}
      - Micro location: ${currentState.location}
      - Scene setting: ${currentCheckpoint.sceneSetting}
      - Objective: ${currentCheckpoint.objective}
      - Advance gate: ${currentCheckpoint.advanceCondition}
      - Pacing rules: minTurns=${currentCheckpoint.pacingRules?.minTurns ?? 0}, noRush=${currentCheckpoint.pacingRules?.noRush ? "true" : "false"}
      - Required canon:
      ${(currentCheckpoint.requiredCanon || []).map(item => `  - ${item}`).join("\n")}
      ${buildMilestonePacket(currentState, currentCheckpoint.revealMilestones)}
      OPTIONAL BEATS (use at most 1-2):
      ${optionalBeatText}
      `
      : `
      NAMING PHASE:
      - user input is the name.
      - set identityUpdate.name.
      - do not advance.
      - keep resources unchanged.
      `;

  const styleModule = `
  STYLE:
  - First-person hardboiled noir.
  - Vary sentence structure and openings.
  - Do not echo user command; execute, or react to it.
  - Mix deadpan, bitter, sharp humor depending on condition.
  - Keep the protagonist highly active, self-aware, and skeptical of their own logic under pressure.
  - Rarely use third-person self-reference to the protagonist's own name for irony (never in consecutive turns).
  - Keep humor diverse and surprising; avoid stock noir cliches and repeated punchlines.
  FORBIDDEN PHRASES:
  ${NEGATIVE_WORDS.map(word => `- "${word}"`).join("\n")}
  `;

  const antiRepetitionModule = `
  ANTI-REPETITION:
  - Scan RECENT LOG TAIL before writing.
  - Do not repeat exact sentences from recent turns.
  - Avoid repeating the same opening word or cadence in consecutive narrative outputs.
  - Vary paragraph rhythm: alternate compact jabs and longer observational flow.
  `;

  const suggestionsModule = `
  SUGGESTIONS:
  - Generate 2 UNIQUE and CREATIVE user inputs every non-tutorial, non-hint turn.
  - Keep both suggestions flavor-only and non-progressing.
  - 1 Noir Trope: Something cinematic but USELESS/IRONIC for the current context.
  - 1 Intrusive Thought: Something reckless/absurd/funny.
  - Suggestions must not help solve puzzles, satisfy goals, or advance scene gates.
  - Avoid repeating suggestion wording from recent turns.
  `;

  const mechanicsModule = `
  MECHANICS:
  - Stats cap this chapter: ${statCap}.
  - Stats update as absolute totals when changed.
  - Resource changes use deltas only.
  - Exploration actions are usually safe (0 health/focus).
  - Self-inflicted environment damage cap: health max loss -7, focus max loss -3.
  - Health cannot go below 5.
  - If low health (<20) and physically extreme command, narrate failure without further punishment.
  `;

  const outputContract = `
  OUTPUT CONTRACT:
  - JSON only, matching schema.
  - Always provide systemUpdates.locationUpdate and systemUpdates.systemMessage.
  - MANDATORY OUTPUT FIELD: ATMOSPHERE MESSAGE (systemUpdates.systemMessage).
  - On every turn, systemUpdates.systemMessage is a short, third-person, present-tense observation.
  - It should emphasize environment, immediate physical state, or rising pressure.
  - It must not be a hint, instruction, mechanic, or guide.
  - Return suggestedActions with exactly 2 entries on non-tutorial, non-hint turns.
  - Provide systemUpdates.sceneSummaryUpdate every non-hint turn.
  - Keep numbers as integers.
  - On advanceStory=true, also provide storySummaryUpdate and set sceneSummaryUpdate="".
  `;

  const runtimeOverrides = `
  ${buildHintInstruction(userThought)}
  ${buildInjuryInstruction(currentState)}
  ${tutorialInstruction}
  ${puzzleInstruction}
  ${statGateInstruction}
  ${travelInstruction}
  ${complicationInstruction}
  ${randomEventInstruction}
  `;

  const systemPrompt = `
  ROLE: Narrative Engine (Noir Interactive Fiction).
  SUBROUTINES:
  1) DIRECTOR: obey game state and gates.
  2) PROTAGONIST: first-person noir narrator.

  TONE: ${getNarrativePosture(currentState)}
  ${identityInstruction}

  ${outputContract}
  ${styleModule}
  ${antiRepetitionModule}
  ${suggestionsModule}
  ${mechanicsModule}
  ${sceneModule}
  ${memoryModule}
  ${runtimeOverrides}

  COMPACT STATE SNAPSHOT:
  ${JSON.stringify(buildCompactStateSnapshot(currentState), null, 2)}

  RECENT LOG TAIL (for anti-repetition only):
  ${history.slice(-16).map(entry => `[${entry.type}] ${entry.content}`).join("\n")}

  USER INPUT: "${userThought}"
  OUTPUT: JSON only.
  `;

  let response: any;
  let attempt = 0;
  const maxRetries = 3;
  const isPro = modelId.includes("pro");
  const generationConfig: any = {
    responseMimeType: "application/json",
    responseSchema,
    temperature: 0.9,
    maxOutputTokens: 8192
  };
  if (isPro) generationConfig.thinkingConfig = { thinkingBudget: 2048 };

  while (attempt < maxRetries) {
    try {
      response = await ai.models.generateContent({
        model: modelId,
        contents: systemPrompt,
        config: generationConfig
      });
      break;
    } catch (error) {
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
  text = text.replace(/:\s*(\d+\.\d{10,})/g, (_match: string, number: string) => `: ${Math.round(parseFloat(number))}`);

  try {
    const parsedResponse = JSON.parse(text) as GeminiResponse;
    if (!parsedResponse.directorNotes) parsedResponse.directorNotes = "No director notes provided.";
    if (!parsedResponse.systemUpdates) parsedResponse.systemUpdates = {} as any;
    const su = parsedResponse.systemUpdates!;

    if (typeof su.locationUpdate === "string") {
      const normalized = su.locationUpdate.replace(/\s+/g, " ").trim();
      su.locationUpdate = normalized.length > 0 ? normalized : currentState.location;
    } else {
      su.locationUpdate = currentState.location;
    }

    if (shouldForceTutorialTowelAdvance(currentState, userThought, parsedResponse.narrativeSegment || "", su.advanceStory)) {
      su.advanceStory = true;
    }

    if (typeof su.systemMessage === "string") {
      su.systemMessage = su.systemMessage.replace(/\s+/g, " ").trim();
    }

    const gateText = `${currentCheckpoint?.objective || ""} ${currentCheckpoint?.advanceCondition || ""}`;
    parsedResponse.suggestedActions = sanitizeSuggestedActions(
      parsedResponse.suggestedActions,
      userThought,
      history,
      isTutorial,
      hintRequested,
      gateText
    );

    if (!hintRequested && typeof su.sceneSummaryUpdate !== "string") {
      su.sceneSummaryUpdate = currentState.sceneSummary || "";
    }
    if (typeof su.sceneSummaryUpdate === "string") {
      su.sceneSummaryUpdate = su.sceneSummaryUpdate.slice(0, SCENE_SUMMARY_MAX_CHARS);
    }
    if (Array.isArray(su.sceneEventsAdd)) {
      su.sceneEventsAdd = su.sceneEventsAdd.slice(0, 8).map(event => event.slice(0, 64));
    }

    if (phase === GamePhase.NAMING && su.currentInjury) delete (su as any).currentInjury;

    if (
      currentState.config?.customStartWound &&
      !currentState.currentInjury &&
      currentState.story.chapterId === "chapter-intro" &&
      su.currentInjury &&
      !su.advanceStory
    ) {
      delete (su as any).currentInjury;
    }

    if (su.advanceStory && currentState.story.chapterId === "chapter-intro") {
      if (!su.resourceChanges) su.resourceChanges = {};
      const idx = currentState.story.checkpointIndex;
      if (idx === 0) {
        const configWound = currentState.config?.customStartWound?.trim();
        const legacyWound = currentState.currentInjury?.replace(/\s*\(EXAMINED\)\s*/gi, "").trim();
        su.currentInjury = configWound || legacyWound || getRandomFallbackWound();
      } else if (idx === 1) {
        su.resourceChanges.health = 20;
        su.resourceChanges.healthReason = "Wound bound tightly (+20)";
        const baseWound = (currentState.currentInjury || "")
          .replace(/\s*\((EXAMINED|BANDAGED|STABILIZED|TREATED)\)\s*/gi, "")
          .trim();
        if (baseWound) {
          su.currentInjury = `${baseWound} (BANDAGED)`;
        }
      } else if (idx === 2) {
        su.resourceChanges.focus = 15;
        su.resourceChanges.focusReason = "Mind cleared by rest (+15)";
      }
    }

    if (su.advanceStory && su.triggerPuzzle) delete su.triggerPuzzle;
    if (su.storySummaryUpdate) su.storySummaryUpdate = su.storySummaryUpdate.slice(0, STORY_SUMMARY_MAX_CHARS);

    if (su.advanceStory) {
      su.sceneSummaryUpdate = "";
    }

    if (su.triggerPuzzle) {
      if (!currentCheckpoint?.puzzleConfig) {
        delete su.triggerPuzzle;
      } else {
        const hasUnmetStatRequirement = !!currentCheckpoint.statReq &&
          (currentState.resources[currentCheckpoint.statReq.stat] || 0) < currentCheckpoint.statReq.level;
        const solved = !!currentState.solvedPuzzleIds?.includes(currentCheckpoint.id);
        if (solved || hasUnmetStatRequirement) {
          delete su.triggerPuzzle;
        } else {
          su.triggerPuzzle = {
            type: currentCheckpoint.puzzleConfig.type,
            solution: currentCheckpoint.puzzleConfig.solution,
            context: currentCheckpoint.puzzleConfig.context
          };
        }
      }
    }

    if (currentCheckpoint?.statReq && currentCheckpoint.puzzleConfig) {
      const solved = !!currentState.solvedPuzzleIds?.includes(currentCheckpoint.id);
      if (!solved) {
        const reqStat = currentCheckpoint.statReq.stat as "health" | "focus";
        const playerValue = currentState.resources[reqStat] || 0;
        su.blockedByRequirement = playerValue < currentCheckpoint.statReq.level
          ? { stat: reqStat, required: currentCheckpoint.statReq.level }
          : null;
      } else {
        su.blockedByRequirement = null;
      }
    }

    if (su.advanceStory && currentCheckpoint?.revealMilestones && currentCheckpoint.revealMilestones.length > 0) {
      const eventsAfterTurn = new Set([
        ...(currentState.sceneEvents || []),
        ...(su.sceneEventsAdd || [])
      ]);
      const allMilestonesDone = currentCheckpoint.revealMilestones.every(m => eventsAfterTurn.has(`milestone:${m.id}`));
      if (!allMilestonesDone) su.advanceStory = false;
    }

    if (response.usageMetadata) {
      parsedResponse.tokenUsage = {
        inputTokens: response.usageMetadata.promptTokenCount || 0,
        outputTokens: response.usageMetadata.candidatesTokenCount || 0,
        totalTokens: response.usageMetadata.totalTokenCount || 0
      };
    }

    return parsedResponse;
  } catch (parseError) {
    console.error("JSON Parse Error. Raw Text:", response.text);
    throw new Error(
      "Failed to parse AI response: " + (parseError instanceof Error ? parseError.message : "Unknown error")
    );
  }
};

export const playTurn = onCall(
  {
    secrets: [GEMINI_API_KEY],
    timeoutSeconds: 60,
    memory: "1GiB",
    region: "us-central1"
  },
  async request => {
    const { gameId, userInput, phase, selectedModel } = request.data;
    if (!gameId || !userInput) {
      throw new HttpsError("invalid-argument", "Request must have 'gameId' and 'userInput'.");
    }
    try {
      const gameRef = db.collection("games").doc(gameId);
      const gameSnap = await gameRef.get();
      if (!gameSnap.exists) throw new HttpsError("not-found", `Game not found with id ${gameId}`);
      const gameData = gameSnap.data() as { state: GameState; log: LogEntry[] };
      const currentState = ensureSceneState(gameData.state);
      const history = gameData.log || [];
      return await generateNextTurn(userInput, currentState, history, phase, selectedModel);
    } catch (error: any) {
      console.error("Error in playTurn:", error);
      if (error instanceof HttpsError) throw error;
      throw new HttpsError("internal", "An unexpected error occurred in playTurn.", {
        errorMessage: error.message
      });
    }
  }
);

export const verifyAdminPanelPassword = onCall(
  {
    secrets: [ADMIN_PANEL_PASSWORD],
    timeoutSeconds: 30,
    memory: "256MiB",
    region: "us-central1"
  },
  async request => {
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

export const queryDirector = onCall(
  {
    secrets: [GEMINI_API_KEY],
    timeoutSeconds: 60,
    memory: "256MiB",
    region: "us-central1"
  },
  async request => {
    const { gameId, query, selectedModel } = request.data;
    if (!gameId || !query) throw new HttpsError("invalid-argument", "Missing gameId or query.");
    const gameRef = db.collection("games").doc(gameId);
    const snap = await gameRef.get();
    if (!snap.exists) throw new HttpsError("not-found", "Game not found.");
    const gameState = ensureSceneState(snap.data()!.state as GameState);
    const apiKey = GEMINI_API_KEY.value();
    if (!apiKey) throw new HttpsError("internal", "Server API key not configured.");
    const ai = new GoogleGenAI({ apiKey });
    const modelId = selectedModel || "gemini-3-flash-preview";
    const prompt = `
    ROLE: AI Game Director Debugger.
    CURRENT GAME STATE:
    ${JSON.stringify(buildCompactStateSnapshot(gameState), null, 2)}
    USER QUERY: "${query}"
    INSTRUCTIONS:
    - Analyze the state and query.
    - Explain technical cause/effect.
    - Flag inconsistencies.
    - Keep it concise.
    `;
    const result = await ai.models.generateContent({
      model: modelId,
      contents: prompt,
      config: { temperature: 0.2 }
    });
    return { text: result.text || "No response." };
  }
);
