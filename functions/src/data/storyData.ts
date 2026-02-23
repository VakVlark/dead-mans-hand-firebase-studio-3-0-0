import { Chapter } from "../types.js";

export const STORY_CHAPTERS: Chapter[] = [
  {
    id: "chapter-intro",
    title: "The Awakening",
    setting: "Room 204, Starlight Motel, 1972. Bathtub. Pink water. Flickering neon through blinds.",
    checkpoints: [
      {
        id: "intro-scene-1",
        title: "01:00 AM - Awakening",
        distance: "immediate",
        sceneSetting:
          "Cold water, clothed body, King of Spades in hand, memory gone. Pain is present but not yet identified. YOU MUST MENTION A PAIN COMING FROM THE GENERAL AREA OF YOUR WOUND",
        objective: "The protagonist understands the pain is serious and chooses to inspect it.",
        advanceCondition: "Advance only when the player explicitly examines the injury.",
        pacingRules: { minTurns: 1, noRush: true },
        requiredCanon: [
          "Amnesia is active.",
          "Do not reveal exact injury until explicit inspect action.",
          "Tone stays disoriented but playable."
        ],
        optionalBeats: [
          { id: "intro-drip", tags: ["stagnation"], beat: "[optional] Faucet drip becomes a metronome for panic." },
          { id: "intro-card", tags: ["inspect"], beat: "[optional] The King card feels too deliberate to be random." }
        ]
      },
      {
        id: "intro-scene-2",
        title: "Triage",
        distance: "immediate",
        sceneSetting:
          "The wound is now known. A dirty towel hangs nearby. Tub edge is slick. Standing is effort.",
        objective: "Get out and stabilize the wound with available material.",
        advanceCondition: "Advance only when player exits the tub and treats the wound.",
        pacingRules: { minTurns: 1, noRush: true },
        requiredCanon: [
          "Towel is visible and usable.",
          "Do not punish tutorial exploration with extra damage.",
          "Successful wound stabilization grants +20 Health Recovery."
        ],
        optionalBeats: [
          { id: "intro-slip", tags: ["low_health"], beat: "[optional] A near-slip at the tub lip reminds them how weak they are." },
          { id: "intro-mirror", tags: ["inspect"], beat: "[optional] Mirror reflection lands as unfamiliar and unnerving." }
        ]
      },
      {
        id: "intro-scene-3",
        title: "The Spinning Room",
        distance: "immediate",
        sceneSetting:
          "Bleeding has slowed but focus is wrecked. Room tilts. Bed is the only sane option.",
        objective: "Player chooses to rest and stabilize focus.",
        advanceCondition: "Advance only when player lies down/rests.",
        pacingRules: { minTurns: 1, noRush: true },
        requiredCanon: [
          "Bed is visible and reachable.",
          "Rest restores +15 FOCUS.",
          "This closes tutorial and transitions into full play."
        ],
        optionalBeats: [
          { id: "intro-radio", tags: ["stagnation"], beat: "[optional] Distant radio static leaks from another room." },
          { id: "intro-neon", tags: ["tone"], beat: "[optional] Neon bleed paints the ceiling like diluted blood." }
        ]
      }
    ]
  },
  {
    id: "chapter-1",
    title: "Chapter 1: The Cold Open",
    setting:
      "Room 204, Starlight Motel. Rain hammering the glass. Old smoke, old carpet, and something wrong in the walls.",
    checkpoints: [
      {
        id: "c1-scene-1",
        title: "5 Star Experience",
        distance: "immediate",
        sceneSetting:
          "Player is upright and mobile in a wrecked motel room. There are multiple plausible hiding places for useful intel.",
        objective: "Search creatively and uncover the dossier/orders.",
        advanceCondition: "Advance only once dossier is physically found.",
        pacingRules: { minTurns: 2, noRush: true },
        requiredCanon: [
          "Dossier is hidden under desk underside.",
          "No free stat reward for simply finding dossier.",
          "Player can inspect many wrong places first."
        ],
        optionalBeats: [
          { id: "motel-complaint", tags: ["tone"], beat: "[optional] A sarcastic internal review of motel standards." },
          { id: "false-cache", tags: ["inspect"], beat: "[optional] A convincing but useless hiding spot wastes time." },
          { id: "pressure-knock", tags: ["stagnation"], beat: "[optional] A distant hallway thump adds pressure." }
        ]
      },
      {
        id: "c1-scene-2",
        title: "Wonderful Handwriting",
        distance: "immediate",
        sceneSetting:
          "Dossier is in hand. A coded cocktail napkin is attached. The room is unsafe and time is thin.",
        objective: "Use INSPECT to trigger cipher UI and solve the napkin.",
        advanceCondition: "Advance only after puzzle solved and clue decoded to BLUE NOTE JAZZ.",
        pacingRules: { minTurns: 2, noRush: true },
        requiredCanon: [
          "Cipher solution is BLUE NOTE JAZZ.",
          "Do not auto-solve in narrative.",
          "Puzzle must be interacted through UI."
        ],
        optionalBeats: [
          { id: "ink-smear", tags: ["inspect"], beat: "[optional] Rainwater has blurred one symbol, causing doubt." },
          { id: "memory-flash", tags: ["tone"], beat: "[optional] A brief flash of stage lights and applause intrudes." }
        ],
        statReq: {
          stat: "focus",
          level: 30,
          failureMsg:
            "TOO SCATTERED. The symbols swim before your eyes. You cannot focus enough to decipher this yet. MUST MENTION IN BRACKETS AT END (30 Focus Required)"
        },
        puzzleConfig: {
          type: "CIPHER",
          solution: "BLUE NOTE JAZZ",
          context: "A cocktail napkin with jagged charcoal letters. It is gibberish... unless there is a pattern."
        }
      },
      {
        id: "c1-scene-3",
        title: "Knock Knock",
        distance: "immediate",
        sceneSetting:
          "Door starts breaking under heavy kicks. Player knows destination but is still trapped in room.",
        objective: "Escape the room without fighting the intruders.",
        advanceCondition: "Advance only when player physically exits via viable route.",
        pacingRules: { minTurns: 2, noRush: true },
        requiredCanon: [
          "Intruders are Cleaners.",
          "Direct fight attempts should fail or be redirected.",
          "Window/fire escape path is valid when discovered."
        ],
        optionalBeats: [
          { id: "door-splinter", tags: ["stagnation"], beat: "[optional] Frame sheds splinters as each kick lands." },
          { id: "bad-heroism", tags: ["low_health"], beat: "[optional] Body vetoes cinematic hero moves." }
        ],
        statReq: {
          stat: "health",
          level: 30,
          failureMsg:
            "TOO WEAK. Attempts to open the window fail due to shaking hands/blood loss. Player must heal/rest briefly first. MUST MENTION IN BRACKETS AT END (30 Health Required)"
        }
      },
      {
        id: "c1-scene-4",
        title: "The City",
        distance: "far",
        sceneSetting:
          "Escaped into rain-soaked city streets. Neon reflections, no safe route, and no certainty except one clue: BLUE NOTE JAZZ.",
        objective: "Choose and complete a believable route to Blue Note Jazz Club.",
        advanceCondition: "Advance only when player is physically at Blue Note entrance.",
        pacingRules: { minTurns: 2, noRush: true },
        requiredCanon: [
          "Do not force destination verbally; let player infer from clue.",
          "Cross-town travel needs transport logic.",
          "Low health should color transit hardship."
        ],
        optionalBeats: [
          { id: "cab-haggle", tags: ["social"], beat: "[optional] Cab fare argument becomes a short noir comedy beat." },
          { id: "storm-surge", tags: ["stagnation"], beat: "[optional] Rain spikes and visibility drops to almost nothing." }
        ]
      }
    ]
  },
  {
    id: "chapter-2",
    title: "Chapter 2: The Blue Note",
    setting:
      "Blue Note Jazz Club, underground and smoky. Quiet hostility, careful money, and everyone pretending not to watch.",
    checkpoints: [
      {
        id: "c2-scene-0",
        title: "The Velvet Rope",
        distance: "far",
        sceneSetting:
          "At the club entrance, a style-obsessed bouncer blocks the stairs and judges everything.",
        objective: "Gain physical entry through any credible method.",
        advanceCondition: "Advance only once player is inside the club.",
        pacingRules: { minTurns: 2, noRush: true },
        requiredCanon: [
          "Bouncer is aesthetic, not conspiracy-aware.",
          "Bribe, cover story, distraction, or bypass can work.",
          "Do not advance on mere agreement; entry must happen."
        ],
        optionalBeats: [
          { id: "dress-code", tags: ["social"], beat: "[optional] Bouncer offers an insult framed as fashion advice." },
          { id: "line-gossip", tags: ["stagnation"], beat: "[optional] Someone in line gives bad, confident advice." }
        ]
      },
      {
        id: "c2-scene-1",
        title: "The Room",
        distance: "immediate",
        sceneSetting:
          "Inside the Blue Note, a damp, anxious man intercepts the player like an overdue business appointment.",
        objective: "Extract enough intel to be directed to the bar for the held item.",
        advanceCondition: "Advance only after he indicates something important is waiting at the bar.",
        pacingRules: { minTurns: 3, noRush: true },
        requiredCanon: [
          "NPC is Marcus Wren, name only if asked directly.",
          "He believes player is The Ghost.",
          "Scene is mistaken identity with mounting urgency."
        ],
        revealMilestones: [
          { id: "M1", rule: "He speaks as if player is expected and known." },
          { id: "M2", rule: "He implies or names The Ghost identity." },
          { id: "M3", rule: "He ties The Ghost to The King and recent death." },
          { id: "M4", rule: "He points player to item/info held at bar." },
          { id: "M5", rule: "Architect/Geneva context can land only after M4." }
        ],
        optionalBeats: [
          { id: "marcus-napkin", tags: ["social"], beat: "[optional] Marcus fumbles a drink napkin while trying to look composed." },
          { id: "band-interrupt", tags: ["stagnation"], beat: "[optional] Sax swell swallows half a sentence and forces repetition." },
          { id: "wrong-name", tags: ["tone"], beat: "[optional] Marcus briefly uses a title for player that sounds ceremonial." }
        ]
      },
      {
        id: "c2-scene-2",
        title: "The Highball",
        distance: "immediate",
        sceneSetting:
          "At the bar, a theatrical bartender with perfect timing tests allegiance before releasing a key marked NOIR-1.",
        objective: "Pass loyalty test by invoking The King and receive key.",
        advanceCondition: "Advance only once key is physically slid across and acquired.",
        pacingRules: { minTurns: 3, noRush: true },
        requiredCanon: [
          "Bartender is Leonard Morrow, name only if asked.",
          "Correct allegiance answer references The King.",
          "Exchange should feel like a duel, not a transaction."
        ],
        revealMilestones: [
          { id: "L1", rule: "Leonard establishes control and pace behind the bar." },
          { id: "L2", rule: "He frames an allegiance test question." },
          { id: "L3", rule: "Player answer judged; wrong answers are deflected, not explained." },
          { id: "L4", rule: "On valid answer, key NOIR-1 is delivered as final beat." }
        ],
        optionalBeats: [
          { id: "slow-pour", tags: ["tone"], beat: "[optional] Leonard pours a drink no one asked for before answering." },
          { id: "dry-jab", tags: ["social"], beat: "[optional] Leonard comments on player's condition without sympathy." }
        ],
        statReq: {
          stat: "focus",
          level: 50,
          failureMsg:
            "UNIMPRESSED. The bartender studies the player's unfocused eyes and sets the glass down. He taps his breast pocket - something in there - and turns away. 'Come back when you can hold a thought, friend. I do not do business with the recently deceased.' He DOES NOT pose the test question. MUST MENTION IN BRACKETS AT END (50 Focus Required)"
        }
      },
      {
        id: "c2-scene-3",
        title: "Last Call",
        distance: "immediate",
        sceneSetting:
          "Key secured. Two grey-suited Cleaners enter. Bartender quietly points player through kitchen escape route.",
        objective: "Escape the club interior and reach service alley.",
        advanceCondition: "Advance only when player is outside in alley.",
        pacingRules: { minTurns: 2, noRush: true },
        requiredCanon: [
          "Cleaners are fast and professional.",
          "Kitchen path is viable but awkward and noisy.",
          "Player still carries dossier and remains target."
        ],
        optionalBeats: [
          { id: "kitchen-chaos", tags: ["stagnation"], beat: "[optional] Kitchen staff object loudly to a stranger cutting through service." },
          { id: "marcus-regret", tags: ["tone"], beat: "[optional] Marcus appears in the background realizing his choice was bad." }
        ]
      }
    ]
  },
  {
    id: "chapter-3",
    title: "Chapter 3: The Long Drive",
    setting:
      "Rain-black streets, NOIR-1 sedan, static-prone radio. Denny is emotional truth in a world of liars.",
    checkpoints: [
      {
        id: "c3-scene-0",
        title: "Somebody Else's Car",
        distance: "short",
        sceneSetting:
          "Player reaches NOIR-1 and wakes a nineteen-year-old driver, Dennis 'Denny' Holt, who expects orders from The King.",
        objective: "Earn Denny's decision to drive through real conversation and trust.",
        advanceCondition: "Advance only when Denny is driving and car is in motion.",
        pacingRules: { minTurns: 3, noRush: true },
        requiredCanon: [
          "Denny cared deeply about The King.",
          "He needs emotional processing, not one-line persuasion.",
          "Glove compartment item mention can occur, but retrieval may wait."
        ],
        revealMilestones: [
          { id: "D1", rule: "Denny confirms he expected someone from The King." },
          { id: "D2", rule: "King death information lands and Denny reacts genuinely." },
          { id: "D3", rule: "Denny asks follow-up questions before committing." },
          { id: "D4", rule: "Denny chooses to drive and physically starts moving car." }
        ],
        optionalBeats: [
          { id: "cracker-sleeve", tags: ["tone"], beat: "[optional] Empty cracker sleeve appears as tragicomic detail." },
          { id: "wiper-squeal", tags: ["stagnation"], beat: "[optional] Windshield squeal fills an awkward silence." }
        ]
      },
      {
        id: "c3-scene-1",
        title: "Static",
        distance: "immediate",
        sceneSetting:
          "Radio clears. A composed voice speaks from nowhere. Denny freezes and refuses to continue without a plan.",
        objective: "Handle both Architect radio challenge and Denny panic response.",
        advanceCondition:
          "Advance only after riddle is answered correctly and Denny restarts driving.",
        pacingRules: { minTurns: 3, noRush: true },
        requiredCanon: [
          "Voice is The Architect, initially unnamed.",
          "Riddle answer: keyboard/typewriter equivalent.",
          "Solving riddle alone does not resolve Denny's freeze."
        ],
        revealMilestones: [
          { id: "A1", rule: "Voice establishes tone before issuing challenge." },
          { id: "A2", rule: "Riddle is posed and answered." },
          { id: "A3", rule: "Denny concern is addressed with believable plan." },
          { id: "A4", rule: "Car is moving again before advance." }
        ],
        optionalBeats: [
          { id: "radio-warble", tags: ["tone"], beat: "[optional] Signal warble briefly distorts key words." },
          { id: "denny-breath", tags: ["low_focus"], beat: "[optional] Denny counts breaths out loud to steady himself." }
        ],
        statReq: {
          stat: "focus",
          level: 60,
          failureMsg:
            "STATIC OVERLOAD. The player's mind is too scattered to parse the riddle. They hear only noise and Denny explaining, for what is now the fourth time, that he is not driving anywhere right now and he would like that noted. MUST MENTION IN BRACKETS AT END (60 Focus Required)"
        }
      },
      {
        id: "c3-scene-2",
        title: "Terminal Velocity",
        distance: "far",
        sceneSetting:
          "Car runs toward tower through storm. Brake failure turns the approach into controlled disaster.",
        objective: "Discover brake failure, improvise survival, and stop near tower alive.",
        advanceCondition: "Advance only when vehicle is fully stopped and both survive.",
        pacingRules: { minTurns: 2, noRush: true },
        requiredCanon: [
          "Brake lines were cut intentionally.",
          "Denny panic is real but he remains useful.",
          "Car will not continue after crash-stop."
        ],
        optionalBeats: [
          { id: "horn-choir", tags: ["stagnation"], beat: "[optional] Continuous horn from a clipped curbside car adds chaos." },
          { id: "map-slide", tags: ["inspect"], beat: "[optional] The map skids across the dash at the worst moment." }
        ]
      }
    ]
  },
  {
    id: "chapter-4",
    title: "Chapter 4: The Architect's Office",
    setting:
      "Penthouse Tower, storm night. Architect watches remotely from Geneva. Building is mostly dark and absolutely not empty.",
    checkpoints: [
      {
        id: "c4-scene-0",
        title: "Denny Stays With The Car",
        distance: "immediate",
        sceneSetting:
          "At tower base after crash-stop, Denny wants to come but should not. This is their last meaningful exchange.",
        objective: "Complete goodbye, receive glovebox items, and proceed alone toward entrance.",
        advanceCondition: "Advance only once player is moving toward tower without Denny.",
        pacingRules: { minTurns: 2, noRush: true },
        requiredCanon: [
          "Denny must choose to stay, not be ordered flatly.",
          "King's letter and burner phone are handed over.",
          "Cracker sleeve beat occurs before departure."
        ],
        optionalBeats: [
          { id: "quiet-thanks", tags: ["tone"], beat: "[optional] Denny offers a small thank-you he cannot fully explain." },
          { id: "engine-tick", tags: ["stagnation"], beat: "[optional] Cooling engine ticks under rainfall during silence." }
        ]
      },
      {
        id: "c4-scene-1",
        title: "The Lobby",
        distance: "short",
        sceneSetting:
          "Dead elevators, amber emergency lights, wet footprints to stairwell. Threshold moment before ascent.",
        objective: "Cross lobby and commit to stairwell climb.",
        advanceCondition: "Advance only when player enters stairwell and starts climbing.",
        pacingRules: { minTurns: 2, noRush: true },
        requiredCanon: [
          "Footprints are recent and meaningful.",
          "Elevator is unusable.",
          "Stairwell is only route up."
        ],
        optionalBeats: [
          { id: "security-desk", tags: ["inspect"], beat: "[optional] Dead security desk still has a warm coffee ring." },
          { id: "echo-step", tags: ["tone"], beat: "[optional] Footsteps echo like someone one floor above is matching pace." }
        ]
      },
      {
        id: "c4-scene-2",
        title: "The Long Way Up",
        distance: "immediate",
        sceneSetting:
          "Concrete stair climb breaks at floor 20 into surveillance room: photos, maps, red strings, and player face at center.",
        objective: "Process surveillance reveal, notice KING clue, then continue to penthouse door.",
        advanceCondition: "Advance only when player leaves room and reaches penthouse level.",
        pacingRules: { minTurns: 3, noRush: true },
        requiredCanon: [
          "Tracking board targeted The Ghost and misidentified player.",
          "KING clue is meaningful for later safe combination.",
          "Player should have reaction space before climb resumes."
        ],
        optionalBeats: [
          { id: "pin-prick", tags: ["inspect"], beat: "[optional] One photo is punctured repeatedly at the eyes." },
          { id: "red-thread", tags: ["tone"], beat: "[optional] Red thread line points from player's face to tower top." }
        ]
      },
      {
        id: "c4-scene-3",
        title: "Floor 35 - The Cleaner",
        distance: "immediate",
        sceneSetting:
          "Long glass corridor. A single Cleaner steps out, patient and highly competent, then waits for your first move.",
        objective: "Get physically past floor 35 by bluff, route, or major distraction.",
        advanceCondition: "Advance only when player is past Cleaner and moving upward.",
        pacingRules: { minTurns: 3, noRush: true },
        requiredCanon: [
          "Cleaner has no confirmed visual of The Ghost.",
          "Direct physical confrontation should not be winning path.",
          "Low health makes player's cover less credible."
        ],
        revealMilestones: [
          { id: "C1", rule: "Cleaner establishes calm dominance and assessment." },
          { id: "C2", rule: "Player presents strategy: bluff, route, or distraction." },
          { id: "C3", rule: "Cleaner pressure tests strategy over multiple exchanges." },
          { id: "C4", rule: "Player gets physically beyond corridor obstacle." }
        ],
        optionalBeats: [
          { id: "office-phone", tags: ["distraction"], beat: "[optional] A nearby office phone rings at a useful moment." },
          { id: "rain-flash", tags: ["tone"], beat: "[optional] Lightning backlights Cleaner into a silhouette." }
        ],
        statReq: {
          stat: "health",
          level: 40,
          failureMsg:
            "YOUR BODY GIVES YOU AWAY BEFORE YOUR MOUTH CAN. The Cleaner's eyes go to the wound. He sees the tremor. The way you are favoring one side. A man in this profession does not get hurt like that without reason. His assessment is already forming. You need to stabilize before this confrontation. MUST MENTION IN BRACKETS AT END (40 Health Required)"
        }
      },
      {
        id: "c4-scene-4",
        title: "The Summit",
        distance: "immediate",
        sceneSetting:
          "Penthouse office, storm-lit glass, KING photo, and heavy dial safe. Architect speaks from ceiling speaker after a beat.",
        objective: "Sustain conversation with Architect, inspect safe dial, and trigger DIAL puzzle.",
        advanceCondition: "Advance only after safe dial is explicitly inspected and puzzle triggered.",
        pacingRules: { minTurns: 3, noRush: true },
        requiredCanon: [
          "Architect is remote in Geneva, watching cameras.",
          "He reveals player is not The Ghost in stages.",
          "Safe code maps KING to 11-9-14-7 but should not be handed directly."
        ],
        revealMilestones: [
          { id: "R1", rule: "Architect opens with observational line, not monologue." },
          { id: "R2", rule: "Identity mismatch (not The Ghost) is revealed gradually." },
          { id: "R3", rule: "He frames safe as performance and audience moment." },
          { id: "R4", rule: "Player inspects dial and puzzle is triggered." }
        ],
        optionalBeats: [
          { id: "speaker-click", tags: ["tone"], beat: "[optional] Microphone click precedes each Architect line." },
          { id: "glass-thunder", tags: ["stagnation"], beat: "[optional] Thunder shakes window frame during a pause." }
        ],
        statReq: {
          stat: "focus",
          level: 70,
          failureMsg:
            "SCATTERED THOUGHTS. The dial blurs. The sequence will not hold in the player's mind long enough to feel the tumblers move. From the speaker, The Architect notes that he could simply tell them the combination. He then laughs for an uncomfortably long time. MUST MENTION IN BRACKETS AT END (70 Focus Required)"
        },
        puzzleConfig: {
          type: "DIAL",
          solution: "11-9-14-7",
          context:
            "A heavy steel combination safe with a brass dial. Numbers 0 through 40 etched around the face. From the speaker near the ceiling, The Architect says nothing. He is watching."
        }
      },
      {
        id: "c4-scene-5",
        title: "The Envelope",
        distance: "immediate",
        sceneSetting:
          "Safe opens to ledgers, evidence, and a sealed envelope addressed to the player by name.",
        objective: "Deliberately take, open, and read the envelope.",
        advanceCondition: "Advance only when the player begins reading the opened envelope.",
        pacingRules: { minTurns: 2, noRush: true },
        requiredCanon: [
          "Let player linger on contents before opening envelope.",
          "Final reveal must land with emotional weight.",
          "Set advanceStory true at the reading beat."
        ],
        optionalBeats: [
          { id: "ledger-glance", tags: ["inspect"], beat: "[optional] A familiar name appears in ledger margins." },
          { id: "storm-ease", tags: ["tone"], beat: "[optional] Storm noise softens as the seal breaks." }
        ]
      }
    ]
  }
];

export const getCurrentCheckpoint = (chapterId: string, index: number) => {
  const chapter = STORY_CHAPTERS.find(c => c.id === chapterId);
  return chapter?.checkpoints[index];
};

export const getDynamicStatCap = (chapterId: string): number => {
  const index = STORY_CHAPTERS.findIndex(c => c.id === chapterId);
  if (index === -1) return 2;
  const MAX_STAT_CEILING = 20;
  const total = STORY_CHAPTERS.length;
  const progress = (index + 1) / total;
  return Math.max(2, Math.round(progress * MAX_STAT_CEILING));
};
