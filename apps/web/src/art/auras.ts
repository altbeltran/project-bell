import type { Appearance } from "@bell/content";
import type { Element } from "@bell/engine";
import { GOLD, dark, light, limb } from "./pen.ts";
import type { Pen, Point } from "./pen.ts";
import { ELEMENT_COLOR } from "./palette.ts";

// Light, wind and water around a ninja. Decoration only: a fight never asks about it. Auras have no ink line, because
// they are light and not things. `behind` is drawn behind the whole body, `before` floats in front of it.

interface Aura { behind: (p: Pen) => void; before?: (p: Pen) => void }
const glow = (p: Pen, d: string, fill: string, opacity: number) => p.add(`<path d="${d}" fill="${fill}" opacity="${opacity}"/>`);
/** The air itself, lit around the body and gone before the edge of the canvas. */
const halo = (p: Pen, color: string, strength = 0.5) =>
  p.add(`<radialGradient id="halo"><stop offset=".25" stop-color="${color}" stop-opacity="${strength}"/><stop offset=".7" stop-color="${color}" stop-opacity="${strength * 0.32}"/><stop offset="1" stop-color="${color}" stop-opacity="0"/></radialGradient><ellipse cx="248" cy="400" rx="226" ry="312" fill="url(#halo)"/>`);

// ───────────── Flames ─────────────

/** Tongues that rise from the ground around the body. Root in the middle, reach, half the width at the root, and bend. */
const TONGUES: readonly (readonly [x: number, y: number, tx: number, ty: number, w: number, bend: number])[] = [
  [96, 690, 52, 520, 30, -0.16], [140, 694, 84, 396, 38, -0.14], [176, 690, 118, 268, 44, -0.12], [214, 690, 172, 130, 50, -0.08], [252, 690, 262, 60, 56, 0.05], [292, 690, 338, 140, 50, 0.09], [328, 690, 392, 274, 44, 0.12], [362, 692, 424, 412, 36, 0.14], [398, 690, 440, 536, 26, 0.16],
];
/** One tongue: two roots, a tip, and how far it bends. */
type Tongue = readonly [ax: number, ay: number, tx: number, ty: number, bx: number, by: number, bend: number];
const lick = ([ax, ay, tx, ty, bx, by, bend]: Tongue): string => {
  const mx = (ax + bx) / 2, my = (ay + by) / 2, side = (x: number, y: number) => `${(x + (tx - x) * 0.5 - (ty - my) * bend + (x - mx) * 0.7).toFixed(1)} ${(y + (ty - y) * 0.5 + (tx - mx) * bend + (y - my) * 0.7).toFixed(1)}`, s = (x: number, y: number) => `${x.toFixed(1)} ${y.toFixed(1)}`;
  return `M${s(ax, ay)}Q${side(ax, ay)} ${s(tx, ty)}Q${side(bx, by)} ${s(bx, by)}Z`;
};
const tongues = (k: number, wide: number): Tongue[] => TONGUES.map(([x, y, tx, ty, w, bend]) => [x - w * wide, y, x + (tx - x) * (0.5 + k * 0.5), y + (ty - y) * k, x + w * wide, y, bend]);
const flames: Aura = {
  behind: (p) => {
    halo(p, ELEMENT_COLOR.ember);
    // Fire has no lower edge: it thins out where it touches the ground
    p.add(`<linearGradient id="ground" gradientUnits="userSpaceOnUse" x1="0" y1="636" x2="0" y2="706"><stop stop-color="#fff"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></linearGradient><mask id="fire" maskUnits="userSpaceOnUse" x="0" y="0" width="480" height="720"><rect width="480" height="720" fill="url(#ground)"/></mask><g mask="url(#fire)">`);
    for (const [k, wide, fill, o] of [[1, 1, "#e8451f", 0.72], [0.78, 0.74, "#ff8a2e", 0.85], [0.54, 0.5, "#ffd05e", 0.9]] as const) for (const l of tongues(k, wide)) glow(p, lick(l), fill, o);
    p.add("</g>");
  },
  before: (p) => {
    for (const [x, y, s] of [[74, 330, 1], [128, 196, 0.8], [392, 220, 0.9], [420, 372, 1.1], [350, 92, 0.7], [60, 470, 0.8], [180, 96, 0.6]] as const) p.add(`<path transform="translate(${x} ${y}) scale(${s})" d="M0 -16C10 -4 10 8 0 14C-10 8 -6 -2 0 -16Z" fill="#ff9a3a"/><path transform="translate(${x} ${y + 3}) scale(${s * 0.5})" d="M0 -16C10 -4 10 8 0 14C-10 8 -6 -2 0 -16Z" fill="#ffe9a0"/>`);
    for (const l of [[96, 704, 78, 628, 122, 704, -0.14], [150, 706, 142, 650, 176, 706, 0.12], [300, 706, 316, 646, 330, 706, 0.12], [360, 704, 384, 616, 392, 704, 0.14]] as const) { glow(p, lick(l), "#ff8a2e", 0.9); glow(p, lick([l[0] + 6, l[1], l[2] + (l[4] - l[0]) * 0.1, l[3] + 28, l[4] - 6, l[5], l[6]]), "#ffd05e", 0.95); }
  },
};

