import type { Element } from "@bell/engine";
import type { Instruments } from "./instruments.ts";
import { foley } from "./sounds.ts";

// What each jutsu sounds like, beyond the element it is made of: nobody should have to look to know what is coming.
// These are calculated. Once there is a recording of `<jutsu>-<moment>`, it is heard instead.

/** When in a jutsu: while it gathers, as it leaves the hand, when it lands, and what is left of it. */
export const MOMENTS = ["charge", "attack", "impact", "finish"] as const;
export type Moment = (typeof MOMENTS)[number];
type Recipe = (i: Instruments, element: Element | null) => void;
type Jutsu = { readonly attack: Recipe } & Partial<Record<Moment, Recipe>>;

/** Something small, many times, each a little different. */
const many = (count: number, gap: number, one: (n: number, delay: number) => void) => { for (let n = 0; n < count; n++) one(n, n * gap + Math.random() * gap * 0.4); };
const paper = (i: Instruments, delay: number, gain = 0.4) => { i.air(2600, 4200, 0.05, gain, { delay, q: 0.9 }); };
const rubble = (i: Instruments, count: number, delay: number, gain = 0.3) => { many(count, 0.05, (_, d) => { i.wood(120 + Math.random() * 240, gain * (0.5 + Math.random() * 0.5), { delay: delay + d }); }); };
const hard = (e: Element | null): `${Element}Hard` => `${e ?? "stone"}Hard`;

