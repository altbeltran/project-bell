// What every sound effect should sound like, in words that ElevenLabs understands, and how many seconds it may take.
// The ids are used by the game as well (apps/web/src/audio/cues.ts). As long as an effect has no recording, the browser
// calculates it, so nothing is ever silent.

type Wish = readonly [prompt: string, seconds: number];
/** One or two sounds for each jutsu: when it starts, and when it lands. What only helps oneself never lands. */
export const JUTSU_EFFECTS = {
  "final-toll": { attack: ["fighter dives out of the darkness, enormous rushing whoosh", 0.8], impact: ["colossal explosion, deep sub bass drop, ground shaking, debris falling", 1.8] },
  quickdraw: { attack: ["katana drawn from its sheath in an instant, metallic shing and a fast whoosh", 0.7], impact: ["single razor sharp blade slice, crisp, short ring", 0.6] },
  lacerate: { attack: ["three very fast sword slashes through air", 0.8], impact: ["blade tearing cloth and cutting, wet and sharp", 0.6] },
  "crescent-rush": { attack: ["huge curved sword swing with a rising air pressure whoosh", 0.9], impact: ["massive two handed sword hit, heavy cut, metal ringing out", 1.0] },
  "read-the-blade": { attack: ["focused inhale, blade humming quietly, one clear metallic ping", 1.0] },
  "first-seal": { attack: ["paper talisman thrown, flutter and snap, small magical shimmer", 0.7], impact: ["paper talisman slapped on a target, a magic seal locks with a low hum", 0.7] },
  "second-seal": { attack: ["magic seal charging up quickly, rising hum, paper crackling", 0.8], impact: ["magic seal bursting open, compact explosion with paper shreds", 0.9] },
  cataclysm: { attack: ["many magic seals igniting one after another, rising into a roar", 1.3], impact: ["cataclysmic magical explosion, layered blasts, debris falling", 1.6] },
  "paper-ward": { attack: ["hundreds of paper sheets folding into a protective wall, magical hum", 1.1] },
  "needle-fan": { attack: ["folding fan snaps open and throws a dozen thin steel needles", 0.7], impact: ["many small needles hitting wood and cloth in quick succession", 0.6] },
  "false-step": { attack: ["ghostly airy whoosh, somebody vanishes and appears somewhere else, soft reverse reverb", 0.8] },
  "mirage-knot": { attack: ["dreamy warping shimmer that winds itself tighter, hypnotic", 1.0], impact: ["silk rope pulled into a tight knot, dull magical thump, pitch bending down", 0.7] },
  "thousand-petals": { attack: ["swirling storm of flower petals with sharp edges, airy rush", 1.1], impact: ["countless tiny cuts in a swirling wind, glassy and sharp", 1.0] },
  sunder: { attack: ["open palm strike pushed through air, burst of breath and pressure", 0.6], impact: ["bare palm hits armour, plate cracks with a deep thud", 0.8] },
  bulwark: { attack: ["body turns to iron, heavy metallic resonance, solid clank", 1.0] },
  "answering-stance": { attack: ["feet plant firmly on a wooden floor, cloth snap, low ready hum", 0.9] },
  "mountain-fall": { attack: ["heavy fighter falls from the sky, air roaring past, faster and faster", 0.9], impact: ["giant body slam into the ground, rocks burst, deep earthquake rumble", 1.6] },
  "cinder-kiss": { attack: ["small flame ignites and flies, hot breath", 0.7], impact: ["small burst of fire with glowing embers crackling", 0.8] },
  "kiln-breath": { attack: ["giant stream of fire breathed out, roaring flames rushing forward", 1.2], impact: ["explosive fire impact, flames engulf everything, crackle", 1.2] },
  "briar-seal": { attack: ["thin blade of wind slicing past very fast, whistling", 0.6], impact: ["sharp air slice, clean cut, a whisper of wind", 0.6] },
  "splitting-root": { attack: ["violent gust of wind with many air blades, rushing", 1.1], impact: ["powerful wind blast hits and shreds, air pressure boom", 1.0] },
  "pebble-omen": { attack: ["small stones lift from the ground and shoot forward", 0.7], impact: ["stones hitting hard, rock cracking", 0.7] },
  "falling-gate": { attack: ["huge stone gate grinding in the sky, heavy rumble", 1.1], impact: ["gigantic stone slab crashes down, ground impact, rubble", 1.4] },
  "static-thread": { attack: ["thin electric arc snaps forward, buzzing thread", 0.6], impact: ["short electric shock, crackle and zap", 0.6] },
  skybreak: { attack: ["electricity charging in storm clouds, rising crackle", 0.9], impact: ["lightning bolt strikes right here, thunder crack with a long low tail", 1.6] },
  undertow: { attack: ["water rushing along the ground in a strong pull", 0.9], impact: ["water splash with a deep sucking undertow", 0.9] },
  "drowned-moon": { attack: ["giant wave rising, deep water pressure building", 1.2], impact: ["huge wave crashes down, large splash, deep watery boom", 1.5] },
  // Foes
  whirl: { attack: ["big straw dummy spinning fast, creaking wood and ropes, whooshing", 1.0], impact: ["wooden beam smashes into a body, splinters", 0.8] },
  "wind-up": { attack: ["wooden mechanism wound up tight, ropes creaking under tension", 1.1] },
  "molten-bite": { attack: ["growling beast lunges with a throat full of fire", 0.7], impact: ["beast jaws snap shut with a sizzling burn", 0.7] },
  pounce: { attack: ["large hound leaps with a snarl, claws leave the gravel", 0.7], impact: ["heavy animal lands on somebody, claws and thud", 0.7] },
  "dirty-cut": { attack: ["quick low knife swipe, sand kicked up", 0.6], impact: ["short nasty knife cut", 0.5] },
  "smoke-pellet": { attack: ["small smoke bomb bursts, hissing thick smoke", 0.9] },
  "raise-the-hammer": { attack: ["giant iron hammer dragged and lifted, metal groan, heavy effort", 1.2] },
  "anvil-drop": { attack: ["giant hammer swung down through air, very heavy whoosh", 0.8], impact: ["giant hammer hits an anvil and breaks the ground, ringing metal, rock burst", 1.5] },
  "slag-plate": { attack: ["molten metal poured over armour and hardening, hiss and clank", 1.1] },
  "ember-dust": { attack: ["fluttering moth wings scatter glowing dust, soft sizzle", 0.8], impact: ["fine hot dust settles and sizzles", 0.6] },
  flashover: { attack: ["air full of dust about to ignite, rising hiss", 0.7], impact: ["sudden flash fire, dust explosion, airy whoomp", 1.0] },
  flutter: { attack: ["large papery moth wings flutter erratically", 0.8] },
  "stolen-toll": { attack: ["muffled bell rung through thick wool, eerie", 0.9], impact: ["dull muted bell tone with a static shock", 0.7] },
  "unmaking-chord": { attack: ["dissonant choir of muted bells swelling", 1.1], impact: ["dissonant chord tears apart with an electric crack", 1.1] },
  hush: { attack: ["all sound sucked away into silence, reverse whoosh", 0.9], impact: ["pressure drop, muffled thump, ears ringing", 0.7] },
  "wool-and-wax": { attack: ["thick wool wrapped tightly, wax dripping and sealing, muffled", 1.0] },
  "raking-coals": { attack: ["iron rake drags glowing coals across stone and throws them", 0.9], impact: ["burning coals scatter over somebody, sizzling", 0.8] },
  glaze: { attack: ["molten glass flows over clay and hardens, glassy creak", 1.1] },
  "draw-breath": { attack: ["colossal furnace draws in air, deep growing roar, ominous", 1.6] },
  "open-the-kiln": { attack: ["giant iron kiln door bursts open, hinges scream, inferno inside", 1.1], impact: ["inferno blast wave from a giant furnace, devastating fire explosion", 1.8] },
} as const satisfies Record<string, { attack: Wish; impact?: Wish }>;

