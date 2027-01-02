import type { ActionDef } from "@bell/engine";
import { keyOf } from "../fx/books.ts";
import type { BookName, Key, Tone } from "../fx/books.ts";
import { dice, polar, times } from "../fx/brush.ts";
import { GREAT } from "./moves.ts";

// What every jutsu looks like. The fight says what happened, `moves.ts` says how the body moves, and this says what is seen
// around it. It is a list and nothing else, so that tests can compare any two of them.

/** The ground under somebody, the middle of their body, or the air above their head. */
export type At = "me" | "me.feet" | "me.head" | "foe" | "foe.feet" | "foe.head";
export interface Cue {
  book: BookName;
  tone?: Tone;
  at: At;
  /** Away from that place. A person is 240 tall, and x counts towards the foe. */
  x?: number; y?: number;
  /** Where it goes from there. */
  to?: readonly [at: At, x: number, y: number];
  ease?: "in" | "out";
  /** How long the way takes, if it stays there afterwards. */
  go?: number;
  /** How far it rises above the straight way. */
  arc?: number;
  /** One size, or how it grows. */
  size?: number | readonly [from: number, to: number];
  /** Seen from above, as something that lies on the ground. */
  flat?: number;
  turn?: number;
  /** Turns on the way, in whole turns. */
  spin?: number;
  /** Points where it is going. */
  aim?: boolean;
  /** Reaches from the one place to the other instead of going there. */
  stretch?: boolean;
  flip?: boolean;
  after?: number;
  /** How long it is seen. A loop needs it, everything else ends with its last frame. */
  ms?: number;
  /** Behind whoever stands there, or on the ground behind everybody. Whoever is struck has to stay visible. */
  layer?: "back" | "ground";
  /** Only one of many. Calm fights do without it. */
  more?: boolean;
}
export interface Look {
  /** While the hands form the seal. */
  cast?: readonly Cue[];
  /** On its way. `arrive` says after how many milliseconds the blow lands. */
  travel?: readonly Cue[];
  arrive?: number;
  /** When it lands. */
  hit?: readonly Cue[];
  /** Around whoever does something for themselves. */
  self?: readonly Cue[];
  /** Steps out of their own body to both sides. */
  doubles?: boolean;
}

/** The seal on the ground under whoever casts. */
const ground = (size = 0.62): Cue => ({ book: "seal", at: "me.feet", size, flat: 0.3, layer: "ground" });
const behind = (size: number, after = 0): Cue => ({ book: "burst", at: "foe", size: size * 1.3, after, layer: "back" });
const cracks: Cue = { book: "cracks", at: "foe.feet", size: 1, layer: "ground" };
const puff = (size: number, after = 0): Cue => ({ book: "dust", at: "foe.feet", size, after, more: true });

