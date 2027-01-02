// The screenplay: what everybody calls out. Words in brackets are for the speaker and are not heard.
// Lines are short, because nobody waits for them. They are original, and they never quote another work.
import type { IdentityId } from "./identities.ts";

/** Without words. Players hear these most often, so there are several of each. */
export const CRIES = {
  strike: ["[shouting] Hah!", "[shouting] Seh!", "[shouting] Yah!", "[shouting] Teh!"],
  mighty: ["[battle cry] HYAAAH!", "[shouting] RAAAGH!"],
  cast: ["[shouting] HAAA!", "[shouting] SEYAH!"],
  hurt: ["[in pain] Agh!", "[in pain] Ugh!", "[gasping] Kah!"],
  agony: ["[screaming in pain] AAAGH!", "[in agony] GWAAH!"],
  brace: ["[straining] Nngh!", "[grunting] Hngh!"],
  hop: ["[quick effort] Hup!", "[exhales sharply] Hah!"],
  gather: ["[straining, then shouting] Hnnngh... HAAAAH!"],
  roar: ["[roaring] RRAAAAAH!"],
  fall: ["[falling, crying out] Uwaaaah!"],
  won: ["[laughing proudly] Ha ha ha!"],
  scoff: ["[scoffs] Hmph."],
} as const satisfies Record<string, readonly string[]>;
type Cry = keyof typeof CRIES;

/** The Kiln Mother is played so slowly that a person becomes a mountain. */
export const KILN: Partial<Record<Cry, readonly string[]>> = {
  strike: ["[shouting] HRAH!", "[shouting] GAAH!"], mighty: ["[roaring] GRAAAAH!"], cast: ["[roaring] HAAAAH!"], hurt: ["[in pain] Uuagh!", "[in pain] Ngaah!"], agony: ["[screaming in pain] AAAGH!"],
  gather: ["[growling] Hrrrrmmmm..."], roar: ["[roaring] RRRAAAAAAH!"], fall: ["[dying scream] Aaaaaaah..."],
};

/** What only one of them says at such a moment. */
export const LINES: Record<IdentityId, Partial<Record<Cry, string>>> = {
  bright: { mighty: "[shouting] Take this!", cast: "[shouting] Go!", roar: "[shouting] I'm not finished!", fall: "[weak] No way...", won: "[excited] Yes! I did it!", scoff: "[cheeky] Ready? Let's go!" },
  soft: { mighty: "[shouting] It ends here!", cast: "[shouting] Now!", roar: "[shouting] I won't give up!", fall: "[weak] I'm sorry...", won: "[relieved] It is over.", scoff: "[gentle] Forgive me." },
  clear: { mighty: "[shouting] Here I come!", cast: "[shouting] Take that!", roar: "[shouting] Not yet!", fall: "[weak] Not like this...", won: "[excited] Yeah! That's it!", scoff: "[confident] Come on!" },
  calm: { mighty: "[shouting] It's over!", cast: "[shouting] Strike!", roar: "[shouting] Enough!", fall: "[weak] Well fought...", won: "[calm] Too slow.", scoff: "[calm] Show me." },
  deep: { mighty: "[shouting] Fall!", cast: "[shouting] Burst!", roar: "[shouting] I still stand!", fall: "[weak] So be it...", won: "[solemn] Rest now.", scoff: "[stern] Stand aside." },
  rough: { mighty: "[shouting] Break!", cast: "[shouting] Eat this!", roar: "[shouting] Is that all?", fall: "[weak] Not bad...", won: "[laughing] Hah! Too easy!", scoff: "[menacing] You're mine." },
  smith: { mighty: "[shouting] CRUSH!", cast: "[shouting] Burn!", roar: "[furious] Now I'm angry!", fall: "[weak] My hammer...", won: "[laughing] Good work!", scoff: "[amused] Hm. Small one." },
  kiln: { roar: "[roaring] WHO WAKES ME?", fall: "[dying] The fire... sleeps..." },
};

/** What somebody says when something turns out well: a critical hit, a blow that missed them, an answer, a resonance. */
export const REACTIONS: Record<"crit" | "evade" | "counter" | "resonance", Partial<Record<IdentityId, string>>> = {
  crit: { bright: "Bullseye!", soft: "Right there!", clear: "Got you!", calm: "Precise.", deep: "A true blow!", rough: "Ha! Felt that?", smith: "That one rang!" },
  evade: { bright: "Missed me!", soft: "Not today.", clear: "Too slow!", calm: "Predictable.", deep: "You missed.", rough: "Nice try!", smith: "Ha! Missed!" },
  counter: { bright: "Right back at you!", soft: "Now me!", clear: "My turn!", calm: "An opening.", deep: "Answered!", rough: "Gotcha!", smith: "Back at you!" },
  resonance: { bright: "They're singing!", soft: "Ring together!", clear: "It resonates!", calm: "Harmony.", deep: "Hear them ring!", rough: "Now that's loud!" },
};

/** How a jutsu is called out: as an attack, as something great, or as protection. */
type Mood = "attack" | "great" | "guard";
type Called = { readonly mood: Mood; readonly by: Partial<Record<IdentityId, string>> };
const six = (mood: Mood, bright: string, soft: string, clear: string, calm: string, deep: string, rough: string): Called => ({ mood, by: { bright, soft, clear, calm, deep, rough } });