/** One distinct sound for each pair of elements that answers another. */
export const RESONANCE_EFFECTS = {
  overtone: ["two identical bells ring together and swell into one bright overtone", 1.5],
  wildfire: ["wind whips flames into a racing wildfire, roaring spread", 1.5],
  rootbreak: ["ground splits open as a gust tears roots out, deep crack", 1.4],
  shatter: ["lightning hits a stone shield and it shatters into pieces", 1.3],
  conduction: ["electric current races through water from one body to the next, chained zaps", 1.4],
  steam: ["water hits red hot metal, violent steam burst, long hiss", 1.4],
} as const satisfies Record<string, Wish>;

/** Everything else that happens in a fight. */
export const EVENT_EFFECTS = {
  "swing-blade": ["single sword swing through air, clean whoosh, dry", 0.5], "swing-blunt": ["heavy club swing through air, low whoosh, dry", 0.6], "swing-paper": ["bundle of paper talismans swiped through air", 0.5], "swing-claw": ["quick claw swipe through air", 0.5],
  "hit-blade": ["sword cuts a body, sharp and short", 0.5], "hit-blunt": ["heavy punch on a body with cloth, short thud", 0.5], "hit-paper": ["paper talisman slaps and pops", 0.5], "hit-claw": ["claws rake across leather", 0.5],
  critical: ["devastating critical hit, deep impact with a bright metallic ring", 1.0], miss: ["weapon misses, empty fast whoosh", 0.5], dodge: ["ninja sidesteps, cloth snap and quick vanish", 0.6], guard: ["fighter raises a guard, wood and cloth, firm", 0.6], block: ["steel stops steel, bright clash", 0.7],
  counter: ["quick parry followed at once by a slash", 0.8], charge: ["spiritual energy gathers around a fighter, rising hum with wind", 1.3],
  "shield-up": ["magical protective barrier appears, warm shimmer", 0.9], "shield-break": ["magical barrier shatters like thick glass", 0.9], "poise-break": ["stance broken, huge gong hit with cracking glass", 1.3], "poise-back": ["fighter plants the feet and stands firm again", 0.6], rally: ["second wind, heavy breath in, then two great war drum hits", 1.5],
  might: ["power surges up, short fiery drum accent", 0.8], evade: ["body turns light as air, soft rising breeze", 0.8], riposte: ["blade set into position, sharp ready ring", 0.7], bleed: ["blood drips, tense and short", 0.6], burn: ["clothes catch fire, short crackle", 0.8], slow: ["time drags, pitch sinking, heavy and sticky", 0.9], sunder: ["armour plate cracks", 0.7], blind: ["sand thrown in the eyes, muffled high ringing", 0.8],
  delay: ["clock tick stumbles and falls behind", 0.7], heal: ["gentle healing energy, warm rising chimes and a breath", 1.1], warn: ["ominous war drum roll getting louder, danger", 1.3], charged: ["great power is ready, glowing bell shimmer", 1.2], toll: ["enormous anime finishing blow, deep taiko hit with a sub bass shockwave and a long rumbling tail, epic, no bell", 3.5],
  fall: ["body falls on a wooden floor", 0.9], "boss-intro": ["giant monster arrives, four huge war drums, fire roaring up", 2.5], "boss-fall": ["colossal clay giant collapses, rocks and dust, dying fire", 2.5],
  victory: ["short triumphant taiko and koto flourish", 3], defeat: ["short sorrowful koto phrase, one deep drum", 3],
} as const satisfies Record<string, Wish>;
