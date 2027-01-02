import type { Element } from "@bell/engine";
import type { FoleyId } from "./foley.ts";
import type { Instruments, Touch } from "./instruments.ts";
import { TAKES, another } from "./tapes.ts";

/** One tone per element, on a five-note scale, so any two sound well together. */
const TONE: Record<Element, number> = { ember: 293.66, thorn: 349.23, stone: 220, storm: 523.25, tide: 392 };

/** What a blow is struck with. */
export type Edge = "blade" | "blunt" | "paper" | "claw";

/** One of the sounds of a fight, never the same take twice in a row, and never at quite the same pitch. */
const foley = (i: Instruments, id: FoleyId, gain: number, { speed = 1, ...touch }: Touch & { speed?: number } = {}) => { i.once(`${id}/${another(id, TAKES)}`, gain, { ...touch, speed: speed * (0.96 + Math.random() * 0.08) }); };
/** An element comes in two sizes. */
const ofElement = (e: Element, heavy: boolean): FoleyId => (heavy ? `${e}Hard` : e);

/** Every sound in the game, written for the instruments. */
export const SOUNDS = {
  // ───────────── Menus ─────────────
  press: (i: Instruments) => { i.wood(980, 0.2, { hall: 0.05 }); },
  /** Your turn: two blocks of wood and a string, so you look up. */
  turn: (i: Instruments) => { i.wood(1240, 0.2); i.wood(1240, 0.24, { delay: 0.09 }); i.string(587.33, 0.9, 0.3, { delay: 0.1 }); },
  deny: (i: Instruments) => { i.wood(330, 0.36); i.wood(277, 0.36, { delay: 0.1 }); },
  /** A seal pressed on paper. */
  accept: (i: Instruments) => { i.air(2600, 900, 0.16, 0.16); i.drum(88, 0.28, 0.6, { delay: 0.14 }); i.wood(520, 0.3, { delay: 0.14 }); i.string(293.66, 1, 0.22, { delay: 0.24 }); i.string(440, 1.1, 0.22, { delay: 0.33 }); },
  wear: (i: Instruments) => { i.air(900, 2400, 0.13, 0.26); i.steel(1500, 0.3, 0.12, { delay: 0.1 }); i.wood(700, 0.2, { delay: 0.1 }); },
  /** A hammer on the anvil. */
  forge: (i: Instruments) => { [0, 0.19, 0.38].forEach((delay, n) => { i.steel(1180 + n * 90, 0.5, 0.3, { delay }); i.drum(120, 0.12, 0.34, { delay }); }); i.crackle(3200, 1800, 0.5, 0.35, { delay: 0.4 }); i.bell(784, 1.1, 0.12, { delay: 0.52 }); },
  coins: (i: Instruments) => { [2093, 2637, 2349, 3136].forEach((p, n) => i.steel(p, 0.24, 0.13, { delay: n * 0.055 + Math.random() * 0.015 })); },
  levelUp: (i: Instruments) => { [293.66, 440, 587.33, 698.46, 880].forEach((p, n) => i.string(p, 1.2, 0.3, { delay: n * 0.07 })); i.drum(74, 0.6, 0.6, { delay: 0.35 }); i.bell(587.33, 2, 0.16, { delay: 0.35 }); i.air(1500, 7000, 0.5, 0.09, { delay: 0.1, attack: 0.3 }); },

  // ───────────── A fight begins ─────────────
  /** The clappers get faster and faster, then the drum. */
  versus: (i: Instruments) => {
    let at = 0;
    for (let n = 0; n < 8; n++) { i.wood(1050, 0.12 + n * 0.028, { delay: at, hall: 0.25 }); at += 0.15 * 0.8 ** n; }
    i.wood(1050, 0.42, { delay: 0.72, hall: 0.35 });
    i.drum(62, 1.1, 0.9, { delay: 0.72, hall: 0.3 });
    i.bell(196, 1.7, 0.14, { delay: 0.74 });
    foley(i, "clash", 0.42, { delay: 0.72, hall: 0.35 });
  },
  boss: (i: Instruments) => { [0, 0.34, 0.56, 0.9].forEach((delay, n) => i.drum(n === 3 ? 44 : 58, n === 3 ? 1.6 : 0.5, n === 3 ? 1 : 0.65, { delay, hall: 0.35 })); i.air(90, 260, 1.5, 0.55, { filter: "lowpass", attack: 0.9 }); i.crackle(900, 1800, 1.6, 0.5, { attack: 0.6 }); },

  // ───────────── Moving and striking ─────────────
  step: (i: Instruments) => { i.air(500, 2600, 0.12, 0.3, { attack: 0.03, q: 1.2 }); i.air(300, 160, 0.07, 0.35, { filter: "lowpass" }); },
  leap: (i: Instruments) => { foley(i, "swingHard", 0.4, { speed: 0.72 }); i.air(400, 3000, 0.3, 0.3, { attack: 0.08, q: 1.4 }); },
  swing: (i: Instruments, edge: Edge, heavy: boolean) => {
    if (edge === "blade") foley(i, heavy ? "swingHard" : "swing", heavy ? 0.95 : 0.8);
    // Whatever has no edge is heard later and lower
    else if (edge === "blunt") foley(i, heavy ? "swingHard" : "swing", heavy ? 0.7 : 0.5, { speed: heavy ? 0.55 : 0.62 });
    else if (edge === "claw") for (let n = 0; n < 2; n++) foley(i, "swing", 0.5, { delay: n * 0.04, speed: 1.2 - n * 0.2 });
    else for (let n = 0; n < 4; n++) i.air(2600, 4200, 0.055, heavy ? 0.5 : 0.38, { delay: n * 0.032, q: 0.9 });
  },
  hit: (i: Instruments, edge: Edge, element: Element | null, heavy: boolean, crit: boolean) => {
    foley(i, heavy ? "punchHard" : "punch", heavy ? 0.95 : 0.7);
    if (element) foley(i, ofElement(element, heavy), heavy ? 0.85 : 0.6);
    else if (edge === "blade") foley(i, "cut", heavy ? 0.9 : 0.75);
    else if (edge === "claw") foley(i, "maul", 0.8);
    else if (edge === "blunt") i.wood(240, 0.4);
    // The best blows ring
    if (crit) { foley(i, "clash", 0.5, { hall: 0.4, speed: 1.12 }); i.drum(44, 0.6, 0.6); }
  },
  /** What an element sounds like when it arrives. */
  strike: (i: Instruments, element: Element, heavy: boolean) => { foley(i, ofElement(element, heavy), heavy ? 1 : 0.7, { hall: 0.2 }); },
  miss: (i: Instruments) => { foley(i, "swing", 0.6, { speed: 1.2 }); },

  /** Cloth snaps and the feet land somewhere else. */
  dodge: (i: Instruments) => { i.air(700, 4200, 0.13, 0.42, { q: 1.3, attack: 0.02 }); i.air(3600, 900, 0.12, 0.26, { delay: 0.09, q: 1.2 }); foley(i, "vanish", 0.6, { delay: 0.02 }); i.wood(520, 0.2, { delay: 0.2 }); },
  /** Strength is drawn in: a low hum that rises, wind from all sides, and one clear note when it is there. */
  gather: (i: Instruments) => {
    foley(i, "surge", 0.75);
    [392, 440, 587.33].forEach((p, n) => i.string(p, 0.9, 0.2, { delay: 0.18 + n * 0.17 }));
    i.bell(587.33, 1.5, 0.15, { delay: 0.74 });
  },

  // ───────────── Jutsu ─────────────
  /** Three quick hand signs, then the note of the element. */
  seal: (i: Instruments, element: Element | null) => {
    const p = element ? TONE[element] : 330;
    [620, 700, 820].forEach((w, n) => { i.wood(w, 0.24, { delay: n * 0.055 }); i.air(1700, 900, 0.03, 0.26, { delay: n * 0.055, attack: 0.001 }); });
    i.string(p, 0.9, 0.34, { delay: 0.15 });
    i.string(p * 1.5, 0.8, 0.22, { delay: 0.19 });
    i.air(500, 3200, 0.34, 0.12, { delay: 0.1, attack: 0.2, q: 2 });
  },
  /** The jutsu leaves the hand. */
  flight: (i: Instruments, element: Element | null, heavy: boolean) => {
    const g = heavy ? 1.2 : 0.8;
    foley(i, "swingHard", 0.35 * g, { speed: 0.8 });
    if (element === "ember") { i.air(300, 1500, 0.32, 0.5 * g, { attack: 0.06, q: 0.6 }); i.crackle(1800, 2600, 0.35, 0.5 * g); }
    else if (element === "tide") i.air(480, 2200, 0.32, 0.5 * g, { attack: 0.09, filter: "lowpass" });
    else if (element === "storm") { i.crackle(3600, 6000, 0.28, 2.2 * g, { attack: 0.002 }); i.tone("sawtooth", 420, 1500, 0.16, 0.12 * g); }
    else if (element === "stone") i.air(110, 330, 0.32, 0.5 * g, { attack: 0.08, filter: "lowpass" });
    else i.air(1800, 4800, 0.26, 0.34 * g, { attack: 0.05, q: 1.6 });
  },
  /** The picture of the face before a strong jutsu: a flute cry over one drum. */
  cutIn: (i: Instruments, element: Element | null) => { const p = element ? TONE[element] : 330; i.drum(66, 0.6, 0.75, { hall: 0.3 }); foley(i, "draw", 0.6, { delay: 0.04, hall: 0.3 }); i.flute(p * 2, p * 3, 0.5, 0.17, { delay: 0.05 }); i.wood(1150, 0.3, { delay: 0.5, hall: 0.35 }); },
  ring: (i: Instruments, element: Element) => { i.bell(TONE[element], 1.4, 0.13); },
  resonance: (i: Instruments, from: Element, into: Element) => {
    i.bell(TONE[from], 1.8, 0.2);
    i.bell(TONE[into], 2, 0.2, { delay: 0.09 });
    i.bell(TONE[into] / 2, 2.4, 0.16, { delay: 0.09 });
    i.drum(52, 0.9, 0.6, { delay: 0.09, hall: 0.3 });
  },
  /** One of the five signs of the great jutsu lights up. */
  sign: (i: Instruments, element: Element, n: number) => { i.wood(700 + n * 90, 0.3); i.drum(70 + n * 7, 0.3, 0.42 + n * 0.08); i.string(TONE[element], 1, 0.34, { delay: 0.01 }); },
  finalToll: (i: Instruments) => { i.drum(38, 2, 1, { hall: 0.4 }); foley(i, "stormHard", 0.35, { hall: 0.4 }); i.bell(98, 4.5, 0.5); i.bell(147, 3.5, 0.2, { delay: 0.05 }); i.air(120, 60, 1.8, 0.7, { filter: "lowpass", hall: 0.3 }); },

  // ───────────── Protection and conditions ─────────────
  guard: (i: Instruments) => { i.air(420, 900, 0.14, 0.3); i.wood(360, 0.44, { delay: 0.06 }); foley(i, "clash", 0.2, { delay: 0.05, speed: 0.7 }); },
  ward: (i: Instruments) => { i.bell(587.33, 0.9, 0.12); i.air(1200, 3600, 0.36, 0.1, { attack: 0.18, q: 3 }); },
  /** Steel stops steel. */
  block: (i: Instruments) => { foley(i, "clash", 0.75, { hall: 0.28 }); i.drum(96, 0.12, 0.3); },
  shatter: (i: Instruments) => { i.air(6200, 1500, 0.24, 0.42, { attack: 0.001 }); for (let n = 0; n < 8; n++) i.steel(1700 + Math.random() * 2600, 0.22, 0.1, { delay: n * 0.024 + Math.random() * 0.02 }); },
  poise: (i: Instruments) => { SOUNDS.shatter(i); foley(i, "punchHard", 0.9, { hall: 0.3 }); foley(i, "stone", 0.4); i.bell(196, 2.2, 0.26); },
  /** A second wind: a deep breath, then two blows of the great drum. */
  rally: (i: Instruments) => { i.air(260, 1500, 0.5, 0.4, { attack: 0.36, q: 1.1 }); i.drum(62, 0.5, 0.7, { delay: 0.34, hall: 0.3 }); i.drum(46, 1.1, 0.95, { delay: 0.52, hall: 0.35 }); foley(i, "emberHard", 0.4, { delay: 0.5 }); i.flute(392, 587.33, 0.5, 0.14, { delay: 0.5 }); i.crackle(1500, 900, 0.5, 0.4, { delay: 0.5 }); },
  /** Every step of a combo sounds a little higher. */
  combo: (i: Instruments, n: number) => { const p = [440, 523.25, 587.33, 698.46, 880][Math.min(4, n - 1)]!; i.string(p, 0.5, 0.3); i.wood(p * 2, 0.2, { delay: 0.02 }); },
  burn: (i: Instruments) => { i.crackle(2200, 1400, 0.5, 0.9); i.air(600, 1500, 0.3, 0.22, { q: 0.5 }); },
  bleed: (i: Instruments) => { i.air(5200, 1800, 0.1, 0.32, { q: 1.6, attack: 0.001 }); [0.07, 0.17].forEach((delay, n) => i.tone("sine", 520 - n * 90, 900 - n * 120, 0.06, 0.16, { delay })); },
  /** Something good climbs, something bad sinks. */
  boon: (i: Instruments) => { [440, 587.33, 698.46].forEach((p, n) => i.string(p, 0.8, 0.26, { delay: n * 0.06 })); i.air(1200, 5200, 0.35, 0.08, { attack: 0.2 }); },
  curse: (i: Instruments) => { [349.23, 311.13, 233.08].forEach((p, n) => i.string(p, 0.7, 0.28, { delay: n * 0.07 })); i.tone("triangle", 210, 96, 0.36, 0.16); },
  delay: (i: Instruments) => { i.flute(520, 300, 0.34, 0.12); i.wood(420, 0.26, { delay: 0.05 }); i.wood(350, 0.26, { delay: 0.2 }); },
  /** The enemy gathers strength: a drum roll that grows. */
  warn: (i: Instruments) => { for (let n = 0; n < 7; n++) i.drum(68, 0.22, 0.16 + n * 0.08, { delay: n * 0.075 }); i.tone("sawtooth", 58, 88, 0.6, 0.1, { attack: 0.4 }); i.bell(82, 1.5, 0.2, { delay: 0.5 }); },
  /** The seal in the middle is full: the great jutsu is ready. */
  charged: (i: Instruments) => { i.bell(293.66, 1.8, 0.18); i.bell(440, 1.6, 0.14, { delay: 0.1 }); i.air(700, 6000, 0.7, 0.12, { attack: 0.45, q: 2 }); },

  // ───────────── The end ─────────────
  fall: (i: Instruments, big: boolean) => { i.air(1100, 320, 0.4, 0.2, { attack: 0.12 }); foley(i, big ? "stoneHard" : "thud", big ? 1 : 0.95, { delay: big ? 0.2 : 0.42, hall: 0.25 }); i.air(500, 150, big ? 1.2 : 0.3, 0.5, { delay: big ? 0.2 : 0.42, filter: "lowpass" }); if (big) for (let n = 0; n < 9; n++) i.wood(150 + Math.random() * 260, 0.3, { delay: 0.25 + n * 0.1 }); },
  /** Drums, then a rising phrase on the strings that the flute finishes. */
  won: (i: Instruments) => {
    [0, 0.16, 0.32].forEach((delay, n) => i.drum(n === 2 ? 58 : 80, n === 2 ? 0.8 : 0.24, 0.55 + n * 0.14, { delay, hall: 0.25 }));
    [[293.66, 0.32], [440, 0.48], [392, 0.64], [587.33, 0.8], [698.46, 1.12], [587.33, 1.28], [880, 1.44]].forEach(([p, delay]) => { i.string(p!, 1.3, 0.34, { delay }); i.string(p! / 2, 1.3, 0.2, { delay }); });
    i.flute(880, 880, 1.1, 0.13, { delay: 1.46 });
    i.drum(54, 1.2, 0.8, { delay: 1.44, hall: 0.3 });
    i.bell(293.66, 2.6, 0.2, { delay: 1.44 });
  },
  lost: (i: Instruments) => { i.drum(46, 1.6, 0.8, { hall: 0.4 }); [[440, 0.25], [392, 0.6], [311.13, 0.95], [293.66, 1.4]].forEach(([p, delay]) => i.string(p!, 1.6, 0.32, { delay })); i.flute(293.66, 277, 1.5, 0.12, { delay: 1.45 }); i.bell(110, 3.4, 0.24, { delay: 1.4 }); },
};