/** By the id of the action, which is never renamed or used twice. */
export const JUTSU_LINES = {
  "final-toll": six("great", "This is for everyone! Final Toll!", "Hear the bell! Final Toll!", "This ends now! Final Toll!", "Listen. Your last bell!", "One toll! One end!", "Ring this! Final Toll!"),
  // ── Weapon Arts
  quickdraw: six("attack", "Too quick for you!", "One breath!", "Quickdraw!", "Already over!", "Steel, speak!", "Blink and bleed!"),
  lacerate: six("attack", "Red ribbons!", "This will sting!", "Cut deep!", "Bleed.", "Feel the edge!", "That'll leave a mark!"),
  "crescent-rush": six("great", "Moon, dance with me!", "Crescent, guide me!", "Crescent Rush!", "The moon falls!", "Carve the night!", "Out of my way!"),
  "read-the-blade": six("guard", "Oh, I see it!", "Breathe. Watch.", "I can read you!", "Every move. Seen.", "Patience.", "Show me that swing!"),
  // ── Ninjutsu
  "first-seal": six("attack", "Tag! You're it!", "The first seal!", "First Seal!", "You are marked.", "Be bound!", "Stuck you good!"),
  "second-seal": six("attack", "And... boom!", "Second Seal, open!", "Second Seal! Break!", "Now it breaks.", "Unbind!", "Pop goes the seal!"),
  cataclysm: six("great", "Everything, at once!", "All seals, open!", "Cataclysm!", "The world ends here!", "Heaven, collapse!", "Tear it all down!"),
  "paper-ward": six("guard", "Paper beats you!", "Paper, protect me!", "Ward, up!", "Fold.", "Hold, paper wall!", "Not getting through!"),
  // ── Genjutsu
  "needle-fan": six("attack", "Pins and needles!", "Needles, fly!", "Needle Fan!", "Do not move.", "Pierce!", "Catch these!"),
  "false-step": six("guard", "Over here! No, here!", "Was I there?", "Can't catch me!", "You see nothing.", "Follow a shadow.", "Swing at nothing!"),
  "mirage-knot": six("attack", "All tied up!", "Lose your way!", "Mirage Knot!", "Sleep a while.", "Be lost!", "Feeling dizzy?"),
  "thousand-petals": six("great", "Petals, fly!", "Bloom and fall!", "Thousand Petals!", "Count the petals!", "Every petal a blade!", "Pretty, isn't it?"),
  // ── Taijutsu
  sunder: six("attack", "Crack!", "Your guard breaks!", "Breaking Palm!", "Fragile.", "Your armour fails!", "Crack like an egg!"),
  bulwark: six("guard", "Try and move me!", "I will not bend!", "Iron Body!", "Unmoved.", "I am the mountain!", "Hit me! Go on!"),
  "answering-stance": six("guard", "Your turn! Come on!", "I'm ready.", "I'll answer that!", "Strike, and learn.", "Every blow returns.", "Swing. I dare you!"),
  "mountain-fall": six("great", "Look out below!", "Fall, mountain!", "Mountain Fall!", "Bow down!", "Under the mountain!", "Flatten!"),
  // ── Fire
  "cinder-kiss": six("attack", "Hot, hot, hot!", "Kiss of cinders!", "Burn!", "A small flame.", "Ignite!", "Got a light?"),
  "kiln-breath": six("great", "Fire, roar!", "Flames, rise!", "Kiln Breath!", "Turn to ash!", "Burn to nothing!", "Time to roast!"),
  // ── Wind
  "briar-seal": six("attack", "Swish!", "Wind, whisper!", "Whisper Cut!", "You won't hear it.", "Wind, cut!", "Feel that breeze?"),
  "splitting-root": six("great", "Blow them away!", "Gale, be my blade!", "Razor Gale!", "Scatter!", "Howl, wind!", "Cut to ribbons!"),
  // ── Earth
  "pebble-omen": six("attack", "Heads up!", "Little stone, go!", "Pebble Omen!", "A warning.", "The earth knows you!", "Eat dirt!"),
  "falling-gate": six("great", "Knock, knock!", "Gate, fall!", "Falling Gate!", "The gate closes!", "Stone, answer me!", "Drop it on 'em!"),
  // ── Lightning
  "static-thread": six("attack", "Zap!", "Thread of light!", "Static Thread!", "Hold the thread.", "Spark!", "Tickles, huh?"),
  skybreak: six("great", "Light it up!", "Sky, break!", "Skybreak!", "Thunder, fall!", "Heaven's hammer!", "Feel the thunder!"),
  // ── Water
  undertow: six("attack", "Splash!", "Tide, take them!", "Undertow!", "Sink.", "Drag them under!", "Mind your feet!"),
  "drowned-moon": six("great", "Big wave coming!", "Moon, drown them!", "Drowned Moon!", "The tide returns!", "The deep takes you!", "Hold your breath!"),
  // ── Foes who can speak
  "dirty-cut": { mood: "attack", by: { rough: "Who fights fair?" } },
  "smoke-pellet": { mood: "guard", by: { rough: "Now you see me!" } },
  "raise-the-hammer": { mood: "guard", by: { smith: "Up she goes!" } },
  "anvil-drop": { mood: "great", by: { smith: "ANVIL! DROP!" } },
  "slag-plate": { mood: "guard", by: { smith: "Try to dent this!" } },
  "raking-coals": { mood: "attack", by: { kiln: "Feel my coals!" } },
  glaze: { mood: "guard", by: { kiln: "Harden!" } },
  "draw-breath": { mood: "guard", by: { kiln: "I breathe in..." } },
  "open-the-kiln": { mood: "great", by: { kiln: "OPEN!" } },
} as const satisfies Record<string, Called>;
