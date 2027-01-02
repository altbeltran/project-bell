import { chance, resonator, sieve } from "./dsp.ts";

// Voices. Nobody was recorded: a throat is calculated, as nature builds it. The vocal cords open and close and make a
// buzz, breath hisses past them, and the mouth in front of them turns the buzz into "ha", "oh" or "ee". A cry is a list of
// moments, each with a vowel, a loudness and a pitch. Cries are sounds and no words, so they need no translation.

export interface Throat {
  /** The pitch of a shout, in Hz. */
  pitch: number;
  /** How high the mouth sounds: above 1 is a small one, below 1 a large one. */
  size: number;
  /** 0 to 1: how much the voice breaks and rattles, how much breath is in it, and how hard the cords are pressed together. */
  rough: number; breath: number; press: number;
}
/** What a player can choose from. The names say how a voice sounds and nothing else. */
export const VOICES = {
  bright: { pitch: 400, size: 1.19, rough: 0.1, breath: 0.14, press: 0.75 }, soft: { pitch: 325, size: 1.15, rough: 0.03, breath: 0.42, press: 0.4 },
  clear: { pitch: 258, size: 1.05, rough: 0.12, breath: 0.14, press: 0.8 }, calm: { pitch: 198, size: 1, rough: 0.08, breath: 0.22, press: 0.6 },
  deep: { pitch: 148, size: 0.9, rough: 0.2, breath: 0.16, press: 0.8 }, rough: { pitch: 178, size: 0.96, rough: 0.62, breath: 0.24, press: 0.95 },
} as const satisfies Record<string, Throat>;
/** Everybody else who can be heard: foes, and what lives in the woods and under the kiln. */
export const THROATS = {
  ...VOICES,
  smith: { pitch: 122, size: 0.84, rough: 0.5, breath: 0.2, press: 0.95 }, hushed: { pitch: 150, size: 0.94, rough: 0.05, breath: 0.35, press: 0.3 },
  hound: { pitch: 340, size: 1.3, rough: 0.6, breath: 0.35, press: 0.9 }, moth: { pitch: 74, size: 2.5, rough: 0.5, breath: 0.3, press: 1 }, straw: { pitch: 46, size: 1.35, rough: 1, breath: 0.05, press: 1 },
  kiln: { pitch: 66, size: 0.52, rough: 0.85, breath: 0.4, press: 0.9 },
} as const satisfies Record<string, Throat>;
export type ThroatId = keyof typeof THROATS;
export type VoiceId = keyof typeof VOICES;

/** Where the mouth rings for each vowel, in Hz, for a grown-up who shouts. `m` is a closed mouth. */
const VOWELS = { a: [860, 1280, 2650, 3550], e: [560, 1850, 2620, 3550], i: [330, 2230, 2950, 3650], o: [560, 920, 2500, 3400], u: [380, 1080, 2380, 3350], x: [640, 1330, 2500, 3450], m: [290, 1080, 2250, 3300] } as const;
type Vowel = keyof typeof VOWELS;
const WIDTHS = [95, 115, 180, 260] as const;

/** One moment: when in ms, the vowel, how loud and how high. `air` is how much of it is breath, if not as much as usual. */
type Moment = readonly [at: number, vowel: Vowel, loud: number, pitch: number, air?: number];
/** A consonant: when, how long, where it hisses and how loud. */
type Hiss = readonly [at: number, ms: number, hz: number, loud: number];
interface Cry { moments: readonly Moment[]; hiss?: readonly Hiss[]; /** Rougher than the voice usually is. */ grit?: number }

const S = (at = 0, ms = 75): Hiss => [at, ms, 6400, 0.5], T = (at = 0): Hiss => [at, 16, 4300, 0.9], K = (at = 0): Hiss => [at, 22, 2100, 0.9], H = (at = 0, ms = 50): Hiss => [at, ms, 1500, 0.4];