// ───────────── Currents ─────────────

/** A ribbon along part of a tilted ring around the body. Angles in turns, zero at the right, forwards through the front. */
function ribbon(p: Pen, y: number, rx: number, ry: number, from: number, to: number, width: number, tilt = -0.12): void {
  const n = 9, at = (t: number): Point => { const a = (from + (to - from) * t) * Math.PI * 2, x = Math.cos(a) * rx; return [248 + x, y + Math.sin(a) * ry + x * tilt]; };
  const points = Array.from({ length: n }, (_, i) => at(i / (n - 1))), widths = points.map((_, i) => 2 + width * Math.sin((i / (n - 1)) * Math.PI) ** 0.7);
  const water = ELEMENT_COLOR.tide, up = (by: number) => points.map(([x, yy]) => [x, yy - by] as Point);
  glow(p, limb(points, widths), "#2f8fc4", 0.92);
  glow(p, limb(up(width * 0.16), widths.map((w) => w * 0.58)), water, 0.95);
  glow(p, limb(up(width * 0.34), widths.map((w) => w * 0.16)), "#f2feff", 0.95);
}
const drop = (p: Pen, x: number, y: number, s: number) => p.add(`<g transform="translate(${x} ${y}) scale(${s})"><path d="M0 -15C8 -4 10 2 10 7A10 10 0 0 1 -10 7C-10 2 -8 -4 0 -15Z" fill="#4fb4dc"/><path d="M4 0C7 5 6 9 3 12C5 7 5 4 4 0Z" fill="#f2feff"/></g>`);
const currents: Aura = {
  behind: (p) => {
    halo(p, ELEMENT_COLOR.tide);
    ribbon(p, 640, 188, 34, 0.5, 1.02, 30, 0);
    ribbon(p, 470, 176, 44, 0.48, 1, 26);
    ribbon(p, 262, 168, 40, 0.5, 1.03, 22, 0.14);
  },
  before: (p) => {
    ribbon(p, 640, 188, 34, 0.0, 0.5, 34, 0);
    ribbon(p, 470, 176, 44, 0.02, 0.2, 24);
    ribbon(p, 470, 176, 44, 0.36, 0.5, 24);
    for (const [x, y, s] of [[66, 376, 1], [420, 300, 1.1], [96, 206, 0.8], [392, 150, 0.7], [440, 560, 0.9], [46, 560, 0.7]] as const) drop(p, x, y, s);
  },
};

// ───────────── Lightning ─────────────

const bolt = (p: Pen, d: string, w: number) => p.line(d, w * 3.2, ELEMENT_COLOR.storm, 0.32).line(d, w * 1.7, "#8c6cf0", 0.95).line(d, w * 0.72, "#ffffff");
const sparks: Aura = {
  behind: (p) => {
    halo(p, ELEMENT_COLOR.storm);
    bolt(p, "M150 40L118 132L152 146L92 262L128 272L48 420L92 426L40 560", 6);
    bolt(p, "M352 58L376 148L344 164L404 266L372 282L440 398L404 410L446 548", 6);
    bolt(p, "M118 132L70 158L82 186L44 214M404 266L444 248L436 222", 3.6);
    bolt(p, "M92 426L132 470L104 508L150 566M404 410L372 470L398 512L362 580", 3.6);
  },
  before: (p) => { bolt(p, "M66 640L112 628L128 654L176 638L196 664", 3.4); bolt(p, "M300 662L336 640L356 658L404 630L436 648", 3.4); bolt(p, "M72 300L104 318L92 340L126 352", 2.8); bolt(p, "M398 190L372 208L388 226L356 244", 2.8); },
};

// ───────────── Stones ─────────────

const rock = (p: Pen, x: number, y: number, s: number, turn: number) => p.group(`translate(${x} ${y}) rotate(${turn}) scale(${s})`, () => {
  const c = "#8d7458";
  p.shape("M-26 -8L-10 -26L14 -22L28 -4L20 18L-6 26L-24 12Z", c, [["M-30 -30L-10 -26L-2 -2L-6 28H-30Z", dark(c, 0.46)], ["M-2 -2L20 18L-6 28Z", dark(c, 0.28)], ["M-10 -26L14 -22L28 -4L-2 -2Z", light(c, 0.42)]], 2.4, "#3a2830").line("M-2 -2L6 8L2 18", 2.6, "#ffd27a");
});
const stones: Aura = {
  behind: (p) => {
    halo(p, ELEMENT_COLOR.stone);
    glow(p, "M30 692C60 640 110 656 150 640C200 622 300 622 346 640C390 656 440 640 466 692Z", "#c9a878", 0.6);
    for (const [x, y, s, t] of [[92, 250, 1, -14], [400, 232, 1.15, 22], [54, 420, 1.3, 30], [438, 440, 1.2, -24], [150, 110, 0.7, 40], [352, 104, 0.8, -30], [84, 590, 1.05, 10]] as const) rock(p, x, y, s, t);
  },
  before: (p) => { for (const [x, y, s, t] of [[122, 676, 0.7, 12], [408, 650, 1, -12], [366, 690, 0.55, 40], [44, 664, 0.8, -30]] as const) rock(p, x, y, s, t); },
};

