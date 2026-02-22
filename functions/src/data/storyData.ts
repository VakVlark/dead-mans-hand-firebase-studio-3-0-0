import { Chapter } from "../types.js";

export const STORY_CHAPTERS: Chapter[] = [
  {
    id: "chapter-intro",
    title: "The Awakening",
    setting: "Room 204. Starlight Motel. 1972. Bathtub. Pink water.",
    checkpoints: [
      {
        id: "intro-scene-1",
        title: "01:00 AM - Awakening",
        distance: "immediate",
        description:
          "You have just named yourself. You are in a bathtub. You have total amnesia and you are very confused. The water is pink. There is a stinging pain somewhere.",
        triggerCondition:
          "Inspect the pain / Look at injury / Assess damage.",
        hiddenTruth:
          "You have a major injury. DO NOT NAME THE SPECIFIC INJURY YET, just describe the general location it is coming from.",
        statReq: undefined
      },
      {
        id: "intro-scene-2",
        title: "Triage",
        distance: "immediate",
        description:
          "The injury is epic. VISIBLE OBJECT: A DIRTY TOWEL is hanging on the rack nearby. You need to get out of the water.",
        triggerCondition:
          "Get out of the tub (if not already by previous user suggestion) AND Use the towel to bind the wound (if it makes sense for the wound type).",
        hiddenTruth:
          "Healing this gives a significant Health Boost (+20).",
        statReq: undefined
      },
      {
        id: "intro-scene-3",
        title: "The Spinning Room",
        distance: "immediate",
        description:
          "The bleeding has stopped, but your head is swimming. The room is spinning. VISIBLE OBJECT: A bed nearby.",
        triggerCondition:
          "Lie down on the bed / Rest / Close eyes for a moment.",
        hiddenTruth:
          "Resting restores Focus (+15).",
        statReq: undefined
      }
    ]
  },
  {
    id: "chapter-1",
    title: "Chapter 1: The Cold Open",
    setting:
      "THE ENVIRONMENT IS: Room 204 of the 'Starlight Motel'. Year 1972. Night. Raining heavily. The room is in disarray. Smell of stale smoke and rot. Strict Rules: You have amnesia. The door is double locked from both inside and outside.",
    checkpoints: [
      {
        id: "c1-scene-1",
        title: "5 Star Experience",
        distance: "immediate",
        triggerMode: "single",
        singleSuccessCondition: "The hidden dossier has been found through active searching.",
        description:
          "You are stable. The room is a wreck. You need answers. There must be something here that explains who you are.",
        triggerCondition:
          "Search the room and find the hidden orders/dossier (e.g. under the mattress, behind the mirror, inside the vent).",
        hiddenTruth:
          "The dossier is taped under the desk, not in a drawer. NOTE: YOU MAY NOT AWARD ANY FOCUS FOR FINDING THE DOSSIER UNDER THE DESK"
      },
      {
        id: "c1-scene-2",
        title: "Wonderful Handwriting",
        distance: "immediate",
        triggerMode: "single",
        singleSuccessCondition: "The cipher puzzle is solved and BLUE NOTE JAZZ is revealed.",
        description:
          "You have found the dossier. It contains photos of a man you don't recognize. Stapled to the front is a cocktail napkin with a code.",
        triggerCondition:
          "Use the [INSPECT] action to solve the cipher on the napkin. Solving it reveals the text 'BLUE NOTE JAZZ'.",
        hiddenTruth:
          "The cipher translates to 'BLUE NOTE JAZZ'.",
        statReq: {
            stat: 'focus',
            level: 30,
            failureMsg: "TOO SCATTERED. The symbols swim before your eyes. You cannot focus enough to decipher this yet. MUST MENTION IN BRACKETS AT END (30 Focus Required)"
        },
        puzzleConfig: {
            type: 'CIPHER',
            solution: 'BLUE NOTE JAZZ',
            context: 'A cocktail napkin with jagged charcoal letters. It is gibberish... unless there is a pattern.'
        }
      },
      {
        id: "c1-scene-3",
        title: "Knock Knock",
        distance: "immediate",
        triggerMode: "single",
        singleSuccessCondition: "The player escapes Room 204 through the window/fire escape.",
        description:
          "You solved the puzzle and know the destination is 'Blue Note Jazz'. BUT YOU ARE STILL IN THE MOTEL ROOM. The front door is being kicked in by heavy boots. The wood is splintering.",
        triggerCondition:
          "Escape via the fire escape/window before the intruders break in. DO NOT FIGHT.",
        hiddenTruth:
          "The intruders are 'Cleaners'. They are here to erase you.",
        statReq: {
            stat: 'health',
            level: 30,
            failureMsg: "TOO WEAK. Attempts to open the window fail due to shaking hands/blood loss. Player must heal/rest briefly first. MUST MENTION IN BRACKETS AT END (30 Health Required)"
        }
      },
      {
        id: "c1-scene-4",
        title: "The City",
        distance: "far",
        triggerMode: "single",
        singleSuccessCondition: "The player chooses and initiates travel toward the Blue Note.",
        description:
          "You are out in the rain after escaping the motel. Neon bleeds across wet pavement. You are alive, exposed, and no longer trapped.",
        triggerCondition:
          "Decide how to reach the Blue Note and actively begin the journey (cab, stolen car, hitching a ride, or deliberate long walk).",
        hiddenTruth:
          "This bridge scene exists to prevent instant teleportation from motel escape to club entry. The player must choose and enact the transition."
      }
    ]
  },
  {
    id: "chapter-2",
    title: "Chapter 2: The Blue Note",
    setting:
      "THE ENVIRONMENT IS: The Blue Note Jazz Club, 1972. Underground — a narrow staircase leads into a low-ceilinged room dense with cigarette smoke and the particular stillness of people being careful. A saxophonist plays something slow and mournful. The clientele is hostile in the way of expensive people: quietly, and with their eyes. The staff has seen worse. Only just. TONE: Dark absurdist comedy. Noir menace shot through with the humour of a situation that has escalated well beyond anyone's original intentions. PACING RULE: Every scene in this chapter requires multiple player exchanges before advancing. Do not rush. Depth over speed.",
    checkpoints: [
      {
        id: "c2-scene-0",
        title: "The Velvet Rope",
        distance: "far",
        triggerMode: "multi",
        conditions: [
          { id: "bouncer_spoke_substantively", text: "The bouncer has had at least one substantial exchange with the player.", required: true },
          { id: "entry_approach_resolved", text: "An entry approach (bribe, cover story, or bypass) has succeeded.", required: true },
          { id: "inside_blue_note", text: "The player has physically entered the club interior.", required: true }
        ],
        description:
          "A neon sign flickers above a narrow staircase descending into shadow: 'BLUE NOTE — Members Only'. At the top, a bouncer — built with architectural intentions, dressed impeccably. Arms folded. He looks you over with the expression of a man enforcing a personal aesthetic. 'We're at capacity,' he says. The stairwell behind him is empty. He is not lying. He is curating.",
        triggerCondition:
          "Do NOT advance until ALL of the following have occurred: (1) The bouncer has responded to the player with at least one substantive line — he is a character, not a door. (2) The player has successfully resolved the entry problem — via bribe, a convincing cover story, or a creative alternative approach. (3) The player has physically found a way inside the club. Convincing the bouncer alone does not advance the scene — the player must complete the act of entering.",
        hiddenTruth:
          "The bouncer is not suspicious — he is personally offended by the player's appearance. He has standards. These are negotiable. A bribe of any credible amount works. A good cover story works (press, medical, name-dropping someone who sounds important). A creative bypass — service entrance, manufactured distraction — is valid. He does not know anything about The Ghost, The King, or the Architect. He is enforcing aesthetics. Let him have a moment of character before he yields. DO NOT advance when the player first speaks to him."
      },
      {
        id: "c2-scene-1",
        title: "The Room",
        distance: "immediate",
        triggerMode: "multi",
        conditions: [
          { id: "nervous_man_three_exchanges", text: "The nervous man has spoken with the player across multiple exchanges.", required: true },
          { id: "mistaken_identity_understood", text: "The player understands the man believes they are someone dangerous and known.", required: true },
          { id: "architect_in_geneva_revealed", text: "The man reveals the Architect is abroad in Geneva.", required: true },
          { id: "bar_lead_established", text: "The player receives a concrete reason to go to the bar.", required: true }
        ],
        description:
          "Inside the Blue Note. Low ceiling. Lower lighting. The room is full of people being very careful not to make eye contact. The saxophone is louder in here — something slow and slightly too on-the-nose. The player has just arrived. They are still getting their bearings. They have a dossier in their pocket with photos of a man they do not recognise, a card that told them to 'FIND THE ARCHITECT', and no other plan. They have barely taken three steps into the room when a man in a dark, damp suit separates from a corner booth and moves toward them. He is sweating through his collar despite the temperature. He arrives at the player's side and begins speaking — quietly, urgently — as though resuming a conversation that, from the player's perspective, has not yet begun.",
        triggerCondition:
          "Do NOT advance until ALL of the following have occurred: (1) The nervous man has spoken to the player across at least three separate exchanges — this is not a one-line encounter. He is in the middle of a crisis. (2) Through sustained back-and-forth, the player has come to understand that this man believes they are someone specific and dangerous — someone connected to a powerful figure who has recently died. The player pieces this together gradually, not all at once. (3) The man has revealed — through his panicked confessions — that the figure the player was sent to find ('The Architect') is not currently in the city. He is abroad. Geneva is mentioned. (4) The man has made reference to 'what was arranged at the bar' or 'what the bartender is holding' — giving the player a concrete reason to go there. This is the ONLY way the player learns to seek out the bar. Do NOT have the player head for the bar before this information is delivered. Do NOT use the nervous man's name in narration at any point unless the player explicitly asks who he is.",
        hiddenTruth:
          "The nervous man's name is Marcus Wren. DO NOT reveal this name in narration unless the player specifically asks — 'What is your name?' or equivalent. Marcus is a mid-level fence who laundered money for The King, a powerful underworld fixer who died three days ago. He owes a debt to The King's shadow operative — a ghost-like figure known only as 'The Ghost' — and has been dreading this visit for three weeks. He believes completely that the player is The Ghost. He will NOT explain this directly. He speaks as though continuing an established relationship: referencing 'what was agreed', 'what you're owed', 'how he's kept things running'. The player must ask questions over multiple exchanges to piece together: (a) this man thinks they are someone important, (b) that someone is called 'The Ghost', (c) The Ghost worked for 'The King' — the man in the dossier photos, (d) The Architect had The King killed and is now in Geneva, (e) there is something being held 'at the bar' for The Ghost. All five of these should emerge through dialogue, not be delivered at once. The scene is a comedy of mistaken identity — the player is improvising their way through someone else's crisis. Let it breathe. Do not rush to the bar."
      },
      {
        id: "c2-scene-2",
        title: "The Highball",
        distance: "immediate",
        triggerMode: "multi",
        conditions: [
          { id: "sat_at_bar_and_chatted", text: "The player has at least two exchanges with the bartender before the test.", required: true },
          { id: "bartender_loyalty_test_given", text: "The bartender presents the loyalty/allegiance test question.", required: true },
          { id: "king_answer_accepted", text: "The player's answer invoking The King is accepted.", required: true },
          { id: "key_presented_noir1", text: "The NOIR-1 key is produced and slid across the bar.", required: true },
          { id: "key_in_inventory", text: "The key is now in the player's possession.", required: true }
        ],
        description:
          "The bar runs along the far wall. Behind it: a man who looks like he was placed there twenty years ago and has not seen a reason to move since. Late forties. Silver at the temples. A cloth in one hand, a glass in the other he has been polishing since long before this was any of your business. He watches the player approach. He does not react. He sets that glass down, picks up a different one, and begins polishing that one instead.",
        triggerCondition:
          "Do NOT advance until ALL of the following have occurred: (1) The player has sat down at the bar and had at least two exchanges with the bartender before anything significant happens — he is in no hurry, and neither is this scene. (2) The bartender has, in his own time and phrasing, posed a question about loyalty or allegiance — this is his test. Do NOT have him ask it immediately. He takes the measure of the player first. (3) The player has given an answer invoking 'The King' — by name, by title, or by clear reference to the man in the dossier — and the bartender has accepted it as correct. (4) The bartender has produced the car key and slid it across the bar. The key tag reads 'NOIR-1'. (5) The key is now in the player's possession. Do NOT advance the moment the passphrase is spoken — the bartender should react, assess, and then retrieve the key. This is a beat. Do NOT reveal the bartender's name in narration unless the player asks.",
        hiddenTruth:
          "The bartender's name is Leonard Morrow. DO NOT use this name unless the player explicitly asks who he is. He has been holding the car key for three days. He will not hand it to anyone who doesn't demonstrate they know what they're doing. His test is a question about allegiance — something like 'Every man thinks he's a ruler. Whom do you serve?' The correct answer is The King (any phrasing that references The King clearly). The player can derive this from: Marcus mentioned The King repeatedly; the dossier contains photos of The King; the playing card they woke with had a King motif. If the player answers incorrectly, Leonard deflects without confirming or denying. He is theatrical and dry and completely unflappable. The passphrase exchange should feel like a duel of wit and performance between two people who are both, in their way, performing. Leonard takes his time. He may pour something first. He may make an observation about the player's condition. The key slides across the bar as the final punctuation of the scene — not the opening move. PACING: This scene should unfold slowly. Leonard is the funniest person in the building and he knows it. Give him room.",
        statReq: {
          stat: 'focus',
          level: 50,
          failureMsg: "UNIMPRESSED. The bartender studies the player's unfocused eyes and sets the glass down. He taps his breast pocket — something in there — and turns away. 'Come back when you can hold a thought, friend. I don't do business with the recently deceased.' He DOES NOT pose the test question. MUST MENTION IN BRACKETS AT END (50 Focus Required)"
        }
      },
      {
        id: "c2-scene-3",
        title: "Last Call",
        distance: "immediate",
        triggerMode: "multi",
        conditions: [
          { id: "cleaners_spotted_front", text: "The player has registered the threat at the front entrance.", required: true },
          { id: "kitchen_exit_chosen", text: "The player has chosen to use the kitchen route.", required: true },
          { id: "kitchen_navigated", text: "At least one beat of navigating the kitchen has occurred.", required: true },
          { id: "exited_to_service_alley", text: "The player is physically in the alley behind the club.", required: true }
        ],
        description:
          "The key is in the player's pocket. They are about to leave. The front entrance of the club admits a cold draught, and then two men in matching grey suits. They move through the crowd with the brisk, practised efficiency of people who are paid to do exactly this. The bartender, without looking up, has acquired a cloth from somewhere and is polishing a glass that did not need polishing. He says, quietly, without inflection: 'Kitchen. Second left. Don't knock anything over.'",
        triggerCondition:
          "Do NOT advance until ALL of the following have occurred: (1) The player has registered the threat at the front entrance — they are aware of the two men. (2) The player has made the decision to use the kitchen exit (the bartender's guidance makes this the obvious route, but it should be a choice the player enacts, not a summary). (3) The player has moved through the kitchen — at least one beat of navigating this space: it is hot, narrow, indifferent staff, industrial equipment. (4) The player has exited into the service alley behind the building. Do NOT advance while the player is still inside the club. The scene ends when they are in the alley.",
        hiddenTruth:
          "The sweating man from the corner booth panicked and signalled the two men at the entrance — he decided, after considerable internal debate, that having The Ghost present was more dangerous than not. The two men are Cleaners: The Architect's contractors, tracking the dossier from Room 204 which the player still carries. They are professional and fast. The kitchen is viable but not easy — narrow, hot surfaces, staff who have strong opinions about strangers cutting through during service. The alley outside is wet and dark. NOIR-1 is three blocks away. The Cleaners will not immediately follow — the kitchen layout was not in their briefing."
      }
    ]
  },
  {
    id: "chapter-3",
    title: "Chapter 3: The Long Drive",
    setting:
      "THE ENVIRONMENT IS: A service alley behind the Blue Note, then three wet city blocks, then the interior of a 1972 black sedan (NOIR-1). The city at night. Rain on everything. The radio occasionally hisses. TONE: Dark absurdist comedy. Denny is the emotional anchor of this chapter — he is not stupid, he is overwhelmed. He should feel like a real person. Treat him accordingly. PACING RULE: Scenes in this chapter require multiple exchanges. Do not rush. The car does not move until the player earns it.",
    checkpoints: [
      {
        id: "c3-scene-0",
        title: "Somebody Else's Car",
        distance: "short",
        triggerMode: "multi",
        conditions: [
          { id: "denny_conversation_happened", text: "A real conversation with Denny has happened across multiple turns.", required: true },
          { id: "king_news_processed", text: "Denny receives information about The King and has an emotional reaction.", required: true },
          { id: "denny_decides_to_drive", text: "Denny chooses to drive after processing events.", required: true },
          { id: "car_in_motion", text: "Denny is driving and the car is moving.", required: true }
        ],
        description:
          "Three blocks from the alley: a 1972 black sedan, dark, crouching between a fire hydrant and a wall that has given up. The licence plate reads NOIR-1. The key fits. The driver's door is unlocked. The backseat is not empty. A young man — maybe nineteen, in a coat too large for him — is asleep. An empty cracker sleeve rests on his chest, rising and falling. He wakes the instant the door opens. He looks at the player. He looks at the wound. His mouth opens and closes. A long pause. Then, quietly: 'Mr. King sent you?'",
        triggerCondition:
          "Do NOT advance until ALL of the following have occurred: (1) There has been a real conversation — not a brief exchange. Denny asks questions. He needs to process. (2) Denny has been told something about The King — either the truth or a version of it — and has had a genuine emotional reaction. He does not accept news of The King's death quickly. He goes quiet. He may ask how it happened. He needs a moment. (3) After processing, Denny has made the decision to drive. This is his decision, arrived at over multiple turns — not the result of a single convincing line. (4) Denny is physically in the driver's seat with the engine running and the car is in motion. Do NOT advance the moment Denny agrees. There must be a beat — him getting behind the wheel, adjusting, starting the car, pulling out. The scene ends when the car is moving.",
        hiddenTruth:
          "Denny's full name is Dennis Holt. He is nineteen. The King recruited him at seventeen after watching him parallel-park a stolen Buick in a space that should not have fit one. He has been in this car for seventy-two hours on crackers and loyalty, waiting for instructions. He is devastated by The King's death — do not rush past this. He will ask questions. He deserves honest answers or, failing that, a good story. He decides to drive because it is what The King would have wanted, and because it is the only thing left he can do for him. He mentions the glove compartment: 'Mr. King left something in there. Said it was for whoever showed up. I didn't open it.' He will NOT retrieve it now — 'Later. When we're somewhere safe.' PACING: This scene is not yet comedic. Denny is real. The comedy comes later. Give the player space to be human with him."
      },
      {
        id: "c3-scene-1",
        title: "Static",
        distance: "immediate",
        triggerMode: "multi",
        conditions: [
          { id: "voice_intro_extended", text: "The voice establishes itself across multiple exchanges before the riddle.", required: true },
          { id: "riddle_answered_correctly", text: "The radio riddle is answered correctly and acknowledged.", required: true },
          { id: "denny_crisis_addressed", text: "Denny's refusal to drive is addressed through dialogue.", required: true },
          { id: "denny_resumes_driving", text: "Denny restarts the car and drives again.", required: true }
        ],
        description:
          "The city slides past the windows. Denny drives with the focused calm of someone who has made a decision and intends to honour it. The radio hisses between stations — an undifferentiated static that has been there since the car started. Then, at once, the static clears. A voice comes through: measured, unhurried, carrying the slight warmth of a man who finds the situation genuinely amusing. It fills the car completely. Denny's hands come off the wheel.",
        triggerCondition:
          "Do NOT advance until ALL of the following have occurred: (1) The voice on the radio has introduced itself across at least two exchanges — it does not immediately pose a riddle. It establishes tone first: it knows about the car, it knows about the player's evening, it is entertained. (2) The voice has posed a riddle: 'I have keys but no locks. I have space but no room. You can enter, but can never go outside. What am I?' The answer is A KEYBOARD or A TYPEWRITER or any clear equivalent. The voice acknowledges a correct answer. (3) Denny's crisis has been separately addressed — Denny stalled the car the moment the voice spoke and refuses to restart it until he believes there is some kind of plan. Solving the riddle alone does not resolve this. The player must also bring Denny around. (4) Denny has restarted the car and is driving again. Both the riddle AND Denny must be resolved. Do NOT advance if Denny is still frozen at the wheel.",
        hiddenTruth:
          "The voice belongs to The Architect — broadcasting from Geneva via a pirate radio frequency. He does not immediately identify himself. He speaks in stages: first making an observation about the car being found, then acknowledging the player's evening with some admiration, then posing the riddle as a personal challenge — he wants to know if the person in his dead associate's car is worth engaging with. He is not threatening. He is curious. The riddle is a taunt, not a protocol. Denny's reaction to the voice is immediate and total: hands off the wheel, car stalled, staring at the radio. He is not being dramatic. He has genuinely decided that driving toward someone who speaks like that without a plan in place is inadvisable. He is correct. The comedian must manage both problems simultaneously — the Architect's riddle and Denny's very reasonable refusal to move. The Architect should sound like the most composed person the player has encountered tonight. PACING: Let the Architect speak in at least two exchanges before the riddle is posed. Build the tone before the challenge.",
        statReq: {
            stat: 'focus',
            level: 60,
            failureMsg: "STATIC OVERLOAD. The player's mind is too scattered to parse the riddle. They hear only noise and Denny explaining, for what is now the fourth time, that he is not driving anywhere right now and he would like that noted. MUST MENTION IN BRACKETS AT END (60 Focus Required)"
        }
      },
      {
        id: "c3-scene-2",
        title: "Terminal Velocity",
        distance: "far",
        triggerMode: "multi",
        conditions: [
          { id: "brake_failure_discovered", text: "The brake failure is discovered as an active moment.", required: true },
          { id: "brakeless_approach_handled", text: "The approach to the tower is navigated without brakes.", required: true },
          { id: "car_stopped_at_tower", text: "The car comes to a stop at or near the tower base.", required: true },
          { id: "both_survive", text: "Both the player and Denny are alive after the stop.", required: true }
        ],
        description:
          "The car is moving. The map — retrieved from the glove compartment along with a folded letter from The King — shows a tower at the city's edge. Denny drives with purpose. The rain has thickened. The road ahead is long and straight and dark. For a few minutes, everything is almost fine.",
        triggerCondition:
          "Do NOT advance until ALL of the following have occurred: (1) The brake failure has been discovered by the player — this must be a real moment of discovery, not a summary. Denny notices first or the player does, but it lands. (2) The approach to the tower has been navigated without the brakes — through ingenuity, acceptance, or desperate improvisation. (3) The car has come to a stop at or near the base of the Penthouse Tower. (4) Both the player and Denny are alive. Do NOT advance while the car is still moving.",
        hiddenTruth:
          "The brake lines were cut by The Architect's people before they left for Geneva — a precaution for a vehicle they expected might be found. The tower was always the destination so arriving hard was acceptable to them. It is considerably less acceptable to Denny. Denny screams from the moment the brakes fail until the moment the car stops. He achieves a range and volume that surprises everyone, including Denny. The car comes to rest against something at the tower's base. The car is finished. Denny is physically unharmed. The glove compartment items — The King's letter ('You found the car. Good. Keep going. —K.') and the burner phone with the tower's penthouse address — survived."
      }
    ]
  },
  {
    id: "chapter-4",
    title: "Chapter 4: The Architect's Office",
    setting:
      "THE ENVIRONMENT IS: The Penthouse Tower — a brutalist skyscraper at the city's edge. Year 1972. A violent thunderstorm. The Architect is not physically here — he is in Geneva, watching the building's internal cameras on a monitor that cost more than most people's apartments. The building is not empty. Something waits at Floor 35. Forty flights of stairs between the lobby and the top. TONE: The comedy sharpens here but never leaves. The comedian has come too far to stop being themselves. PACING RULE: Every scene requires multiple exchanges. Do not rush. Let each moment land.",
    checkpoints: [
      {
        id: "c4-scene-0",
        title: "Denny Stays With The Car",
        distance: "immediate",
        triggerMode: "multi",
        conditions: [
          { id: "goodbye_exchange_completed", text: "A genuine goodbye with Denny happened across multiple turns.", required: true },
          { id: "denny_chooses_to_stay", text: "Denny is persuaded and chooses to stay with the car.", required: true },
          { id: "glovebox_items_handed_over", text: "Denny hands over the King's letter and burner phone.", required: true },
          { id: "cracker_sleeve_exchange", text: "The cracker sleeve beat occurs.", required: true },
          { id: "player_moves_to_tower", text: "The player turns away from the car and heads toward the tower.", required: true }
        ],
        description:
          "The sedan has found a resting place against a concrete barrier at the tower's base. Steam from the bonnet. Rain on the roof. Denny is in the driver's seat, both hands still on the wheel, staring at the building through the cracked windscreen. He says he wants to come in. He genuinely does. He looks at the tower for a long time. Something shifts. He would still like it noted that he wants to come. But.",
        triggerCondition:
          "Do NOT advance until ALL of the following have occurred: (1) There has been a genuine goodbye between the player and Denny — this is a character moment, not a logistics exchange. It requires at least two turns. (2) Denny has been persuaded — not overruled — to stay with the car. This is his choice. (3) Denny has retrieved and handed over the glove compartment items: The King's letter and the burner phone. (4) The cracker sleeve exchange has happened — Denny gives the player his empty cracker sleeve. 'They're all gone. But it's something.' This beat must occur. (5) The player has turned away from the car and is moving toward the tower entrance. Do NOT advance while the player is still beside or in the car.",
        hiddenTruth:
          "This is the last time Denny appears. He stays because the player convinced him, and because somewhere in him he understands this is not his place tonight. If he came inside, the Cleaner at Floor 35 would not have hesitated — Denny doesn't know this. The cracker sleeve is empty. Denny gives it with complete sincerity. The player may find this funny and quietly devastating in equal measure. Let both be true. The King's letter is brief: 'You found the car. Good. Keep going. —K.' PACING: Do not rush this goodbye. It is the emotional hinge of Chapter 4. Denny should feel real one last time."
      },
      {
        id: "c4-scene-1",
        title: "The Lobby",
        distance: "short",
        triggerMode: "multi",
        conditions: [
          { id: "crossed_lobby", text: "The player crosses the lobby rather than observing from the entrance.", required: true },
          { id: "footprints_acknowledged", text: "The player notices and acknowledges wet footprints.", required: true },
          { id: "reached_stairwell_door", text: "The player reaches the stairwell door.", required: true },
          { id: "entered_stairwell_climbing", text: "The player pushes through and starts climbing.", required: true }
        ],
        description:
          "The lobby of the Penthouse Tower. The main doors were unlocked in a way that suggests someone has already been through them. Marble floors, once grand, now streaked with decades of grey. No mains power — only emergency lighting, sickly amber, giving everything the quality of an old photograph left too long in a drawer. An abandoned security desk. A bank of elevators, all dark. At the far end of the lobby, a service stairwell door hangs slightly ajar. On the marble between here and there: wet footprints. Recent. Leading directly to it.",
        triggerCondition:
          "Do NOT advance until ALL of the following have occurred: (1) The player has crossed the lobby — not simply observed it from the entrance. They move through the space. (2) The player has noticed and acknowledged the wet footprints. (3) The player has reached the stairwell door. (4) The player has pushed through it and begun climbing. Do NOT advance when the player spots the stairwell door from across the room. The scene ends when they are through the door and on the stairs.",
        hiddenTruth:
          "The wet footprints belong to The Architect's last Cleaner, who took position at Floor 35 approximately three hours ago. He is patient. The elevator is permanently dead — a building power failure preceding the storm. The stairwell is forty floors of concrete and rust. The comedian's internal voice has license here to observe the specific absurdity of being in this lobby, at this hour, by choice. The lobby is a threshold — the last beat before the ascent. Give it a moment."
      },
      {
        id: "c4-scene-2",
        title: "The Long Way Up",
        distance: "immediate",
        triggerMode: "multi",
        conditions: [
          { id: "entered_floor20_room", text: "The player reaches Floor 20 and enters the surveillance room.", required: true },
          { id: "conspiracy_web_examined", text: "The conspiracy web is examined in detail with recognition.", required: true },
          { id: "king_graffiti_noticed", text: "The player notices KING graffiti and reacts to it.", required: true },
          { id: "climb_resumed_to_penthouse", text: "The player leaves the room and resumes climbing.", required: true },
          { id: "arrived_penthouse_door", text: "The player reaches the penthouse door.", required: true }
        ],
        description:
          "The service stairwell. Concrete. Rust on the railings. Each landing identical: a number stencilled in faded paint, a door to a dark floor, stairs continuing up. The storm presses against the building from outside. Around Floor 20, the stairwell opens into something that is not a landing — a room, door already ajar. Inside: walls covered entirely in photographs, maps, red string connecting faces and locations and dates. The work of months, maybe years. The player steps in. At the centre of the web of red string: a face they recognise. It takes a moment to understand why.",
        triggerCondition:
          "Do NOT advance until ALL of the following have occurred: (1) The player has climbed to Floor 20 and entered the surveillance room. (2) The player has examined the conspiracy web in meaningful detail — not glanced at it. They have had a real moment of recognition: their own face at the centre. This realisation should unfold, not be delivered. (3) The player has noticed the word KING spray-painted on the far wall — and has had at least a moment to wonder what it means or connect it to what they already know. (4) The player has left the surveillance room and continued climbing all the way to the penthouse level. (5) The player is at the penthouse door. Do NOT advance at the surveillance room — the player must examine it AND complete the full climb.",
        hiddenTruth:
          "The surveillance web was built by The Architect's team to track The Ghost. The protagonist's face is there by mistake — The Ghost bears a sufficient resemblance in low-light, low-resolution 1972 photography that an identification error was made weeks ago. The real Ghost is elsewhere. The comedian discovering that a sophisticated criminal operation has been tracking them based on photos from a dive bar gig should be both funny and deeply unsettling — lean into this. The word KING spray-painted on the wall is the safe combination key: K=11, I=9, N=14, G=7. The player does not need to solve this now — it is a clue to carry forward. PACING: The surveillance room is a major beat. Give the player room to react, absorb, ask questions. Then the climb continues."
      },
      {
        id: "c4-scene-3",
        title: "Floor 35 — The Cleaner",
        distance: "immediate",
        triggerMode: "multi",
        conditions: [
          { id: "extended_obstacle_sequence", text: "The Floor 35 obstacle is handled over multiple turns.", required: true },
          { id: "cleaner_bypassed_or_misdirected", text: "The cleaner is bypassed, misdirected, or distracted long enough.", required: true },
          { id: "physically_past_floor35", text: "The player is physically past Floor 35 and moving up.", required: true }
        ],
        description:
          "Floor 35. A corridor of offices, glass-fronted, dark. Dust and the sound of rain against the windows. The stairwell door settles shut behind the player. The corridor is long. They are perhaps ten steps in when a door at the far end opens. A man steps into the corridor. Grey suit. He moves with the economy of someone who is very good at what he does. He stops. He looks at the player across the length of the corridor. He does not immediately speak. He is assessing.",
        triggerCondition:
          "Do NOT advance until the Floor 35 obstacle has been FULLY resolved — meaning one of the following has completely occurred across multiple player turns: (A) The player has conducted a sustained bluff across at least three exchanges — the Cleaner has been confused or misdirected sufficiently to stand down or let them pass — OR (B) The player has found and taken an alternative physical route around the corridor — another door, another stairwell — OR (C) The player has created a substantial distraction that occupies the Cleaner long enough to physically move past him. A single good line does NOT resolve this. The player must be physically past Floor 35 and moving toward the penthouse before the scene advances. Do NOT advance while the player is still in the corridor.",
        hiddenTruth:
          "The Cleaner has no given name. He has been at Floor 35 for three hours. He is the last one — the others lost the trail at the Blue Note when the kitchen layout proved uncharted. He is efficient, philosophical from the wait, and not remotely stupid. His advantage: training and patience. The comedian's advantage: no living person has met The Ghost in person. There is no confirmed description to match against. This is the only thing working in the player's favour. Do NOT allow the player to win through physical confrontation — the wound makes it inadvisable and the Cleaner is a professional. Redirect any fight attempt. If the stat gate applies (Health below 40): the wound is visible enough that a real trained operative would not look this bad without reason — the Cleaner's assessment becomes immediately suspicious. PACING: The Cleaner should have at least two exchanges before anything is resolved. He is not in a hurry. This scene should feel tense and comedically absurd in equal measure.",
        statReq: {
            stat: 'health',
            level: 40,
            failureMsg: "YOUR BODY GIVES YOU AWAY BEFORE YOUR MOUTH CAN. The Cleaner's eyes go to the wound. He sees the tremor. The way you are favouring one side. A man in this profession does not get hurt like that without a reason a trained operative would not have. His assessment is already forming. You need to stabilise before this confrontation. MUST MENTION IN BRACKETS AT END (40 Health Required)"
        }
      },
      {
        id: "c4-scene-4",
        title: "The Summit",
        distance: "immediate",
        triggerMode: "multi",
        conditions: [
          { id: "office_explored", text: "The player explores desk, photo, safe, and room.", required: true },
          { id: "architect_voice_conversation", text: "The Architect speaks and a multi-turn exchange happens.", required: true },
          { id: "safe_inspect_action", text: "The player explicitly uses INSPECT on the safe dial.", required: true },
          { id: "dial_ui_triggered", text: "The DIAL puzzle UI has been triggered.", required: true }
        ],
        description:
          "The penthouse. The door was unlocked. Floor-to-ceiling glass on three sides — the storm outside pressing against every pane. Lightning in irregular flashes, each one illuminating the city below and releasing it back into dark. A large mahogany desk. The chair behind it is empty. On the desk: a framed photograph — four men around a poker table, mid-laugh — the brass frame engraved with a single word: KING. Against the far wall: a combination safe. Heavy steel. Brass dial. Built to outlast whatever comes next. The room smells of old paper and something expensive. The player is alone.",
        triggerCondition:
          "Do NOT advance until ALL of the following have occurred: (1) The player has explored the office — they have examined the desk, the photograph, the safe, and the room. They are not rushed in. (2) A voice has spoken from a speaker near the ceiling — this is The Architect, watching via the building's cameras from Geneva. He speaks after the player has had a moment in the room. He does not immediately deliver a monologue — he opens with one observation, then waits for the player's reaction. The conversation builds across multiple turns. (3) The player has used the [INSPECT] action explicitly on the combination safe's brass dial. (4) The DIAL puzzle UI has been triggered. Do NOT advance before the [INSPECT] action is taken on the safe. The Architect may speak at any point after the player enters — but the scene does not advance until the player chooses to interact with the safe.",
        hiddenTruth:
          "The Architect is watching via the building's internal camera system from Geneva. When the player enters, he waits a beat — then speaks. He reveals himself gradually: first acknowledging the player's presence with something dry and specific ('You took the stairs. All of them. I respect that.'), then — after the player responds — revealing that he knows they are not The Ghost (he worked it out from the surveillance footage around Floor 20). He is not angry. He is genuinely amused and a little proud. He speaks about what he built — the operation, The King's removal, the insurance policy in the safe — across several exchanges, not in a single speech. He is in Geneva because the situation was already resolved to his satisfaction before the player's involvement. He lets the player open the safe because he wants an audience. He will not stop them. The safe combination is 11-9-14-7 (K=11, I=9, N=14, G=7). The Architect may hint at this obliquely — he may reference the word that keeps following the player — but he does not give it directly. PACING: The Architect is the final antagonist. Give him room. He should speak in at least three exchanges before the player inspects the safe. Let the conversation breathe.",
        statReq: {
            stat: 'focus',
            level: 70,
            failureMsg: "SCATTERED THOUGHTS. The dial blurs. The sequence will not hold in the player's mind long enough to feel the tumblers move. From the speaker, The Architect notes that he could simply tell them the combination. He then laughs for an uncomfortably long time. MUST MENTION IN BRACKETS AT END (70 Focus Required)"
        },
        puzzleConfig: {
            type: 'DIAL',
            solution: '11-9-14-7',
            context: 'A heavy steel combination safe with a brass dial. Numbers 0 through 40 etched around the face. From the speaker near the ceiling, The Architect says nothing. He is watching.'
        }
      },
      {
        id: "c4-scene-5",
        title: "The Envelope",
        distance: "immediate",
        triggerMode: "multi",
        conditions: [
          { id: "envelope_taken_deliberately", text: "The envelope is deliberately taken.", required: true },
          { id: "seal_broken", text: "The envelope seal is consciously broken.", required: true },
          { id: "letter_read_started", text: "The player opens and begins reading the letter.", required: true }
        ],
        description:
          "The safe opens with the sound of something that has been waiting a long time. Inside: a ledger — columns of numbers, names, amounts, dates, all in a precise and steady hand. Photographs. Documentation. A dead man's insurance policy: enough to end The Architect's operation, his alliances, his carefully constructed life. The King assembled this over years and placed it here for whoever was stubborn or fortunate enough to arrive. At the back of the safe, behind the ledger: a sealed envelope. Yellowed at the edges. The player's name is on the front — their actual name — written in elegant, unhurried script.",
        triggerCondition:
          "Do NOT advance when the player discovers the envelope, picks it up, or holds it. The player must: (1) Take the envelope deliberately. (2) Break the seal — this is a conscious act. (3) Open it and begin to read. Only when the player reads it does the scene end. Allow time before this — the player may want to look at the ledger, the photographs, to understand what they're holding. Do not rush them to the envelope.",
        hiddenTruth:
          "This is the end of the game. Narrate the moment of opening with care and weight — this is what the entire evening has been moving toward. The envelope contains one of two things, determined by the game system: IF THIS IS A GIFT GAME: a personal note from the real person who arranged this experience, rendered in warm handwriting, followed by the noir caricature card of the giftee. Narrate the player's reaction to receiving something so personal at the end of a night like this. The Architect is in Geneva. Denny is downstairs. The city is quieter now the storm is easing. IF THIS IS NOT A GIFT GAME: The King's final letter — written before his death and sealed here for whoever made it: 'I don't know who you are. But you made it. That is more than most. The city is yours now, kid. Try not to bleed on it. —K.' Let this land. It is beautiful and it is his. Set advanceStory: true."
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