/** What people call out. Each has more than one form, and nobody says the same twice in a row. */
const PEOPLE = {
  /** A quick blow. */
  strike: [
    { hiss: [H()], moments: [[20, "a", 0, 1.1, 0.8], [52, "a", 1, 1.42], [120, "a", 0.95, 1.36], [205, "a", 0, 0.98]] },
    { hiss: [S(0, 70)], moments: [[62, "e", 0, 1.2], [84, "e", 1, 1.4], [150, "e", 0.95, 1.46], [205, "i", 0.6, 1.3], [270, "i", 0, 1.05]] },
    { hiss: [T()], moments: [[14, "e", 0, 1.15], [34, "e", 1, 1.36], [110, "e", 0.9, 1.42], [175, "i", 0.55, 1.28], [235, "i", 0, 1]] },
    { moments: [[0, "i", 0, 1.05], [34, "i", 0.7, 1.2], [92, "a", 1, 1.44], [160, "a", 0.9, 1.36], [240, "a", 0, 0.95]] },
  ],
  /** A great blow, with everything there is. */
  mighty: [
    { grit: 0.3, moments: [[0, "u", 0, 1], [40, "u", 0.6, 1.1], [120, "o", 0.85, 1.3], [230, "a", 1, 1.62], [440, "a", 1, 1.56], [640, "a", 0, 1.02]] },
    { grit: 0.28, hiss: [S(0, 85)], moments: [[76, "e", 0, 1.2], [100, "e", 0.9, 1.36], [170, "i", 0.8, 1.42], [240, "a", 1, 1.62], [470, "a", 0.95, 1.54], [660, "a", 0, 1]] },
    { grit: 0.32, hiss: [H(0, 70)], moments: [[30, "a", 0, 1.1, 0.8], [80, "a", 0.9, 1.4], [260, "a", 1, 1.66], [470, "a", 0.95, 1.52], [640, "a", 0, 0.95]] },
  ],
  /** The jutsu leaves the hand. */
  cast: [
    { hiss: [H(0, 60)], moments: [[26, "a", 0, 1.2, 0.8], [66, "a", 1, 1.5], [180, "a", 1, 1.56], [300, "a", 0.7, 1.4], [390, "a", 0, 1.05]] },
    { hiss: [T(), H(20, 40)], moments: [[20, "o", 0, 1.2], [48, "o", 1, 1.45], [180, "o", 0.95, 1.5], [330, "o", 0, 1.1]] },
  ],
  /** Struck. */
  hurt: [
    { hiss: [K()], moments: [[14, "a", 0, 1.3], [32, "a", 1, 1.52], [96, "x", 0.8, 1.22], [190, "x", 0, 0.86, 0.4]] },
    { moments: [[0, "x", 0, 1.25], [16, "a", 0.95, 1.52], [80, "x", 0.7, 1.22], [180, "m", 0, 0.88]] },
    { moments: [[0, "m", 0, 1.2], [18, "m", 0.7, 1.35], [58, "a", 1, 1.46], [110, "x", 0.8, 1.3], [180, "x", 0, 0.92, 0.4]] },
  ],
  agony: [
    { grit: 0.3, hiss: [K()], moments: [[16, "u", 0, 1.3], [50, "u", 0.8, 1.5], [110, "a", 1, 1.86], [240, "a", 0.9, 1.6], [430, "x", 0, 0.96, 0.4]] },
    { grit: 0.3, moments: [[0, "u", 0, 1.2], [45, "u", 0.75, 1.44], [120, "a", 1, 1.8], [270, "a", 0.9, 1.58], [460, "a", 0, 0.9, 0.4]] },
  ],
  /** A blow is held off with the teeth together. */
  brace: [
    { moments: [[0, "m", 0, 1.05], [22, "m", 0.9, 1.24], [90, "m", 0.7, 1.14], [170, "m", 0, 0.96]] },
    { hiss: [H(0, 40)], moments: [[18, "u", 0, 1.1, 0.6], [44, "u", 0.8, 1.22], [84, "m", 0.7, 1.16], [170, "m", 0, 0.98]] },
  ],
  /** Out of the way. */
  hop: [
    { hiss: [H(0, 40), [150, 14, 1100, 0.5]], moments: [[14, "a", 0, 1.2, 0.7], [40, "a", 0.8, 1.42], [100, "x", 0.8, 1.56], [128, "u", 0, 1.5]] },
    { hiss: [T()], moments: [[12, "o", 0, 1.3], [30, "o", 0.8, 1.5], [95, "o", 0, 1.7]] },
  ],
  /** Strength is drawn in: from a breath to a shout. */
  gather: [{ grit: 0.22, hiss: [H(0, 120)], moments: [[0, "u", 0, 0.86, 0.9], [130, "u", 0.35, 0.92, 0.5], [420, "o", 0.6, 1.06, 0.25], [660, "a", 0.95, 1.36], [820, "a", 1, 1.5], [980, "a", 0, 1.1]] }],
  /** A second wind. */
  roar: [{ grit: 0.55, moments: [[0, "u", 0, 0.8], [90, "u", 0.6, 0.94], [240, "o", 0.9, 1.24], [430, "a", 1, 1.56], [820, "a", 1, 1.48], [1060, "a", 0, 0.9]] }],
  /** Down. */
  fall: [{ grit: 0.22, moments: [[0, "u", 0, 1.4], [50, "u", 0.8, 1.6], [130, "a", 1, 1.92], [330, "a", 0.85, 1.55], [620, "a", 0.45, 1.08, 0.35], [860, "x", 0, 0.76, 0.6]] }],
  won: [
    { hiss: [H(0, 45), H(190, 45), H(360, 45)], moments: [[20, "a", 0, 1.2, 0.7], [60, "a", 0.9, 1.44], [130, "a", 0.7, 1.32], [185, "a", 0.05, 1.2, 0.8], [235, "a", 0.95, 1.5], [310, "a", 0.7, 1.36], [355, "a", 0.05, 1.2, 0.8], [405, "a", 1, 1.62], [560, "a", 0.9, 1.5], [760, "a", 0, 1.05]] },
    { grit: 0.15, moments: [[0, "i", 0, 1.1], [50, "i", 0.7, 1.24], [150, "a", 1, 1.6], [420, "a", 1, 1.74], [620, "a", 0, 1.3]] },
  ],
  /** Before a duel: a short, proud breath through the nose. */
  scoff: [{ hiss: [[0, 90, 1200, 0.3]], moments: [[50, "m", 0, 0.92, 0.7], [90, "m", 0.85, 1.08], [180, "m", 0.7, 0.96], [300, "m", 0, 0.8]] }],
} satisfies Record<string, readonly Cry[]>;
export type CryId = keyof typeof PEOPLE;
export const CRIES = Object.keys(PEOPLE) as CryId[];