/** How loud each sound is beside the others: a press is quiet, a blow is felt, a great jutsu fills the room. */
const LEVEL: Partial<Record<keyof typeof SOUNDS, number>> = {
  press: 2.8, deny: 0.85, accept: 0.8, wear: 2, coins: 2.4, levelUp: 0.7, versus: 0.72, boss: 0.8,
  step: 3, leap: 1.6, swing: 1.45, hit: 1.8, strike: 1.4, miss: 1.4, dodge: 1.9, gather: 1.3, flight: 1.4, cutIn: 0.9, ring: 1.2, resonance: 0.8, sign: 1.1,
  guard: 1.2, ward: 1.5, block: 1.45, shatter: 3, burn: 2.2, bleed: 2.6, boon: 1.4, rally: 0.9, combo: 4.5, delay: 1.3, warn: 0.85, charged: 0.9, fall: 0.7, won: 0.75, lost: 0.65,
};

type Sounds = typeof SOUNDS;
export type SoundName = keyof Sounds;
export type Extra<N extends SoundName> = Parameters<Sounds[N]> extends [Instruments, ...infer R] ? R : never;

export function perform<N extends SoundName>(i: Instruments, name: N, ...extra: Extra<N>) {
  i.level = LEVEL[name] ?? 1;
  (SOUNDS[name] as unknown as (i: Instruments, ...r: Extra<N>) => void)(i, ...extra);
}