export const LOOKS: Record<string, Look> = {
  // ───────────── Edge ─────────────
  // One line, and only then the element, along the cut
  quickdraw: { hit: [{ book: "line", at: "foe", size: 0.95, flat: 0.62, turn: -0.16 }, behind(0.72, 130)] },
  lacerate: { hit: [{ book: "claws", at: "foe", size: 0.8 }, { book: "cut", at: "foe", x: 26, size: 0.62, after: 210, turn: 0.5, more: true }] },
  "crescent-rush": { hit: [{ book: "moon", at: "foe", x: 14, y: -56, size: [0.95, 1.12], layer: "back" }, { book: "sweep", at: "foe.feet", x: -60, to: ["foe.feet", 210, 0], ease: "out", ms: 420, size: [0.7, 0.95], layer: "back", after: 90 }, puff(1.2)] },
  "read-the-blade": { self: [{ book: "gleam", at: "me.feet", x: 70, y: -16, size: 0.86 }, { book: "cling", at: "me.feet", ms: 620, size: 0.9, layer: "back" }] },

  // ───────────── Weaver ─────────────
  "first-seal": {
    cast: [{ book: "seal", at: "me", x: 74, y: -14, size: 0.42 }],
    travel: times(3, (i): Cue => ({ book: "paper", at: "me", x: 70, to: ["foe", (i - 1) * 62, [14, -78, 34][i]!], arc: 60 - i * 40, ms: 250, after: i * 26, size: 0.8, spin: 1 })), arrive: 290,
    hit: [...times(3, (i): Cue => ({ book: "paper", at: "foe", x: (i - 1) * 62, y: [14, -78, 34][i]!, ms: 640, size: 0.95, turn: [-0.3, 0.12, 0.34][i]! })), behind(0.62, 90)],
  },
  "second-seal": {
    cast: [ground(), { book: "paper", at: "me", x: 84, y: -10, size: 1.1, ms: 420 }],
    travel: times(6, (i): Cue => { const [x, y] = polar((i / 6) * Math.PI * 2, 190); return { book: "paper", at: "foe", x, y, to: ["foe", x * 0.2, y * 0.2], ease: "in", ms: 300, size: 0.72, turn: (i / 6) * Math.PI * 2 + 1.57, spin: 0.25 }; }), arrive: 290,
    hit: [{ book: "seal", at: "foe", size: [1, 1.16], layer: "back" }, { book: "rise", at: "foe.feet", size: 0.95, after: 120, layer: "back" }, behind(0.85, 150)],
  },
  cataclysm: {
    cast: [ground(0.85), { book: "aura", at: "me.feet", ms: 520, size: 0.95, layer: "back" }],
    travel: [{ book: "seal", at: "foe.head", y: -96, size: [0.7, 1.35], flat: 0.34, layer: "back" }], arrive: 420,
    hit: [{ book: "rise", at: "foe.feet", size: 1.24, layer: "back" }, ...[-128, 124].map((x, i): Cue => ({ book: "rise", at: "foe.feet", x, size: 0.7, after: 110 + i * 80, flip: i === 1, layer: "back", more: true })), cracks, puff(1.4)],
  },
  // Two walls of paper grow out of the ground on both sides, and the last sheets close them behind the back
  "paper-ward": { self: [...times(8, (i): Cue => { const s = i % 2 ? 1 : -1, row = i >> 1; return { book: "paper", at: "me.feet", x: s * 40, y: 26, to: ["me.feet", s * (72 + (row % 2) * 22), -20 - row * 64], ease: "out", ms: 760 - i * 20, after: i * 28, size: 0.86, turn: s * (row - 1.5) * -0.09 }; }), ...times(3, (i): Cue => ({ book: "paper", at: "me.feet", x: (i - 1) * 46, y: 0, to: ["me.feet", (i - 1) * 46, -268 + Math.abs(i - 1) * 22], ease: "out", ms: 560, after: 200 + i * 30, size: 0.86, turn: (i - 1) * 0.2, layer: "back" }))] },

  // ───────────── Veil ─────────────
  "needle-fan": {
    travel: times(9, (i): Cue => ({ book: "needle", at: "me", x: 46, y: (i - 4) * 5, to: ["foe", 0, (i - 4) * 23], ms: 190, after: Math.abs(i - 4) * 12, aim: true, size: 0.95, arc: (4 - i) * 9, more: i % 2 === 1 })), arrive: 215,
    hit: [...times(5, (i): Cue => ({ book: "needle", at: "foe", x: -22 - (i % 2) * 16, y: (i - 2) * 38, ms: 620, turn: (i - 2) * -0.13, size: 0.95 })), { book: "clash", at: "foe", x: -20, size: 0.66 }, behind(0.5, 60)],
  },
  "false-step": { doubles: true, self: [{ book: "mist", at: "me.feet", size: 0.95 }] },
  "mirage-knot": { cast: [ground(0.5)], travel: [{ book: "mist", at: "me.feet", x: 60, to: ["foe.feet", 0, 0], ms: 560, size: [0.6, 0.9] }], arrive: 250, hit: [{ book: "knot", at: "foe.feet", size: 1 }] },
  "thousand-petals": {
    travel: times(14, (i): Cue => { const roll = dice(i + 3); return { book: "petal", at: "me", x: 40, y: roll(-50, 50), to: ["foe", roll(-70, 90), roll(-110, 90)], arc: roll(-90, 170), ms: roll(230, 330), after: roll(0, 120), size: roll(0.8, 1.25), spin: roll(-1, 1), more: i % 2 === 1 }; }), arrive: 330,
    hit: [...times(12, (i): Cue => { const [x, y] = polar((i / 12) * Math.PI * 2, 96), [tx, ty] = polar((i / 12) * Math.PI * 2 + 2.2, 176); return { book: "petal", at: "foe", x, y, to: ["foe", tx, ty * 0.8], ease: "out", ms: 620, size: 1.2 - (i % 3) * 0.2, spin: 1, more: i % 2 === 1 }; }), { book: "cut", at: "foe", size: 0.62, turn: -0.5 }, { book: "cut", at: "foe", size: 0.62, turn: 0.4, flip: true, after: 100 }, behind(0.66, 160)],
  },

  // ───────────── Warden ─────────────
  // The strength goes through and comes out at the back
  sunder: { hit: [{ book: "palm", at: "foe", x: 10, to: ["foe", 96, -8], ease: "out", ms: 600, size: [0.86, 1.1], layer: "back" }, { book: "clash", at: "foe", x: -26, size: 0.7 }, puff(1)] },
  bulwark: { self: [{ book: "bell", at: "me.feet", y: -460, to: ["me.feet", 0, 0], ease: "in", ms: 190, size: 0.94 }, { book: "bell", at: "me.feet", after: 190, ms: 560, size: [0.9, 0.96] }, { book: "cracks", at: "me.feet", after: 180, size: 0.8, layer: "ground" }, { book: "dust", at: "me.feet", after: 190, size: 1.1 }] },
  "answering-stance": { self: [{ book: "turn", at: "me", ms: 760, size: [0.55, 0.98] }] },
  "mountain-fall": { hit: [{ book: "peak", at: "foe.feet", y: 6, size: 0.98, layer: "back" }, cracks, puff(1.4), { book: "clash", at: "foe", size: 0.8 }] },

  // ───────────── Ember ─────────────
  "cinder-kiss": { cast: [ground(0.5)], travel: [{ book: "cinder", at: "me", x: 60, y: -20, to: ["foe", 0, 0], arc: 74, ms: 430, size: [0.8, 1.15] }], arrive: 430, hit: [{ book: "cling", at: "foe.feet", ms: 640, size: 1 }, behind(0.52)] },
  "kiln-breath": {
    cast: [{ book: "orb", at: "me", x: 60, y: -30, ms: 260, size: [0.3, 0.9] }],
    travel: times(3, (i): Cue => ({ book: "sweep", at: "me.feet", x: 90, to: ["foe.feet", 40 - i * 70, 0], ms: 330, after: i * 70, size: [0.45, 1 - i * 0.12] })), arrive: 330,
    hit: [{ book: "burst", at: "foe", size: 1.05, layer: "back" }, { book: "sweep", at: "foe.feet", x: -10, to: ["foe.feet", 190, 0], ease: "out", ms: 420, size: [1, 1.12], layer: "back" }],
  },

  // ───────────── Gale ─────────────
  // Nothing is seen until it is over
  "briar-seal": { cast: [{ book: "cling", at: "me.feet", ms: 300, size: 0.8, layer: "back" }], travel: [], arrive: 170, hit: [{ book: "hush", at: "foe", size: 0.92 }, { book: "cling", at: "foe.feet", ms: 620, after: 170, size: 0.95 }] },
  "splitting-root": {
    cast: [ground()],
    travel: [{ book: "rise", at: "me.feet", x: 90, to: ["foe.feet", 0, 0], go: 360, size: [0.55, 1.05] }], arrive: 360,
    hit: [...times(3, (i): Cue => ({ book: "cut", at: "foe", size: 0.92, turn: i * 2.1, after: i * 80, flip: i === 1, more: i === 2, ...(i && { layer: "back" as const }) })), behind(0.95, 200)],
  },

  // ───────────── Stone ─────────────
  "pebble-omen": {
    cast: times(7, (i): Cue => ({ book: "pebble", at: "me.feet", x: (i - 3) * 26 + 20, to: ["me", 40 + (i - 3) * 20, -60 - (i % 3) * 34], ease: "out", ms: 260, size: 0.8 + (i % 3) * 0.22 })),
    travel: times(7, (i): Cue => ({ book: "pebble", at: "me", x: 40 + (i - 3) * 20, y: -60 - (i % 3) * 34, to: ["foe", -14, (i - 3) * 24], ease: "in", ms: 210, after: i * 18, size: 0.8 + (i % 3) * 0.22 })), arrive: 270,
    hit: [...times(7, (i): Cue => ({ book: "pebble", at: "foe", x: -10, y: (i - 3) * 22, to: ["foe.feet", -90 - i * 14 + (i % 2) * 120, 10], arc: 70 + i * 8, ms: 420, size: 0.7 + (i % 3) * 0.2, spin: 1, more: i % 2 === 1 })), { book: "clash", at: "foe", x: -14, size: 0.6 }, behind(0.56, 40)],
  },
  "falling-gate": {
    cast: [ground()],
    travel: [{ book: "gate", at: "foe.feet", y: -620, to: ["foe.feet", 0, 0], ease: "in", ms: 300, size: 0.98, layer: "back" }], arrive: 300,
    hit: [{ book: "gate", at: "foe.feet", size: 1, layer: "back" }, cracks, puff(1.5), { book: "burst", at: "foe.feet", y: -30, size: 0.72, after: 280, layer: "back", more: true }],
  },

  // ───────────── Storm ─────────────
  "static-thread": { travel: [{ book: "thread", at: "me", x: 54, y: -16, to: ["foe", 0, 0], stretch: true, ms: 560, size: 0.8 }], arrive: 230, hit: [{ book: "cling", at: "foe.feet", ms: 560, size: 1 }, behind(0.5)] },
  skybreak: {
    cast: [ground()],
    travel: [{ book: "sky", at: "foe.head", y: -112, size: 1, ms: 900, layer: "back" }], arrive: 240,
    hit: [{ book: "rise", at: "foe.feet", size: 1, layer: "back" }, ...[-104, 96].map((x, i): Cue => ({ book: "rise", at: "foe.feet", x, size: 0.82, after: 130 + i * 110, flip: i === 0, layer: "back", more: true })), { book: "burst", at: "foe", size: 0.7, layer: "back" }],
  },

  // ───────────── Tide ─────────────
  undertow: { cast: [{ book: "cling", at: "me.feet", ms: 320, size: 0.85 }], travel: [{ book: "whirl", at: "foe.feet", size: [0.2, 0.9], ms: 300, layer: "ground" }], arrive: 290, hit: [{ book: "whirl", at: "foe.feet", size: [0.9, 0.98], ms: 720, layer: "ground" }, { book: "cling", at: "foe.feet", ms: 640, size: [1.15, 0.72] }] },
  "drowned-moon": { cast: [ground()], travel: [{ book: "orb", at: "me", x: 60, to: ["foe", 0, 0], arc: 90, ms: 250, size: [0.6, 1.1], aim: true }], arrive: 250, hit: [{ book: "globe", at: "foe.feet", size: 1 }, behind(0.95, 520)] },

  // ───────────── Foes ─────────────
  // Their attacks are shown by their bodies first. This is only what comes of it
  // Straw and dust are drawn into a circle that goes faster and faster
  "wind-up": { self: [{ book: "dust", at: "me.feet", x: 70, to: ["me.feet", -70, 0], size: [0.6, 1] }, { book: "dust", at: "me.feet", x: -70, to: ["me.feet", 70, 0], after: 240, size: [0.7, 1.2], flip: true, more: true }, ...times(8, (i): Cue => { const [x, y] = polar((i / 8) * Math.PI * 2, 170); return { book: "mote", at: "me", x, y: y * 0.4, to: ["me", -y * 0.7, x * 0.28], ease: "in", ms: 520, after: i * 50, size: 1.3, more: i % 2 === 1 }; })] },
  whirl: { hit: [{ book: "cut", at: "foe", size: 0.8, turn: 0.2 }, { book: "cut", at: "foe", size: 0.8, turn: 3.3, flip: true, after: 90, more: true }, puff(1.1)] },
  // Two rows of teeth that close, and what was between them glows
  "molten-bite": { hit: [{ book: "jaws", at: "foe", x: -6, y: 40, size: 0.8 }, behind(0.62, 90), { book: "cling", at: "foe.feet", ms: 560, size: 0.8, after: 140 }] },
  // Heavy, with all four paws, and no fire in it
  pounce: { hit: [{ book: "claws", at: "foe", size: 0.94, flip: true }, { book: "cracks", at: "foe.feet", size: 0.7, layer: "ground" }, puff(1.5)] },
  "dirty-cut": { hit: [{ book: "cut", at: "foe", y: 56, size: 0.72, turn: 0.5 }, { book: "sweep", at: "foe.feet", x: -50, to: ["foe.feet", 90, 0], ease: "out", ms: 380, size: [0.4, 0.62], layer: "back" }, puff(0.8)] },
  // Grey, and gone. Whoever stood there may stand somewhere else
  "smoke-pellet": { self: [{ book: "dust", at: "me.feet", size: 1.15 }, { book: "smoke", at: "me.feet", ms: 900, size: [0.7, 1.12] }] },
  // Iron is lifted out of the dust, and the ground gives way a little under the weight
  "raise-the-hammer": { self: [{ ...cracks, at: "me.feet", size: [0.5, 0.8] }, { book: "dust", at: "me.feet", x: -60, size: 0.9 }, { book: "dust", at: "me.feet", x: 60, size: 0.9, flip: true, more: true }, ...times(6, (i): Cue => ({ book: "mote", at: "me.feet", x: (i - 2.5) * 44, y: 10, to: ["me.head", (i - 2.5) * 12, -20], ease: "in", ms: 620, after: (i % 3) * 80, size: 1.3, more: i % 2 === 1 }))] },
  "anvil-drop": { hit: [{ book: "anvil", at: "foe.feet", size: 1, layer: "back" }, { ...cracks, size: 1.16 }, puff(1.7), { book: "burst", at: "foe.feet", y: -20, size: 0.7, layer: "back", after: 40, more: true }] },
  // Plates of slag come out of the ground and stand around him, one after the other
  "slag-plate": { self: [{ book: "plate", at: "me.feet", x: -58, size: 0.84, layer: "back", ms: 880 }, { book: "plate", at: "me.feet", x: 62, size: 0.94, after: 90, flip: true, ms: 800 }, { book: "dust", at: "me.feet", size: 1.2, after: 60 }] },
  // Dust from two wings: slow, wide and everywhere. It only glows until somebody lights it
  "ember-dust": {
    travel: times(16, (i): Cue => { const roll = dice(i + 61); return { book: "mote", at: "me", x: roll(20, 80), y: roll(-60, 50), to: ["foe", roll(-80, 80), roll(-110, 90)], arc: roll(-20, 90), ms: roll(320, 420), after: roll(0, 110), size: roll(0.7, 1.5), more: i % 2 === 1 }; }), arrive: 380,
    hit: [...times(8, (i): Cue => { const roll = dice(i + 91), x = roll(-86, 86); return { book: "mote", at: "foe", x, y: roll(-90, 70), to: ["foe", x + roll(-20, 20), roll(-150, -60)], ms: roll(620, 900), size: roll(0.8, 1.4), more: i % 2 === 1 }; }), { book: "cling", at: "foe.feet", ms: 560, size: 0.7 }],
  },
  // The dust that hangs there goes off, all at once and from the outside in
  flashover: {
    travel: times(8, (i): Cue => { const [x, y] = polar((i / 8) * Math.PI * 2 + 0.3, 170); return { book: "mote", at: "foe", x, y: y * 0.8, to: ["foe", 0, 0], ease: "in", ms: 300, size: 1.5, more: i % 2 === 1 }; }), arrive: 300,
    hit: [{ book: "burst", at: "foe", size: 1.42, layer: "back" }, ...times(4, (i): Cue => { const [x, y] = polar((i / 4) * Math.PI * 2 + 0.6, 104); return { book: "burst", at: "foe", x, y: y * 0.9, size: 0.5, after: 50 + i * 45, layer: "back", more: i > 1 }; }), puff(1.2, 80)],
  },
  flutter: { self: times(14, (i): Cue => { const roll = dice(i + 171), a = roll(0, Math.PI * 2), [x, y] = polar(a, roll(30, 80)), [tx, ty] = polar(a + roll(0.4, 1.8), roll(90, 190)); return { book: "mote", at: "me", x, y: y * 0.7, to: ["me", tx, ty * 0.6 + 40], ease: "out", ms: roll(560, 900), after: roll(0, 160), size: roll(0.5, 1.2), more: i % 2 === 1 }; }) },
  // A stroke on a bell that gives no sound: what comes out of it are rings, and they are broken
  "stolen-toll": { travel: times(3, (i): Cue => ({ book: "ripple", at: "me", x: 90, y: -10, to: ["foe", -10, 0], ms: 260, after: i * 60, size: [0.35, 0.95 - i * 0.12], more: i === 2 })), arrive: 260, hit: [{ book: "cling", at: "foe.feet", ms: 560, size: 0.85 }, behind(0.5)] },
  // One ring around the foe that closes, and then everything in it comes apart
  "unmaking-chord": { cast: [{ book: "ripple", at: "me.head", y: -30, size: [0.3, 1.3], ms: 420, layer: "back" }], travel: [{ book: "ripple", at: "foe", size: [2, 0.5], ms: 380, layer: "back" }, { book: "ripple", at: "foe", size: [1.6, 0.4], ms: 300, after: 80, layer: "back", more: true }], arrive: 380, hit: [behind(1.05), { book: "claws", at: "foe", size: 0.7 }, { book: "claws", at: "foe", size: 0.7, flip: true, after: 70, more: true }, cracks] },
  // Everything that sounds is drawn together, and then there is a cloth around the throat
  hush: { travel: [{ book: "ripple", at: "foe", y: -30, ms: 300, size: [1.5, 0.3], layer: "back" }], arrive: 280, hit: [{ book: "muffle", at: "foe", y: -40, ms: 860, size: [1, 0.44] }, { book: "ripple", at: "foe", y: -30, ms: 260, size: [0.3, 0.7], layer: "back", more: true }] },
  "wool-and-wax": { self: [{ book: "wool", at: "me.feet", ms: 900, size: [0.8, 1.02] }] },
  // Raked out of her in a low fan: coals that jump and roll, and burn where they lie
  "raking-coals": {
    travel: times(9, (i): Cue => { const roll = dice(i + 131); return { book: "coal", at: "me.feet", x: 90, y: -30, to: ["foe.feet", (i - 4) * 34, -6 - (i % 3) * 40], arc: 24 + (i % 4) * 58, ms: roll(270, 400), after: (i % 5) * 26, size: roll(0.45, 0.86), spin: 1, more: i % 2 === 1 }; }), arrive: 380,
    hit: [...times(6, (i): Cue => ({ book: "coal", at: "foe.feet", x: (i - 2.5) * 34, y: -14, to: ["foe.feet", (i - 2.5) * 62, 2], arc: 46 + (i % 2) * 30, ms: 520 + i * 40, size: 0.8 - (i % 3) * 0.14, spin: 1, more: i % 2 === 1 })), { book: "cling", at: "foe.feet", ms: 640, size: 0.95 }, { book: "sweep", at: "foe.feet", x: -30, to: ["foe.feet", 120, 0], ease: "out", ms: 420, size: [0.6, 0.86], layer: "back" }],
  },
  // It runs down over her, white hot, and sets
  glaze: { self: [{ book: "glazing", at: "me.feet", size: 0.9 }, { book: "cling", at: "me.feet", ms: 560, size: 0.9, layer: "back" }] },
  "draw-breath": { self: [...[-1, 1].map((d): Cue => ({ book: "sweep", at: "me.feet", x: d * 300, to: ["me.feet", d * 60, 0], ease: "in", ms: 560, after: 60, size: [0.4, 0.62], flip: d > 0, layer: "back" })), ...times(12, (i): Cue => { const [x, y] = polar((i / 12) * Math.PI * 2, 230); return { book: "mote", at: "me", x, y: y * 0.7, to: ["me", 0, 30], ease: "in", ms: 620, after: (i % 4) * 90, size: 1.4, more: i % 2 === 1 }; })] },
  // The door is open. A wall of fire goes the whole way, and then stands where the foe stands
  "open-the-kiln": {
    travel: [{ book: "orb", at: "me", x: 60, y: 20, ms: 200, size: [0.8, 2] }, ...times(4, (i): Cue => ({ book: "sweep", at: "me.feet", x: 80, to: ["foe.feet", 60 - i * 80, 0], ms: 400, after: i * 55, size: [0.7, 1.5 - i * 0.16], more: i === 3 }))], arrive: 400,
    hit: [{ book: "rise", at: "foe.feet", size: 1.36, layer: "back" }, ...[-150, 146].map((x, i): Cue => ({ book: "rise", at: "foe.feet", x, size: 0.9, after: 80 + i * 70, flip: i === 1, layer: "back" })), { book: "burst", at: "foe", size: 1.5, layer: "back" }, { book: "sweep", at: "foe.feet", x: -20, to: ["foe.feet", 260, 0], ease: "out", ms: 460, size: [1.2, 1.4], layer: "back" }, { ...cracks, size: 1.2 }, puff(1.7)],
  },

  // ───────────── What everybody can do ─────────────
  "final-toll": { hit: [{ book: "seal", at: "foe", size: [1.2, 1.5], layer: "back" }, { book: "rise", at: "foe.feet", size: 1.2, layer: "back", after: 60 }, { book: "burst", at: "foe", size: 1.2, layer: "back" }, { book: "cut", at: "foe", size: 1, turn: -0.6 }, { book: "cut", at: "foe", size: 1, turn: 0.6, after: 60 }, cracks, puff(1.6)] },
};