type Own = Partial<Record<CryId, readonly Cry[]>>;
const one = (...moments: Moment[]): readonly Cry[] => [{ moments }];
/** Those who have no words have cries of their own. What is missing here, they do not say. */
const BEASTS: Partial<Record<ThroatId, Own>> = {
  // Barks, yelps, growls and one howl
  hound: {
    strike: [{ grit: 0.3, moments: [[0, "o", 0, 0.8, 0.5], [24, "a", 1, 1.6], [70, "a", 0.9, 1.3], [130, "o", 0, 0.62]] }, { grit: 0.35, moments: [[0, "o", 0, 0.7], [22, "a", 1, 1.45], [62, "o", 0.1, 0.8], [110, "o", 0.1, 0.8], [134, "a", 1, 1.7], [190, "a", 0.8, 1.2], [250, "o", 0, 0.6]] }],
    mighty: [{ grit: 0.4, moments: [[0, "u", 0, 0.2], [60, "u", 0.8, 0.24], [330, "o", 1, 0.3], [380, "a", 1, 1.4], [470, "a", 1, 1.7], [580, "o", 0, 0.7]] }],
    hurt: one([0, "i", 0, 2.6, 0.1], [20, "e", 0.9, 3.4, 0.1], [70, "e", 0.8, 3.0, 0.1], [150, "i", 0, 2.0, 0.2]), agony: one([0, "i", 0, 2.6, 0.1], [24, "e", 1, 3.8, 0.1], [110, "e", 0.9, 3.2, 0.1], [170, "i", 0.3, 2.4, 0.1], [220, "e", 0.9, 3.2, 0.1], [360, "i", 0, 1.8, 0.2]),
    gather: [{ grit: 0.4, moments: [[0, "u", 0, 0.19], [120, "u", 0.8, 0.21], [560, "o", 1, 0.26], [800, "u", 0, 0.2]] }], roar: one([0, "u", 0, 0.9, 0.1], [180, "u", 0.7, 1.3, 0.1], [420, "o", 1, 1.72, 0.1], [900, "o", 0.95, 1.64, 0.1], [1300, "u", 0, 1.05, 0.1]),
    fall: one([0, "i", 0, 2.8, 0.1], [40, "e", 0.9, 3.4, 0.1], [260, "e", 0.6, 2.4, 0.1], [620, "u", 0, 1.3, 0.3]), brace: [{ grit: 0.4, moments: [[0, "u", 0, 0.2], [40, "u", 0.9, 0.24], [260, "u", 0, 0.2]] }],
  },
  // Dry wings and a chirr that nobody likes to hear behind them
  moth: {
    strike: one([0, "e", 0, 0.8], [30, "e", 1, 1.4], [120, "i", 0.8, 1.9], [190, "i", 0, 1.2]), mighty: one([0, "u", 0, 0.7], [80, "e", 0.8, 1.2], [300, "i", 1, 2.2], [460, "i", 0, 1.4]), cast: one([0, "e", 0, 0.9], [60, "e", 0.9, 1.5], [260, "i", 0.9, 2], [360, "i", 0, 1.3]),
    hurt: one([0, "i", 0, 2.6], [16, "i", 1, 3.6], [90, "e", 0.6, 2.4], [160, "e", 0, 1.4]), agony: one([0, "i", 0, 2.6], [20, "i", 1, 4.4], [160, "e", 0.8, 2.6], [320, "e", 0, 1.2]), roar: one([0, "u", 0, 0.6], [160, "e", 0.8, 1.2], [520, "i", 1, 2.6], [800, "i", 0, 1.6]),
    fall: one([0, "i", 0, 3], [40, "i", 1, 3.6], [320, "e", 0.6, 1.6], [640, "u", 0, 0.6]), gather: one([0, "u", 0, 0.7], [200, "e", 0.6, 1], [640, "i", 0.8, 1.6], [820, "i", 0, 1.2]),
  },
  // Wood that creaks and rope that is pulled tight
  straw: {
    strike: one([0, "u", 0, 0.5], [30, "o", 0.9, 0.8], [130, "a", 1, 1.5], [200, "a", 0, 2.1]), mighty: one([0, "u", 0, 0.4], [80, "o", 0.8, 0.55], [330, "a", 1, 1.3], [480, "a", 0, 2.4]), hurt: one([0, "a", 0, 2], [14, "a", 1, 1.7], [90, "o", 0.8, 0.9], [170, "o", 0, 0.5]),
    agony: one([0, "a", 0, 2.4], [16, "a", 1, 2.1], [150, "o", 0.9, 1], [330, "u", 0, 0.4]), gather: one([0, "u", 0, 0.4], [120, "o", 0.8, 0.5], [520, "o", 0.9, 0.95], [760, "a", 0, 1.6]), roar: one([0, "u", 0, 0.4], [150, "o", 0.8, 0.55], [600, "a", 1, 1.5], [900, "o", 0, 0.6]),
    brace: one([0, "o", 0, 0.8], [20, "o", 0.9, 0.7], [140, "u", 0, 0.45]), fall: one([0, "a", 0, 1.8], [40, "a", 1, 1.5], [420, "o", 0.8, 0.6], [820, "u", 0, 0.25]),
  },
  // Too large for words. She needs longer for everything
  kiln: {
    strike: one([0, "u", 0, 0.8], [70, "o", 0.9, 1], [240, "a", 1, 1.25], [460, "o", 0, 0.85]), mighty: one([0, "u", 0, 0.7], [140, "o", 0.8, 0.9], [420, "a", 1, 1.4], [900, "a", 1, 1.3], [1250, "o", 0, 0.75]), cast: one([0, "u", 0, 0.8], [90, "o", 0.9, 1], [380, "a", 1, 1.3], [640, "o", 0, 0.8]),
    hurt: one([0, "o", 0, 1.2], [40, "o", 0.9, 1.3], [260, "u", 0, 0.8]), agony: one([0, "o", 0, 1.3], [50, "a", 1, 1.6], [280, "o", 0.8, 1.2], [560, "u", 0, 0.7]), gather: one([0, "u", 0, 0.6], [260, "u", 0.8, 0.7], [800, "o", 1, 1], [1200, "o", 0, 0.8]),
    roar: one([0, "u", 0, 0.7], [180, "o", 0.8, 0.95], [520, "a", 1, 1.5], [1150, "a", 1, 1.35], [1600, "u", 0, 0.7]), fall: one([0, "o", 0, 1.3], [90, "a", 1, 1.5], [700, "o", 0.8, 0.9], [1500, "u", 0, 0.4]),
  },
  // The Hushed have sewn their mouths shut. They hum
  hushed: {
    strike: one([0, "m", 0, 1], [40, "m", 1, 1.3], [140, "m", 0.8, 1.2], [230, "m", 0, 0.9]), mighty: one([0, "m", 0, 0.9], [120, "m", 0.8, 1], [360, "m", 1, 1.5], [620, "m", 0, 1]), cast: one([0, "m", 0, 1], [80, "m", 0.9, 1.2], [320, "m", 1, 1.5], [520, "m", 0, 1.1]),
    hurt: one([0, "m", 0, 1.4], [20, "m", 1, 1.6], [150, "m", 0, 1]), agony: one([0, "m", 0, 1.5], [24, "m", 1, 1.9], [180, "m", 0.8, 1.5], [340, "m", 0, 0.9]), gather: one([0, "m", 0, 0.7], [200, "m", 0.8, 0.75], [700, "m", 1, 1.12], [950, "m", 0, 1]),
    roar: one([0, "m", 0, 0.6], [240, "m", 0.9, 0.8], [700, "m", 1, 1.3], [1050, "m", 0, 0.9]), fall: one([0, "m", 0, 1.5], [60, "m", 1, 1.7], [500, "m", 0.6, 1], [880, "m", 0, 0.6]),
  },
};
/** Every form of a cry, or none if whoever has this throat does not say it. */
export const formsOf = (who: ThroatId, cry: CryId): readonly Cry[] => { const own = BEASTS[who]; return own ? (own[cry] ?? []) : PEOPLE[cry]; };