export const JUTSU_SOUNDS = {
  "final-toll": {
    attack: (i) => { foley(i, "swingHard", 0.7, { speed: 0.6 }); i.air(200, 2400, 0.4, 0.4, { attack: 0.3 }); },
    impact: (i, e) => { foley(i, hard(e), 0.9, { speed: 0.7, hall: 0.4 }); i.drum(36, 1.6, 0.8); i.tone("sine", 120, 34, 0.9, 0.3); },
    finish: (i, e) => { rubble(i, 7, 0.3, 0.2); foley(i, e ?? "stone", 0.3, { delay: 0.4, speed: 0.6, hall: 0.6 }); },
  },
  // ───────────── Weapon Arts ─────────────
  quickdraw: { attack: (i) => { foley(i, "draw", 0.8, { speed: 1.3 }); foley(i, "swing", 0.6, { speed: 1.45, delay: 0.05 }); }, impact: (i) => { foley(i, "cut", 0.55, { speed: 1.3 }); i.steel(2100, 0.4, 0.14); } },
  lacerate: { attack: (i) => { [1.1, 1.28, 1.46].forEach((speed, n) => foley(i, "swing", 0.55, { speed, delay: n * 0.085 })); }, impact: (i) => { foley(i, "cut", 0.5); foley(i, "cut", 0.42, { speed: 1.2, delay: 0.08 }); foley(i, "cut", 0.34, { speed: 1.4, delay: 0.15 }); } },
  "crescent-rush": { charge: (i) => { foley(i, "draw", 0.5, { speed: 0.8 }); }, attack: (i) => { foley(i, "swingHard", 0.8, { speed: 0.68 }); i.air(500, 3600, 0.42, 0.34, { attack: 0.2, q: 2 }); }, impact: (i) => { foley(i, "cut", 0.8, { speed: 0.78 }); foley(i, "clash", 0.4, { speed: 0.85, hall: 0.3 }); i.drum(52, 0.6, 0.5); }, finish: (i) => { i.steel(880, 1.2, 0.1, { delay: 0.2 }); } },
  "read-the-blade": { attack: (i) => { i.air(300, 1400, 0.5, 0.2, { attack: 0.38 }); i.steel(1760, 1.2, 0.18, { delay: 0.12 }); i.bell(880, 1.3, 0.09, { delay: 0.34 }); } },
  // ───────────── Ninjutsu ─────────────
  "first-seal": { attack: (i) => { many(3, 0.05, (_, d) => paper(i, d)); i.bell(1174.66, 0.5, 0.05, { delay: 0.08 }); }, impact: (i) => { i.wood(1300, 0.34); paper(i, 0, 0.5); i.tone("sine", 220, 247, 0.5, 0.18, { attack: 0.06 }); i.bell(440, 0.8, 0.1, { delay: 0.05 }); } },
  "second-seal": { attack: (i) => { i.tone("triangle", 196, 784, 0.34, 0.17, { attack: 0.2 }); i.crackle(3000, 5200, 0.3, 0.5); paper(i, 0.1); }, impact: (i) => { foley(i, "punchHard", 0.4, { speed: 1.15 }); i.air(4200, 700, 0.3, 0.46, { attack: 0.001 }); many(5, 0.05, (_, d) => paper(i, 0.08 + d, 0.3)); i.bell(659.25, 0.9, 0.1); } },
  cataclysm: {
    charge: (i) => { foley(i, "surge", 0.4); },
    attack: (i) => { [293.66, 349.23, 440, 587.33, 698.46].forEach((p, n) => { i.bell(p, 0.9, 0.09, { delay: n * 0.07 }); paper(i, n * 0.07); }); i.tone("sawtooth", 55, 180, 0.5, 0.12, { attack: 0.35 }); },
    impact: (i, e) => { foley(i, hard(e), 0.75, { speed: 0.72 }); i.drum(38, 1.4, 0.75, { hall: 0.3 }); i.crackle(1200, 2400, 0.8, 0.6, { delay: 0.1 }); },
    finish: (i, e) => { foley(i, hard(e), 0.35, { speed: 0.55, delay: 0.3, hall: 0.4 }); rubble(i, 8, 0.4); },
  },
  "paper-ward": { attack: (i) => { many(9, 0.055, (n, d) => paper(i, d, 0.28 + n * 0.02)); i.bell(523.25, 1, 0.1, { delay: 0.3 }); i.wood(700, 0.26, { delay: 0.5 }); } },
  // ───────────── Genjutsu ─────────────
  "needle-fan": { attack: (i) => { i.wood(1500, 0.3); i.air(1800, 3600, 0.08, 0.4); many(7, 0.022, (_, d) => i.air(5200, 7400, 0.045, 0.4, { delay: 0.07 + d, q: 4 })); }, impact: (i) => { many(7, 0.03, (_, d) => { i.steel(2600 + Math.random() * 1500, 0.14, 0.15, { delay: d }); i.wood(820 + Math.random() * 300, 0.16, { delay: d }); }); } },
  "false-step": { attack: (i) => { foley(i, "vanish", 0.7, { speed: 0.78 }); i.air(2600, 420, 0.3, 0.3, { q: 2 }); foley(i, "vanish", 0.5, { speed: 1.35, delay: 0.24 }); } },
  "mirage-knot": { attack: (i) => { i.tone("sine", 523.25, 392, 0.7, 0.13, { attack: 0.1, hall: 0.4 }); i.tone("sine", 529, 399, 0.7, 0.13, { attack: 0.1, hall: 0.4 }); i.flute(698.46, 466.16, 0.6, 0.08); }, impact: (i) => { i.tone("sine", 320, 84, 0.4, 0.34); i.drum(58, 0.4, 0.4, { delay: 0.05 }); i.air(900, 300, 0.2, 0.3, { q: 2 }); } },
  "thousand-petals": { attack: (i) => { i.air(1700, 5200, 0.75, 0.3, { attack: 0.35, q: 2 }); many(8, 0.07, (_, d) => i.steel(2400 + Math.random() * 1600, 0.25, 0.05, { delay: d })); }, impact: (i) => { many(8, 0.04, (_, d) => foley(i, "cut", 0.24, { speed: 1.35 + Math.random() * 0.5, delay: d })); i.air(5200, 1800, 0.5, 0.26, { q: 1.5 }); } },
  // ───────────── Taijutsu ─────────────
  sunder: { attack: (i) => { i.air(260, 1700, 0.14, 0.5, { attack: 0.04 }); foley(i, "swing", 0.45, { speed: 0.66 }); }, impact: (i) => { foley(i, "punchHard", 0.65, { speed: 0.86 }); i.steel(880, 0.35, 0.22); i.wood(210, 0.5, { delay: 0.02 }); rubble(i, 3, 0.06, 0.2); } },
  bulwark: { attack: (i) => { i.steel(420, 1.3, 0.34); i.steel(630, 1.1, 0.2, { delay: 0.05 }); i.drum(68, 0.6, 0.5); i.tone("triangle", 98, 110, 0.7, 0.16, { attack: 0.1 }); } },
  "answering-stance": { attack: (i) => { foley(i, "thud", 0.45, { speed: 1.35 }); i.air(900, 2600, 0.1, 0.34, { delay: 0.05 }); i.steel(1320, 0.9, 0.15, { delay: 0.16 }); i.string(220, 0.9, 0.24, { delay: 0.16 }); } },
  "mountain-fall": {
    charge: (i) => { i.drum(60, 0.4, 0.4); i.air(180, 1700, 0.55, 0.5, { attack: 0.35 }); }, attack: (i) => { foley(i, "swingHard", 0.7, { speed: 0.58 }); i.air(1900, 220, 0.3, 0.45, { attack: 0.08 }); },
    impact: (i) => { foley(i, "stoneHard", 0.75, { speed: 0.66 }); foley(i, "punchHard", 0.5, { speed: 0.8 }); i.drum(36, 1.6, 0.75); }, finish: (i) => { rubble(i, 11, 0.22); i.air(160, 60, 1, 0.4, { delay: 0.2, filter: "lowpass" }); },
  },
  // ───────────── Fire ─────────────
  "cinder-kiss": { attack: (i) => { foley(i, "ember", 0.4, { speed: 1.35 }); i.air(700, 1900, 0.2, 0.28); }, impact: (i) => { i.crackle(2600, 1700, 0.65, 0.7); i.air(1500, 500, 0.22, 0.34); } },
  "kiln-breath": { charge: (i) => { i.air(110, 380, 0.4, 0.45, { filter: "lowpass", attack: 0.34 }); }, attack: (i) => { foley(i, "emberHard", 0.5, { speed: 0.72 }); i.air(180, 1000, 0.8, 0.5, { filter: "lowpass", attack: 0.16 }); }, impact: (i) => { foley(i, "emberHard", 0.5, { speed: 0.88 }); i.drum(48, 0.9, 0.55); i.crackle(1500, 2600, 1, 0.7, { delay: 0.08 }); }, finish: (i) => { i.crackle(2400, 1200, 1.1, 0.35, { delay: 0.45 }); } },
  // ───────────── Wind ─────────────
  "briar-seal": { attack: (i) => { i.air(2800, 7000, 0.15, 0.5, { q: 3.5, attack: 0.05 }); i.flute(1760, 2217, 0.14, 0.07); }, impact: (i) => { foley(i, "cut", 0.42, { speed: 1.55 }); i.air(6400, 2600, 0.2, 0.3, { q: 2 }); } },
  "splitting-root": { charge: (i) => { i.air(400, 1500, 0.4, 0.24, { attack: 0.34, q: 2 }); }, attack: (i) => { many(3, 0.12, (n, d) => i.air(900 + n * 500, 4200 + n * 700, 0.2, 0.36, { delay: d, q: 2, attack: 0.08 })); foley(i, "thornHard", 0.4); }, impact: (i) => { foley(i, "thornHard", 0.6, { speed: 0.85 }); [1.1, 1.3, 1.5].forEach((speed, n) => foley(i, "cut", 0.34, { speed, delay: n * 0.06 })); i.drum(64, 0.5, 0.45); } },
  // ───────────── Earth ─────────────
  "pebble-omen": { attack: (i) => { many(5, 0.04, (n, d) => i.wood(300 + n * 60, 0.3, { delay: d })); i.air(300, 900, 0.2, 0.3, { filter: "lowpass" }); }, impact: (i) => { foley(i, "stone", 0.5, { speed: 1.35 }); rubble(i, 5, 0.03, 0.34); } },
  "falling-gate": { charge: (i) => { foley(i, "stone", 0.35, { speed: 0.6 }); }, attack: (i) => { foley(i, "stoneHard", 0.35, { speed: 0.5 }); i.air(60, 210, 0.75, 0.55, { filter: "lowpass", attack: 0.45 }); }, impact: (i) => { foley(i, "stoneHard", 0.85, { speed: 0.6 }); i.drum(34, 1.8, 0.85); i.wood(150, 0.6); }, finish: (i) => { rubble(i, 9, 0.26); } },
  // ───────────── Lightning ─────────────
  "static-thread": { attack: (i) => { i.tone("sawtooth", 1700, 3300, 0.12, 0.09); i.crackle(5000, 7200, 0.26, 1.5, { attack: 0.002 }); }, impact: (i) => { foley(i, "storm", 0.5, { speed: 1.4 }); i.tone("square", 110, 98, 0.2, 0.07); } },
  skybreak: { charge: (i) => { i.crackle(2600, 5200, 0.45, 0.9, { attack: 0.3 }); }, attack: (i) => { i.tone("sawtooth", 90, 760, 0.5, 0.11, { attack: 0.36 }); i.crackle(3800, 6800, 0.4, 1.3, { attack: 0.2 }); }, impact: (i) => { foley(i, "stormHard", 0.75, { speed: 0.8, hall: 0.35 }); i.drum(38, 1.4, 0.7, { delay: 0.05 }); }, finish: (i) => { i.air(160, 60, 1.5, 0.5, { filter: "lowpass", delay: 0.3, hall: 0.4 }); } },
  // ───────────── Water ─────────────
  undertow: { attack: (i) => { i.air(1100, 240, 0.6, 0.5, { filter: "lowpass", attack: 0.3 }); foley(i, "tide", 0.35, { speed: 0.78 }); }, impact: (i) => { foley(i, "tide", 0.6, { speed: 0.88 }); i.tone("sine", 250, 66, 0.55, 0.3); } },
  "drowned-moon": { charge: (i) => { i.bell(196, 1.4, 0.13); }, attack: (i) => { foley(i, "tideHard", 0.4, { speed: 0.6 }); i.air(160, 900, 0.7, 0.5, { filter: "lowpass", attack: 0.5 }); }, impact: (i) => { foley(i, "tideHard", 0.8, { speed: 0.76 }); i.drum(42, 1.1, 0.6); i.air(3200, 500, 1, 0.28, { delay: 0.08 }); }, finish: (i) => { i.air(1400, 300, 0.9, 0.22, { delay: 0.5, attack: 0.2 }); } },

  // ───────────── Foes ─────────────
  whirl: { attack: (i) => { many(3, 0.12, (n, d) => foley(i, "swingHard", 0.45, { speed: 0.5 + n * 0.08, delay: d })); i.wood(170, 0.3, { delay: 0.06 }); }, impact: (i) => { i.wood(165, 0.7); i.wood(240, 0.5, { delay: 0.03 }); foley(i, "punchHard", 0.45, { speed: 0.8 }); } },
  "wind-up": { attack: (i) => { many(7, 0.075, (n, d) => i.wood(230 + n * 30, 0.34, { delay: d })); i.tone("triangle", 84, 130, 0.6, 0.16, { attack: 0.3 }); } },
  "molten-bite": { attack: (i) => { foley(i, "maul", 0.5, { speed: 0.85 }); i.crackle(1400, 2400, 0.3, 0.4); }, impact: (i) => { foley(i, "maul", 0.6, { speed: 1.2 }); i.wood(900, 0.34); i.crackle(3000, 1800, 0.5, 0.6, { delay: 0.05 }); } },
  pounce: { attack: (i) => { foley(i, "swingHard", 0.5, { speed: 0.9 }); many(4, 0.03, (_, d) => i.air(1800, 900, 0.04, 0.34, { delay: d })); }, impact: (i) => { foley(i, "maul", 0.7, { speed: 0.8 }); foley(i, "thud", 0.5, { delay: 0.04 }); } },
  "dirty-cut": { attack: (i) => { i.air(900, 320, 0.16, 0.44, { q: 0.6 }); foley(i, "swing", 0.5, { speed: 1.4, delay: 0.04 }); }, impact: (i) => { foley(i, "cut", 0.6, { speed: 1.12 }); i.air(2400, 1100, 0.14, 0.24, { delay: 0.05 }); } },
  "smoke-pellet": { attack: (i) => { foley(i, "punch", 0.36, { speed: 1.6 }); i.air(1500, 420, 1, 0.42, { attack: 0.05, q: 0.5 }); } },
  "raise-the-hammer": { attack: (i) => { i.steel(260, 1.3, 0.4); i.tone("triangle", 66, 112, 0.8, 0.22, { attack: 0.5 }); i.drum(54, 0.6, 0.45, { delay: 0.45 }); } },
  "anvil-drop": { attack: (i) => { foley(i, "swingHard", 0.8, { speed: 0.5 }); }, impact: (i) => { i.steel(520, 1.6, 0.5, { hall: 0.3 }); foley(i, "stoneHard", 0.6, { speed: 0.76 }); i.drum(38, 1.2, 0.7); }, finish: (i) => { i.steel(780, 1.2, 0.12, { delay: 0.25 }); rubble(i, 7, 0.24); } },
  "slag-plate": { attack: (i) => { i.air(3600, 1200, 0.6, 0.26, { q: 0.5 }); i.crackle(1800, 1000, 0.5, 0.4); i.steel(340, 1, 0.3, { delay: 0.3 }); i.steel(510, 0.8, 0.2, { delay: 0.38 }); } },
  "ember-dust": { attack: (i) => { many(6, 0.05, (_, d) => i.air(700, 1500, 0.05, 0.34, { delay: d })); i.crackle(3400, 4600, 0.4, 0.3); }, impact: (i) => { i.crackle(3200, 2200, 0.45, 0.6); i.air(2600, 1300, 0.2, 0.22); } },
  flashover: { attack: (i) => { i.air(600, 5200, 0.36, 0.34, { attack: 0.3 }); i.crackle(4000, 5600, 0.3, 0.4); }, impact: (i) => { foley(i, "emberHard", 0.65, { speed: 1.15 }); i.air(280, 60, 0.5, 0.6, { filter: "lowpass", attack: 0.02 }); } },
  flutter: { attack: (i) => { many(10, 0.045, (n, d) => i.air(600 + (n % 3) * 220, 1400, 0.045, 0.36, { delay: d })); } },
  "stolen-toll": { attack: (i) => { i.bell(220, 1.1, 0.24, { attack: 0.05 }); i.air(400, 160, 0.5, 0.3, { filter: "lowpass" }); }, impact: (i) => { i.bell(164.81, 1, 0.26); foley(i, "storm", 0.34, { speed: 1.2 }); } },
  "unmaking-chord": { attack: (i) => { [220, 233.08, 311.13].forEach((p, n) => i.bell(p, 1.3, 0.16, { attack: 0.2, delay: n * 0.05 })); }, impact: (i) => { [233.08, 246.94, 349.23].forEach((p) => i.bell(p, 1.1, 0.14)); foley(i, "stormHard", 0.5, { speed: 0.92 }); } },
  hush: { attack: (i) => { i.air(3400, 120, 0.65, 0.42, { attack: 0.5, filter: "lowpass" }); i.tone("sine", 660, 110, 0.6, 0.1, { attack: 0.3 }); }, impact: (i) => { i.drum(44, 0.6, 0.6); i.tone("sine", 3100, 3040, 0.7, 0.04, { attack: 0.05 }); } },
  "wool-and-wax": { attack: (i) => { many(4, 0.12, (_, d) => i.air(420, 200, 0.14, 0.5, { delay: d, filter: "lowpass", attack: 0.05 })); i.wood(200, 0.34, { delay: 0.45 }); i.bell(110, 0.9, 0.12, { delay: 0.45 }); } },
  "raking-coals": { attack: (i) => { i.steel(700, 0.4, 0.28); i.air(1800, 800, 0.3, 0.34, { q: 0.6 }); many(5, 0.05, (_, d) => i.wood(420 + Math.random() * 300, 0.24, { delay: 0.1 + d })); }, impact: (i) => { foley(i, "ember", 0.5, { speed: 0.8 }); i.crackle(1800, 1100, 0.8, 0.8); rubble(i, 5, 0.04, 0.24); } },
  glaze: { attack: (i) => { i.air(900, 300, 0.5, 0.3, { filter: "lowpass", attack: 0.2 }); [1568, 1975.5, 2349.3].forEach((p, n) => i.steel(p, 0.9, 0.11, { delay: 0.15 + n * 0.1 })); i.crackle(3000, 1400, 0.5, 0.3); } },
  "draw-breath": { attack: (i) => { i.air(60, 460, 1.4, 0.8, { filter: "lowpass", attack: 1.1 }); i.tone("sawtooth", 41, 62, 1.4, 0.14, { attack: 1 }); i.crackle(900, 1900, 1.3, 0.4, { attack: 0.9 }); } },
  "open-the-kiln": {
    attack: (i) => { i.steel(180, 1.5, 0.5); i.tone("sawtooth", 210, 130, 0.5, 0.1, { attack: 0.1 }); foley(i, "emberHard", 0.6, { speed: 0.6 }); },
    impact: (i) => { foley(i, "emberHard", 0.85, { speed: 0.58, hall: 0.3 }); i.drum(33, 2, 0.9); i.crackle(1100, 2200, 1.4, 0.8, { delay: 0.1 }); }, finish: (i) => { i.air(120, 50, 1.6, 0.5, { filter: "lowpass", delay: 0.3 }); i.steel(165, 1.2, 0.2, { delay: 0.5 }); },
  },
} as const satisfies Record<string, Jutsu>;
/** Needles and dust are quiet by nature, and would drown beneath the blow. Measured, so that every jutsu can be made out. */
const LOUDER: Partial<Record<string, Partial<Record<Moment, number>>>> = {
  quickdraw: { impact: 3.3 }, lacerate: { impact: 1.6 }, "crescent-rush": { charge: 1.3, finish: 1.8 }, "read-the-blade": { attack: 1.3 },
  "first-seal": { attack: 2.6, impact: 1.3 }, "second-seal": { attack: 2.1, impact: 1.4 }, cataclysm: { attack: 1.2 }, "paper-ward": { attack: 1.4 },
  "needle-fan": { attack: 2.0, impact: 1.7 }, "thousand-petals": { attack: 1.5, impact: 2.1 }, sunder: { attack: 1.2 }, "cinder-kiss": { attack: 1.2, impact: 3.4 },
  "kiln-breath": { finish: 1.2 }, "briar-seal": { attack: 2.5, impact: 3.4 }, "splitting-root": { charge: 1.5, attack: 1.2 }, "pebble-omen": { impact: 1.3 },
  "static-thread": { attack: 2.8, impact: 1.9 }, skybreak: { charge: 1.4, attack: 1.8 }, whirl: { impact: 1.2 }, "molten-bite": { impact: 1.3 },
  "dirty-cut": { attack: 1.2, impact: 2.6 }, "ember-dust": { attack: 3.0, impact: 3.4 }, flashover: { attack: 1.6 }, flutter: { attack: 2.5 },
  hush: { attack: 1.8 }, "raking-coals": { attack: 1.4 }, glaze: { attack: 1.3 },
};
export const levelOf = (id: string, moment: Moment): number => 1.35 * (LOUDER[id]?.[moment] ?? 1);
/** The id of an action, as the content names it for good. */
export type JutsuId = keyof typeof JUTSU_SOUNDS;
export const jutsuSound = (id: string, moment: Moment): Recipe | undefined => (JUTSU_SOUNDS as Record<string, Jutsu>)[id]?.[moment];
