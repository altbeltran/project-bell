// The identity of SHINOBI REALMS. The letters are drawn here, not set in a font.

const GOLD = "#e2a740", PALE = "#ffe3a3", DEEP = "#9c6420", RED = "#d2432f", NIGHT = "#0e0c18", PAPER = "#f3e9d5";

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
/** A fine dark edge keeps the letters readable on any picture. */
const edge = ` stroke="${NIGHT}" stroke-width="7" stroke-linejoin="round" paint-order="stroke"`;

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
// Used as border images: the corners stay as drawn and the middle stretches. One blow has cut two corners off.

const frame = (w: number, h: number, inner: string, defs = "") => `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}"><defs>${defs}</defs>${inner}</svg>\n`;
const cut = (inset: number, size: number, c: number) => `M${inset} ${inset}H${size - inset - c}L${size - inset} ${inset + c}V${size - inset}H${inset + c}L${inset} ${size - inset - c}Z`;
const shades = (id: string, top: string, bottom: string, alpha = 1) => `<linearGradient id="${id}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${top}" stop-opacity="${alpha}"/><stop offset="1" stop-color="${bottom}" stop-opacity="${alpha}"/></linearGradient>`;
/** The cut-off corner itself, still falling. */
const chip = (size: number, c: number, color: string) => `<path d="M${size - c + 5} 1H${size - 1}V${c - 5}Z" fill="${color}"/>`;

const panel = (top: string, bottom: string, line: string, alpha: number, corner: string) =>
  frame(96, 96, `<path d="${cut(1, 96, 18)}" fill="url(#f)" stroke="${line}" stroke-width="1.6"/><path d="${cut(5, 96, 16)}" fill="none" stroke="${line}" stroke-width=".8" opacity=".45"/>${chip(96, 18, corner)}`, shades("f", top, bottom, alpha));
const button = (top: string, bottom: string, line: string, shine: string) =>
  frame(60, 60, `<path d="${cut(1, 60, 11)}" fill="url(#f)" stroke="${line}" stroke-width="1.6"/><path d="M4 4H47" stroke="${shine}" stroke-width="1.4" opacity=".7"/>${chip(60, 11, line)}`, shades("f", top, bottom));

export const FRAMES: Record<string, () => string> = {
  panel: () => panel("#1f1933", "#120e20", "#8a6a45", 0.93, GOLD),
  card: () => panel("#282040", "#1b152e", "#57466a", 0.96, "#57466a"),
  "card-on": () => panel("#3a2d4e", "#251b3b", GOLD, 0.98, GOLD),
  button: () => button("#3a3158", "#231c3a", "#7a6488", "#a494c4"),
  "button-on": () => button("#50406e", "#33284f", GOLD, PALE),
  gold: () => button("#ffd684", "#c98a2c", "#ffe9b8", "#ffffff"),
  "gold-on": () => button("#ffe6ae", "#dfa040", "#ffffff", "#ffffff"),
  red: () => button("#a83242", "#6a1c2c", "#e4708a", "#ffb0bc"),
};