// ───────────── The vocal cords ─────────────

/**
 * One opening and closing of the vocal cords, after the model of Liljencrants and Fant. `ease` runs from 0.3, pressed and
 * bright, to 2.7, loose and dull. Solved so that as much air is held back as was let through.
 */
function pulseOf(ease: number): { open: number; wave: Float32Array } {
  const ra = (-1 + 4.8 * ease) / 100, rk = (22.4 + 11.8 * ease) / 100, rg = ((rk / 4) * (0.5 + 1.2 * rk)) / (0.11 * ease - ra * (0.5 + 1.2 * rk)), top = 1 / (2 * rg), open = Math.min(0.96, top * (1 + rk)), turn = Math.PI / top;
  let snap = 1 / ra;
  for (let i = 0; i < 6; i++) snap = (1 - Math.exp(-snap * (1 - open))) / ra;
  const rest = Math.exp(-snap * (1 - open)), back = -((1 - rest) / snap - (1 - open) * rest) / (1 - rest), sin = Math.sin(turn * open), cos = Math.cos(turn * open);
  let low = -20, high = 120;
  for (let i = 0; i < 40; i++) {
    const g = (low + high) / 2, e = Math.exp(-g * open), flow = (-(g * sin - turn * cos) - turn * e) / (sin * (g * g + turn * turn));
    if (flow + back > 0) low = g; else high = g;
  }
  const grow = (low + high) / 2, peak = -1 / (Math.exp(grow * open) * sin), at = (p: number) => (p < open ? peak * Math.exp(grow * p) * Math.sin(turn * p) : -(Math.exp(-snap * (p - open)) - rest) / (1 - rest));
  return { open, wave: Float32Array.from({ length: FINE + 1 }, (_, i) => at(i / FINE)) };
}
const FINE = 512;
/** From loose to pressed. They take a while to solve, and nobody hears a finer difference. */
const PULSES = Array.from({ length: 16 }, (_, i) => pulseOf(2.2 - (i / 15) * 1.85));

