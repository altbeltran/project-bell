// The identity of SHINOBI REALMS. The letters are drawn here, not set in a font.

const GOLD = "#f2b33d", PALE = "#fff0b8", DEEP = "#ee7a2c", RED = "#d8402a", NIGHT = "#2b1628", PAPER = "#fff6e2";

/**
 * Letters on a grid 100 high. Every stroke ends in the same slanted cut, as if made with one blow.
 * [width, path]
 */
const LETTERS: Record<string, readonly [number, string]> = {
  S: [58, "M58 0L54 20L24 20L20 24V36L24 40H50L58 48V88L46 100H4L0 80H34L38 76V64L34 60H8L0 52V12L12 0Z"],
  H: [64, "M0 4L20 0V38H44V4L64 0V96L44 100V58H20V96L0 100Z"],
  I: [20, "M0 4L20 0V96L0 100Z"],
  N: [66, "M0 4L20 0L46 56V4L66 0V96L48 100L20 42V96L0 100Z"],
  O: [64, "M12 0H52L64 12V88L52 100H12L0 88V12ZM20 24V76L24 80H40L44 76V24L40 20H24Z"],
  B: [60, "M0 4L16 0H48L58 10V38L48 48L60 58V88L48 100H0ZM20 20V40H34L38 36V24L34 20ZM20 60V80H36L40 76V64L36 60Z"],
  R: [62, "M0 4L16 0H48L60 12V46L48 58L62 94L42 100L28 62H20V96L0 100ZM20 20V44H36L40 40V24L36 20Z"],
  E: [52, "M0 4L16 0H52L48 20H20V40H44L40 58H20V80H52L48 100H0Z"],
  A: [68, "M24 4L46 0L68 94L48 100L43 76H25L20 96L0 100ZM29 58H39L34 32Z"],
  L: [50, "M0 4L20 0V80H50L46 100H0Z"],
  M: [82, "M0 4L20 0L41 46L62 4L82 0V96L62 100V48L48 78H34L20 48V96L0 100Z"],
};

function word(text: string, x: number, y: number, height: number, gap: number, fill: string, extra = ""): { svg: string; width: number } {
  const k = height / 100;
  let at = 0, out = "";
  for (const c of text) { const [w, d] = LETTERS[c]!; out += `<path transform="translate(${(x + at).toFixed(2)} ${y}) scale(${k})" d="${d}" fill="${fill}" fill-rule="evenodd"${extra}/>`; at += w * k + gap; }
  return { svg: out, width: at - gap };
}

const gradient = `<linearGradient id="gold" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${PALE}"/><stop offset=".5" stop-color="${GOLD}"/><stop offset="1" stop-color="${DEEP}"/></linearGradient>`;

/** A bell inside a broken ring: the border between the realms, and the cut through it. 200 × 200. */
const mark = (gold: string, red: string, dark: string) => `
<path d="M118 11A90 90 0 1 0 189 88L172 92A73 73 0 1 1 113 28Z" fill="${red}"/>
<path d="M196 4L150 44L158 52L122 88L112 78L160 30Z" fill="${gold}"/>
<path d="M50 148C64 134 67 118 67 98C67 70 80 54 100 54C120 54 133 70 133 98C133 118 136 134 150 148Z" fill="${gold}"/>
<path d="M67 112H133M64 128H136" stroke="${dark}" stroke-width="5"/><path d="M92 54C92 42 108 42 108 54" fill="none" stroke="${gold}" stroke-width="7"/>
<path d="M88 152H112L100 168Z" fill="${gold}"/><path d="M100 60C84 64 78 80 78 104" fill="none" stroke="${dark}" stroke-width="4" opacity=".35"/>`;

const open = (w: number, h: number, inner: string) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}"><defs>${gradient}</defs>${inner}</svg>\n`;
/** A thick dark edge keeps the letters readable on any picture. */
const edge = ` stroke="${NIGHT}" stroke-width="15" stroke-linejoin="round" paint-order="stroke"`;

function wordmark(x: number, y: number): { svg: string; width: number } {
  const top = word("SHINOBI", x, y, 120, 13, "url(#gold)", edge), plain = word("REALMS", 0, 0, 52, 0, PAPER).width;
  const gap = (top.width - plain - 108) / 5, below = word("REALMS", x + 54, y + 146, 52, gap, PAPER, edge);
  // The cut runs through both words
  const cut = `<path d="M${x} ${y + 176}L${x + 40} ${y + 169}V${y + 175}Z M${x + top.width} ${y + 168}L${x + top.width - 40} ${y + 175}V${y + 169}Z" fill="${RED}"/>`;
  return { svg: top.svg + below.svg + cut, width: top.width };
}

export const BRAND: Record<string, () => string> = {
  emblem: () => open(200, 200, mark("url(#gold)", RED, NIGHT)),
  "emblem-light": () => open(200, 200, mark(PAPER, PAPER, NIGHT)),
  icon: () => open(200, 200, `<rect width="200" height="200" rx="36" fill="${NIGHT}"/><g transform="translate(16 16) scale(.84)">${mark(GOLD, RED, NIGHT)}</g>`),
  wordmark: () => { const w = wordmark(8, 8); return open(Math.ceil(w.width + 16), 214, w.svg); },
  logo: () => { const w = wordmark(236, 8); return open(Math.ceil(w.width + 246), 214, `<g transform="translate(4 4) scale(1.02)">${mark("url(#gold)", RED, NIGHT)}</g>${w.svg}`); },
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

const WOOD = ["#b9743f", "#7c4526", "#e3a367"] as const, DARK_WOOD = ["#8a5230", "#55301f", "#b97c4c"] as const;
export const FRAMES: Record<string, () => string> = {
  panel: () => panel(["#fff3d2", "#f3daa6"], WOOD),
  night: () => panel(["#4a2a2c", "#2f1a24"], DARK_WOOD, 0.95),
  button: () => button("#c98a50", "#99592f", "#5f3420", "#f0bd84"),
  "button-on": () => button("#e0a363", "#ad693a", "#6b3b23", "#ffdba6"),
  gold: () => button("#ffb03a", "#f0732a", "#a63c18", "#ffe59a"),
  "gold-on": () => button("#ffc75a", "#ff8a3a", "#b5451c", "#fff3c4"),
  red: () => button("#e25a45", "#b22f34", "#6e1a2c", "#ffa98c"),
};