/** Without a look of its own: what the element does, thrown or struck, small or great. */
function plain(def: ActionDef): Look {
  const great = def.power >= GREAT || def.kind === "heavy";
  if (def.kind === "charge") return { self: [{ book: "aura", tone: "none", at: "me.feet", ms: 940, size: [0.8, 0.95], layer: "back" }] };
  if (def.target === "self") return def.element ? { self: [ground(0.7), { book: "cling", at: "me.feet", ms: 620, size: 0.95 }] } : { self: [{ book: "dust", at: "me.feet", size: 1.35 }] };
  return {
    cast: [ground(great ? 0.85 : 0.55)],
    travel: [{ book: "orb", at: "me", x: 50, to: ["foe", 0, 0], arc: 30, ms: 210, size: great ? 1.25 : 0.8, aim: true }], arrive: 200,
    hit: !def.element ? [behind(great ? 1 : 0.74), { book: "cut", at: "foe", size: great ? 0.86 : 0.64 }]
      : great ? [behind(1.1), { book: "rise", at: "foe.feet", size: 1.1, layer: "back", after: 60 }, cracks, puff(1.4)] : [behind(0.8), { book: "cut", at: "foe", size: 0.66 }],
  };
}
export const lookOf = (def: ActionDef): Look => LOOKS[def.id] ?? plain(def);
export const cuesOf = (l: Look): readonly Cue[] => [...(l.cast ?? []), ...(l.travel ?? []), ...(l.hit ?? []), ...(l.self ?? [])];
export const toneOf = (def: ActionDef): Tone => def.element ?? "none";
/** The sheets that an action needs. */
export const sheetsOf = (def: ActionDef): Key[] => [...new Set(cuesOf(lookOf(def)).map((c) => keyOf(c.book, c.tone ?? toneOf(def))))];
/** Somebody who has just slipped away is suddenly there again. */
export const COUNTER: readonly Cue[] = [{ book: "cut", tone: "none", at: "foe", size: 0.85, turn: -0.35 }, { book: "clash", at: "foe", size: 0.7 }];
/** The strength that comes back at half health. */
export const rally = (tone: Tone): readonly Cue[] => [tone === "none" ? { book: "aura", at: "me.feet", ms: 820, size: [0.7, 1.12], layer: "back" } : { book: "rise", at: "me.feet", size: 1.25, layer: "back" }, { book: "burst", tone: "none", at: "me", size: 1.35, layer: "back" }, { book: "dust", at: "me.feet", size: 1.5, more: true }];
export const sheetsFor = (cues: readonly Cue[], tone: Tone): Key[] => cues.map((c) => keyOf(c.book, c.tone ?? tone));
/** What any blow can need, whoever strikes. */
export const COMMON: readonly Key[] = ["none/dust", "none/burst", "none/clash"];