/** One cry as it sounds from close by. `take` decides the small differences between one time and the next. */
export function speak(who: ThroatId, cry: CryId, form: number, take: number, rate = 32000): Float32Array {
  const throat: Throat = THROATS[who], { moments, hiss = [], grit = 0 } = formsOf(who, cry)[form]!, rng = chance(take * 7919 + form * 131 + 17);
  const pace = 0.94 + rng() * 0.12, step = (pace * 1000) / rate, tune = throat.pitch * (0.965 + rng() * 0.07), first = moments[0]![0], last = moments.at(-1)![0], ends = Math.max(last, ...hiss.map(([at, ms]) => at + ms)) + 30, out = new Float32Array(Math.ceil(ends / step));
  const mouth = WIDTHS.map(() => resonator()), high = resonator(), nose = resonator(), rough = Math.min(1, throat.rough + grit), wild = who === "straw" ? 0.45 : 0.012 + rough * 0.05, drive = 0.8 + rough * 1.1;
  let phase = 2, length = 0, round = 1, strong = 1, count = 0, pulse = PULSES[0]!, k = 0, drift = 0, loud = 0, air = 0, closed = 0, rattle = 0, was = 0;
  for (let n = 0; n < out.length; n++) {
    if (n % 32 === 0) {
      const ms = n * step;
      while (k < moments.length - 2 && ms >= moments[k + 1]![0]) k++;
      const a = moments[k]!, b = moments[k + 1]!, x = Math.max(0, Math.min(1, (ms - a[0]) / (b[0] - a[0]))), t = x * x * (3 - 2 * x), mix = (p: number, q: number) => p + (q - p) * t;
      loud = ms < first || ms > last ? 0 : mix(a[2], b[2]); air = mix(a[4] ?? throat.breath, b[4] ?? throat.breath); closed = mix(a[1] === "m" ? 1 : 0, b[1] === "m" ? 1 : 0);
      drift += (rng() - 0.5) * 0.012 - drift * 0.06;
      length = rate / (tune * mix(a[3], b[3]) * (1 + drift));
      // A shout opens the mouth wider the higher it goes: the first tone of the mouth never lies below the voice itself
      for (let i = 0; i < 4; i++) { const f = mix(VOWELS[a[1]][i]!, VOWELS[b[1]][i]!) * throat.size; mouth[i]!.tune(Math.min(rate * 0.46, i ? f : Math.max(f, (rate / length) * 1.04)), WIDTHS[i]! * (1 + rough * 0.4 + (i ? 0 : air * 0.8)) * Math.sqrt(throat.size), rate); }
      high.tune(Math.min(rate * 0.46, 4500 * throat.size), 420, rate); nose.tune(1250 * throat.size, 260, rate);
      pulse = PULSES[Math.round(Math.max(0, Math.min(1, throat.press * (0.55 + loud * 0.45) - air * 0.5)) * 15)]!;
    }
    phase += 1 / round;
    if (phase >= 1) {
      // Every opening is a little different. A rough voice lets every second one slip
      phase = phase >= 2 ? 0 : phase - 1; count++;
      round = length * (1 + (rng() - 0.5) * 2 * wild); strong = 1 - rough * (count % 2 ? 0.42 : 0) - rng() * (0.04 + rough * 0.3);
    }
    const p = phase * FINE, q = p | 0, cords = (pulse.wave[q]! + (pulse.wave[q + 1]! - pulse.wave[q]!) * (p - q)) * strong;
    rattle += (rng() * 2 - 1 - rattle) * 0.5;
    let v = loud * (cords * (1 - air * 0.55) + rattle * (air * 0.75 + rough * 0.12) * (phase < pulse.open ? 1 : 0.45));
    // With the mouth shut, the buzz leaves through the nose
    const hum = closed && nose.pass(v) * closed * 0.8;
    for (let i = 0; i < 4; i++) v = mouth[i]!.pass(v);
    v = high.pass(v) * (1 - closed * 0.7) + hum;
    // Whoever shouts sounds sharper than whoever speaks. And the throat gives way when it is asked for too much
    const sharp = v + (v - was) * 1.5; was = v;
    v = sharp * drive;
    out[n] = v / (1 + Math.abs(v) * 0.8);
  }
  for (const [from, long, hz, gain] of hiss) {
    const lips = sieve(), at = Math.round(from / step), count = Math.round(long / step), f = hz > 3000 ? hz : hz * throat.size;
    for (let i = 0; i < count && at + i < out.length; i++) { const y = i / count; out[at + i]! += lips(rng() * 2 - 1, f, hz > 5000 ? 1.6 : 2.4, rate).band * gain * (long < 30 ? (1 - y) ** 2 : Math.sin(Math.PI * y) ** 0.7); }
  }
  return out;
}