// ───────────── Leaves ─────────────

const leaf = (p: Pen, x: number, y: number, s: number, turn: number) => p.add(`<g transform="translate(${x} ${y}) rotate(${turn}) scale(${s})"><path d="M-20 0C-10 -13 10 -13 22 0C10 11 -10 11 -20 0Z" fill="#6cc487"/><path d="M-20 0C-10 11 10 11 22 0Z" fill="#33805a"/><path d="M-26 1L16 0" stroke="#e4ffe9" stroke-width="1.8" fill="none"/></g>`);
const gust = (p: Pen, d: string, w: number) => p.line(d, w * 2.2, ELEMENT_COLOR.thorn, 0.3).line(d, w, "#e4ffe9", 0.9);
const leaves: Aura = {
  behind: (p) => {
    halo(p, ELEMENT_COLOR.thorn);
    gust(p, "M52 610C90 520 380 560 436 450C462 392 410 352 370 372", 5);
    gust(p, "M62 420C60 330 350 380 412 262C430 210 384 184 354 210", 4.4);
    gust(p, "M108 230C110 160 300 190 352 104C362 70 326 54 308 78", 3.8);
    for (const [x, y, s, t] of [[88, 330, 1.1, -30], [420, 330, 1.2, 40], [150, 130, 0.9, 20], [386, 140, 1, -50], [58, 520, 1, 60], [440, 540, 1.1, 10]] as const) leaf(p, x, y, s, t);
  },
  before: (p) => { gust(p, "M96 676C170 712 340 704 420 640", 4); for (const [x, y, s, t] of [[72, 640, 1.1, -20], [404, 620, 1, 30], [60, 244, 0.8, 70], [436, 236, 0.8, -10], [366, 690, 0.9, 8]] as const) leaf(p, x, y, s, t); },
};

// ───────────── Echoes ─────────────

const smallBell = (p: Pen, x: number, y: number, s: number, turn: number) => p.group(`translate(${x} ${y}) rotate(${turn}) scale(${s})`, () => p.shape("M-20 12C-12 2 -14 -10 -12 -18C-10 -34 10 -34 12 -18C14 -10 12 2 20 12Z", GOLD, [["M-24 -36H-6V16H-24Z", dark(GOLD, 0.36)], ["M5 -28H9V10H7Z", "#fff3c4"]], 2.6).dot(0, 17, 4.6, dark(GOLD, 0.5)));
const echoes: Aura = {
  behind: (p) => {
    halo(p, "#ffd884", 0.42);
    // What a bell leaves in the air: rings that are never quite closed
    for (const [r, w, dash, turn, o] of [[214, 5, "210 40 90 40", 10, 0.7], [186, 12, "300 46 60 30", 200, 0.9], [156, 4, "120 26", 60, 0.75]] as const) p.add(`<circle cx="248" cy="250" r="${r}" fill="none" stroke="#ffcf6e" stroke-width="${w}" stroke-dasharray="${dash}" stroke-linecap="round" transform="rotate(${turn} 248 250)" opacity="${o}"/>`);
    for (let i = 0; i < 12; i++) p.add(`<path d="M248 76l5 14l-5 12l-5 -12Z" fill="#fff0c0" transform="rotate(${i * 30} 248 250)" opacity=".9"/>`);
  },
  before: (p) => { smallBell(p, 66, 330, 1.05, -14); smallBell(p, 430, 316, 1.15, 12); smallBell(p, 104, 120, 0.8, -20); smallBell(p, 396, 118, 0.8, 18); p.add(`<ellipse cx="248" cy="690" rx="178" ry="20" fill="none" stroke="#ffcf6e" stroke-width="4" stroke-dasharray="150 30" opacity=".8"/>`); },
};

export type AuraId = Exclude<Appearance["aura"], "none">;
/** What the chakra of somebody looks like who has not chosen an aura. */
export const AURA_OF: Record<Element, AuraId> = { ember: "flames", tide: "currents", storm: "sparks", stone: "stones", thorn: "leaves" };
export const AURAS: Record<AuraId, Aura> = { flames, currents, sparks, stones, leaves, echoes };
/** Nothing for "none" and for an aura that no longer exists. */
export const auraOf = (look: Appearance): Aura | undefined => (AURAS as Record<string, Aura | undefined>)[look.aura];
