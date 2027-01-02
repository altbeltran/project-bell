import { LETTERS } from "./letters.ts";

// The identity of SHADOWTOLL. The letters are drawn in letters.ts, not set in a font. The logo itself is a model made of them:
// logo.py builds and renders it in Blender, and logo_ink.py puts the layers together.

const GOLD = "#f2b33d", PALE = "#fff0b8", DEEP = "#ee7a2c", RED = "#d8402a", NIGHT = "#2b1628", PAPER = "#fff6e2";

/** Letters in a row. All dark edges lie under all letters, so that points can reach over a neighbour. */
export function word(text: string, x: number, y: number, height: number, gap: number, fill: string, low: string, line: number): { svg: string; width: number } {
  const k = height / 100;
  let at = 0, edges = "", faces = "";
  for (const c of text) {
    const [w, d] = LETTERS[c]!, put = `transform="translate(${(x + at).toFixed(1)} ${y}) scale(${k})"`;
    edges += `<path ${put} d="${d}" fill="${NIGHT}" stroke="${NIGHT}" stroke-width="${line / k}" stroke-linejoin="miter" stroke-miterlimit="3"/>`;
    // One cut runs through the word: below it the letters lie in the shade
    faces += `<g ${put}><path d="${d}" fill="${fill}" fill-rule="evenodd"/><path d="${d}" fill="${low}" fill-rule="evenodd" clip-path="url(#low)"/></g>`;
    at += (w + gap) * k;
  }
  return { svg: edges + faces, width: at - gap * k };
}

const gradient = `<linearGradient id="gold" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${PALE}"/><stop offset=".5" stop-color="${GOLD}"/><stop offset="1" stop-color="${DEEP}"/></linearGradient>`;

/** A bell inside a broken ring: the border between the realms, and the cut through it. 200 × 200. */
const mark = (gold: string, red: string, dark: string) => `
<path d="M118 11A90 90 0 1 0 189 88L172 92A73 73 0 1 1 113 28Z" fill="${red}"/>
<path d="M196 4L150 44L158 52L122 88L112 78L160 30Z" fill="${gold}"/>
<path d="M50 148C64 134 67 118 67 98C67 70 80 54 100 54C120 54 133 70 133 98C133 118 136 134 150 148Z" fill="${gold}"/>
<path d="M67 112H133M64 128H136" stroke="${dark}" stroke-width="5"/><path d="M92 54C92 42 108 42 108 54" fill="none" stroke="${gold}" stroke-width="7"/>
<path d="M88 152H112L100 168Z" fill="${gold}"/><path d="M100 60C84 64 78 80 78 104" fill="none" stroke="${dark}" stroke-width="4" opacity=".35"/>`;

export const open = (w: number, h: number, inner: string) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}"><defs>${gradient}<clipPath id="low"><path d="M-30 74L120 38V130H-30Z"/></clipPath></defs>${inner}</svg>\n`;
export const BRAND: Record<string, () => string> = {
  emblem: () => open(200, 200, mark("url(#gold)", RED, NIGHT)),
  "emblem-light": () => open(200, 200, mark(PAPER, PAPER, NIGHT)),
  icon: () => open(200, 200, `<rect width="200" height="200" rx="36" fill="${NIGHT}"/><g transform="translate(16 16) scale(.84)">${mark(GOLD, RED, NIGHT)}</g>`),
};

// ───────────── Frames for panels and buttons ─────────────
// Used as border images: the corners stay as drawn and the middle stretches. Wood, brass and paper, with the same
// ink line as the people and places. One blow has cut two corners off.

const INK = "#2b1628";
const frame = (w: number, h: number, inner: string, defs = "") => `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}"><defs>${defs}</defs>${inner}</svg>\n`;
const cut = (inset: number, size: number, c: number) => `M${inset} ${inset}H${size - inset - c}L${size - inset} ${inset + c}V${size - inset}H${inset + c}L${inset} ${size - inset - c}Z`;
const shades = (id: string, top: string, bottom: string, alpha = 1) => `<linearGradient id="${id}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${top}" stop-opacity="${alpha}"/><stop offset="1" stop-color="${bottom}" stop-opacity="${alpha}"/></linearGradient>`;

