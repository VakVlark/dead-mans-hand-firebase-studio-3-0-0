// ============================================================
// FRONTEND STORY MAP (Safe to expose)
// Contains ONLY chapter IDs, titles, and checkpoint IDs/titles.
// NO puzzle solutions, hidden truths, trigger conditions, or game logic.
// All secrets live in functions/src/data/storyData.ts
// ============================================================

interface CheckpointInfo {
  id: string;
  title: string;
}

interface ChapterMap {
  id: string;
  title: string;
  setting: string;
  checkpoints: CheckpointInfo[];
}

export const CHAPTER_MAP: ChapterMap[] = [
  {
    id: "chapter-intro",
    title: "The Awakening",
    setting: "Room 204. Starlight Motel. 1972. Bathtub. Pink water.",
    checkpoints: [
      { id: "intro-scene-1", title: "01:00 AM - Awakening" },
      { id: "intro-scene-2", title: "Triage" },
      { id: "intro-scene-3", title: "The Spinning Room" }
    ]
  },
  {
    id: "chapter-1",
    title: "Chapter 1: The Cold Open",
    setting: "THE ENVIRONMENT IS: Room 204 of the 'Starlight Motel'. Year 1972. Night. Raining heavily. The room is in disarray. Smell of stale smoke and rot. Strict Rules: You have amnesia. The door is double locked from both inside and outside.",
    checkpoints: [
      { id: "c1-scene-1", title: "5 Star Experience" },
      { id: "c1-scene-2", title: "Wonderful Handwriting" },
      { id: "c1-scene-3", title: "Knock Knock" },
      { id: "c1-scene-4", title: "The City" }
    ]
  },
  {
    id: "chapter-2",
    title: "Chapter 2: The Blue Note",
    setting: "THE ENVIRONMENT IS: The Blue Note Jazz Club, 1972. Underground. Smoky, crowded, dark. A saxophonist plays something mournful. The clientele is hostile in the way of expensive people: quietly, and with their eyes.",
    checkpoints: [
      { id: "c2-scene-0", title: "The Velvet Rope" },
      { id: "c2-scene-1", title: "The Room" },
      { id: "c2-scene-2", title: "The Highball" },
      { id: "c2-scene-3", title: "Last Call" }
    ]
  },
  {
    id: "chapter-3",
    title: "Chapter 3: The Long Drive",
    setting: "THE ENVIRONMENT IS: A service alley, then three wet city blocks, then the interior of a 1972 black sedan (NOIR-1). The city at night. Everything wet. Denny is driving.",
    checkpoints: [
      { id: "c3-scene-0", title: "Somebody Else's Car" },
      { id: "c3-scene-1", title: "Static" },
      { id: "c3-scene-2", title: "Terminal Velocity" }
    ]
  },
  {
    id: "chapter-4",
    title: "Chapter 4: The Architect's Office",
    setting: "THE ENVIRONMENT IS: The Penthouse Tower — a brutalist skyscraper. Year 1972. A violent thunderstorm. The Architect is in Geneva. The building is not empty.",
    checkpoints: [
      { id: "c4-scene-0", title: "Denny Stays With The Car" },
      { id: "c4-scene-1", title: "The Lobby" },
      { id: "c4-scene-2", title: "The Long Way Up" },
      { id: "c4-scene-3", title: "Floor 35 — The Cleaner" },
      { id: "c4-scene-4", title: "The Summit" },
      { id: "c4-scene-5", title: "The Envelope" }
    ]
  }
];

export const getCheckpointId = (chapterId: string, index: number): string | undefined => {
  const chapter = CHAPTER_MAP.find(c => c.id === chapterId);
  return chapter?.checkpoints[index]?.id;
};

export const getCheckpointTitle = (chapterId: string, index: number): string | undefined => {
  const chapter = CHAPTER_MAP.find(c => c.id === chapterId);
  return chapter?.checkpoints[index]?.title;
};

export const getDynamicStatCap = (chapterId: string): number => {
  const index = CHAPTER_MAP.findIndex(c => c.id === chapterId);
  if (index === -1) return 2;
  const MAX_STAT_CEILING = 20;
  const total = CHAPTER_MAP.length;
  const progress = (index + 1) / total;
  return Math.max(2, Math.round(progress * MAX_STAT_CEILING));
};