/** A sheet on a wooden frame, with a brass stud in the two whole corners. */
const panel = (paper: readonly [string, string], wood: readonly [string, string, string], alpha = 1) =>
  frame(96, 96, `<path d="${cut(2, 96, 17)}" fill="url(#w)" stroke="${INK}" stroke-width="3.4" stroke-linejoin="round"/><path d="M5 5.500H77L90.500 19" fill="none" stroke="${wood[2]}" stroke-width="2.4" stroke-linecap="round"/>
<path d="${cut(11, 96, 13)}" fill="url(#p)" stroke="${INK}" stroke-width="2.2" stroke-linejoin="round"/><path d="M14 14.500H71" stroke="#fff" stroke-width="2" opacity=".45"/>
${[[8, 8], [88, 88]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="5.200" fill="${GOLD}" stroke="${INK}" stroke-width="2"/><circle cx="${x! + 1.3}" cy="${y! - 1.5}" r="1.500" fill="#fff6d8"/>`).join("")}`, shades("w", wood[0], wood[1]) + shades("p", paper[0], paper[1], alpha));
/** Thick at the foot, so that it looks as if it could be pressed. */
const button = (top: string, bottom: string, lip: string, shine: string) =>
  frame(60, 60, `<path d="${cut(2, 60, 10)}" fill="${lip}" stroke="${INK}" stroke-width="3.6" stroke-linejoin="round"/><path d="M3.800 3.800H47.300L56.200 12.700V50.500H11.500L3.800 42.800Z" fill="url(#f)"/><path d="M6.500 7H46" stroke="${shine}" stroke-width="3" stroke-linecap="round" opacity=".85"/>`, shades("f", top, bottom));

/** Planks held together by iron at the corners. The middle is wood, paper, or left open for whatever lies in the frame. */
const ironwork = (inside: string, edge: string, defs: string) => {
  const corner = `<path d="M1.800 1.800H25L19 9.500H12.500Q9.500 9.500 9.500 12.500V19L1.800 25Z" fill="url(#i)" stroke="${INK}" stroke-width="2.6" stroke-linejoin="round"/><path d="M4.500 18V4.500H18" fill="none" stroke="#dfe7f5" stroke-width="1.600" stroke-linecap="round" opacity=".8"/><circle cx="7.600" cy="7.600" r="2" fill="${INK}"/>`;
  return frame(72, 72, `<path d="M4 4H68V68H4Z" fill="${edge}" stroke="${INK}" stroke-width="3.4" stroke-linejoin="round"/>${inside}<path d="M10 10H62V62H10Z" fill="none" stroke="${INK}" stroke-width="2"/>${["", "translate(72 0) scale(-1 1)", "translate(0 72) scale(1 -1)", "translate(72 72) scale(-1 -1)"].map((t) => `<g${t && ` transform="${t}"`}>${corner}</g>`).join("")}`, shades("i", "#a9b6d0", "#5f6b8a") + defs);
};

const WOOD = ["#b9743f", "#7c4526", "#e3a367"] as const, DARK_WOOD = ["#8a5230", "#55301f", "#b97c4c"] as const;
export const FRAMES: Record<string, () => string> = {
  panel: () => panel(["#fff3d2", "#f3daa6"], WOOD),
  night: () => panel(["#4a2a2c", "#2f1a24"], DARK_WOOD, 0.95),
  button: () => button("#c98a50", "#99592f", "#5f3420", "#f0bd84"),
  "button-on": () => button("#e0a363", "#ad693a", "#6b3b23", "#ffdba6"),
  gold: () => button("#ffb03a", "#f0732a", "#a63c18", "#ffe59a"),
  "gold-on": () => button("#ffc75a", "#ff8a3a", "#b5451c", "#fff3c4"),
  red: () => button("#e25a45", "#b22f34", "#6e1a2c", "#ffa98c"),
  plank: () => ironwork(`<path d="M10 10H62V62H10Z" fill="url(#w)"/><path d="M10 27.500H62M10 45H62" stroke="${INK}" stroke-width="1.600" opacity=".5"/>`, "#b97c4c", shades("w", "#7c4a2c", "#4a2a20")),
  plate: () => ironwork(`<path d="M10 10H62V62H10Z" fill="url(#p)"/>`, "#8a5230", shades("p", "#fffbea", "#f0dcb0")),
  "plate-on": () => ironwork(`<path d="M10 10H62V62H10Z" fill="url(#p)"/>`, "#e4572a", shades("p", "#ffe9a0", "#ffc04a")),
};
