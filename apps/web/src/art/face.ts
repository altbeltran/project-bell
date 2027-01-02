import type { Appearance } from "@bell/content";
import { EYES, HAIR, SKIN } from "./palette.ts";
import { INK, dark, light, mix } from "./pen.ts";
import type { Pen } from "./pen.ts";
import type { Has, PersonLook } from "./rig.ts";

// What gives a face its temper: eyes, brows, nose and mouth. Drawn on the head of head.ts, before it is moved onto the
// neck. The head is turned and a little bowed, so everything on the far side lies lower: the near eye around (233, 170),
// the far one around (279, 175), the tip of the nose at (270, 196), the mouth around (255, 210), the chin at (255, 232).

/** The hard shadow of skin is warm, not grey. */
export const skinShade = (skin: string) => mix(dark(skin, 0.2), "#b8402e", 0.24);
const f = (v: number) => v.toFixed(1);

// ───────────── Eyes ─────────────

/**
 * Heights from the middle of the eye. The upper lid is one heavy stroke: it begins at the outer end, is highest at `at`
 * (0 is the outer end, 1 the inner one) and falls towards the nose. That slope is what makes a look determined.
 */
interface EyeShape { outer: number; at: number; peak: number; inner: number; bottom: number; lid: number }
const EYE_SHAPES: Record<Appearance["eyeShape"] | "wide", EyeShape> = {
  calm: { outer: -7.5, at: 0.34, peak: -13.5, inner: 2.5, bottom: 11.2, lid: 5.4 },
  fierce: { outer: -10, at: 0.27, peak: -13.5, inner: 4.5, bottom: 11, lid: 6 },
  bright: { outer: -6, at: 0.42, peak: -16, inner: 1, bottom: 12, lid: 4.8 },
  gentle: { outer: -4, at: 0.45, peak: -14, inner: 1.5, bottom: 11.6, lid: 4.7 },
  keen: { outer: -11, at: 0.22, peak: -11.5, inner: 4.5, bottom: 8, lid: 5.8 },
  sleepy: { outer: -3.5, at: 0.4, peak: -9.5, inner: 1.5, bottom: 10, lid: 6.2 },
  wide: { outer: -8.5, at: 0.34, peak: -16, inner: 1, bottom: 11, lid: 5 },
};
const isMan = (look: PersonLook, has: Has) => look.frame === "broad" || has("captain");
const isPatched = (look: PersonLook, has: Has) => look.mask === "eye-patch" || has("patch");
/** What a mood changes, whatever was chosen. */
const shapeOf = ({ mood, eyeShape }: PersonLook, man: boolean): EyeShape => {
  const s = EYE_SHAPES[mood === "shout" ? "wide" : mood === "focus" ? "fierce" : eyeShape];
  // Men look out from under a lower and heavier lid
  return man ? { ...s, peak: s.peak * 0.9, bottom: s.bottom * 0.92, lid: s.lid * 1.06 } : s;
};

/** Outer end, inner end, middle line. The far eye is seen from the side, so it is narrower. */
interface Place { xo: number; xi: number; line: number; near: boolean }
const NEAR: Place = { xo: 215.5, xi: 250, line: 170, near: true }, FAR: Place = { xo: 290.5, xi: 268, line: 174.5, near: false };
const at = ({ xo, xi, line }: Place) => (t: number, v: number) => `${f(xo + (xi - xo) * t)} ${f(line + v)}`;

/** The upper lid. Its underside is also the upper edge of the open eye. */
function lidOf(s: EyeShape, place: Place, man: boolean) {
  const P = at(place), T = s.lid * (place.near ? 1 : 0.92), low = s.peak + T, flick = man ? 0.03 : place.near ? 0.13 : 0.08;
  const over = `M${P(-flick, s.outer - (man ? 0 : 2.5))}C${P(0.05, s.peak + (s.outer - s.peak) * 0.3)} ${P(s.at - 0.16, s.peak)} ${P(s.at, s.peak)}C${P(s.at + 0.28, s.peak)} ${P(0.84, s.inner - 8)} ${P(1.03, s.inner + 0.8)}`;
  const back = `C${P(0.9, s.inner - 1)} ${P(s.at + 0.34, low + 0.8)} ${P(s.at + 0.04, low)}C${P(s.at - 0.12, low)} ${P(0.13, s.outer + T * 0.55)} ${P(0.05, s.outer + T * 0.95)}`;
  const under = `M${P(0.05, s.outer + T * 0.6)}C${P(0.13, s.outer + T * 0.3)} ${P(s.at - 0.12, low - 1)} ${P(s.at + 0.04, low - 1)}C${P(s.at + 0.34, low - 0.2)} ${P(0.9, s.inner - 1.6)} ${P(0.98, s.inner)}`;
  return { lid: `${over}${back}Z`, open: `${under}C${P(0.95, s.bottom * 0.6)} ${P(0.78, s.bottom)} ${P(0.53, s.bottom)}C${P(0.28, s.bottom)} ${P(0.09, s.bottom * 0.55)} ${P(0.05, s.outer + T * 0.6)}Z`, low };
}

function drawEye(p: Pen, look: PersonLook, s: EyeShape, place: Place, man: boolean): void {
  const { mood } = look, { xo, xi, line, near } = place, P = at(place), d = xi - xo, ink = (path: string, width = 0.7, opacity = 1) => p.add(`<path d="${path}" fill="${INK}" stroke="${INK}" stroke-width="${width}" stroke-linejoin="round"${opacity < 1 ? ` opacity="${opacity}"` : ""}/>`);
  if (mood === "blink" || mood === "joy") {
    const up = mood === "joy" ? -1 : 1, y = mood === "joy" ? 4 : 1.5;
    ink(`M${P(-0.02, y - up)}C${P(0.18, y + up * 8)} ${P(0.68, y + up * 9.5)} ${P(1, y + 1.5)}C${P(0.72, y + up * 5)} ${P(0.24, y + up * 3.5)} ${P(-0.02, y - up)}Z`, 1.3);
    if (!man) p.line(`M${P(0.08, y + up * 3)}l${f(-Math.sign(d) * 4)} ${up * 2.5}`, 1.7, INK);
    return;
  }
  // Pain shuts the near eye tight. The far one still looks for the enemy
  if (mood === "hurt" && near) { ink(`M${P(0, -6)}Q${P(0.6, -3)} ${P(1.02, 4.5)}Q${P(0.5, 3.5)} ${P(0.05, 9.5)}Q${P(0.36, 3)} ${P(0.64, 2)}Q${P(0.34, -2.5)} ${P(0, -6)}Z`, 1.5); return; }

  const iris = EYES[look.eyes], { lid, open, low } = lidOf(s, place, man), small = mood === "shout" ? 0.74 : mood === "hurt" ? 0.82 : 1;
  // The iris is as tall as the open eye, and the lid lies on it
  const top = low - 3, ry = ((s.bottom + 0.4 - top) / 2) * small, rx = Math.min(ry * 0.92, Math.abs(d) * (near ? 0.3 : 0.37)) * (small < 1 ? 0.92 : 1), cx = xo + d * (near ? 0.5 : 0.53), cy = line + (top + s.bottom + 0.4) / 2;
  const round = (x: number, y: number, a: number, b: number) => `M${f(x - a)} ${f(y)}a${f(a)} ${f(b)} 0 1 0 ${f(a * 2)} 0a${f(a)} ${f(b)} 0 1 0 ${f(-a * 2)} 0Z`, id = near ? "irisN" : "irisF";
  p.add(`<linearGradient id="${id}" x1="0" y1="0" x2="0" y2="1"><stop offset=".12" stop-color="${mix(dark(iris, 0.84), INK, 0.3)}"/><stop offset=".48" stop-color="${dark(iris, 0.4)}"/><stop offset=".74" stop-color="${iris}"/><stop offset="1" stop-color="${light(iris, 0.5)}"/></linearGradient>`);
  p.shape(open, "#fffdf9", [
    // The lid throws a shadow on the white
    [lidOf({ ...s, peak: s.peak + 3.2, outer: s.outer + 3, inner: s.inner + 1.5 }, place, true).lid, "#8f86b8", 0.6],
    [round(cx, cy, rx + 0.9, ry + 0.6), mix(dark(iris, 0.8), INK, 0.45)], [round(cx, cy, rx, ry), `url(#${id})`],
    [round(cx, cy - ry * 0.02, rx * 0.44, ry * 0.44), "#120816"],
    [`M${f(cx - rx * 0.62)} ${f(cy + ry * 0.5)}Q${f(cx)} ${f(cy + ry * 1.12)} ${f(cx + rx * 0.62)} ${f(cy + ry * 0.5)}Q${f(cx)} ${f(cy + ry * 0.82)} ${f(cx - rx * 0.62)} ${f(cy + ry * 0.5)}Z`, light(iris, 0.72), 0.85],
    [round(cx - rx * 0.36, cy - ry * 0.26, rx * 0.34, ry * 0.26), "#ffffff"], [round(cx + rx * 0.42, cy + ry * 0.3, rx * 0.17, ry * 0.13), "#ffffff", 0.9],
  ], 0);
  ink(lid);
  if (!man) ink(`M${P(0.02, s.outer + 1)}L${P(near ? -0.12 : -0.08, s.outer + 2.6)}L${P(0.09, s.outer + 4.2)}Z`, 0.5);
  // The lower lid is a short stroke under the iris
  ink(`M${P(0.2, s.bottom - 1.4)}Q${P(0.5, s.bottom + (man ? 3 : 2.4))} ${P(0.84, s.bottom - 2.4)}Q${P(0.5, s.bottom + 0.9)} ${P(0.2, s.bottom - 1.4)}Z`, 0.5, man ? 0.95 : 0.8);
}
export function drawEyes(p: Pen, look: PersonLook, has: Has): void {
  const man = isMan(look, has), s = shapeOf(look, man);
  if (!isPatched(look, has)) drawEye(p, look, s, NEAR, man);
  drawEye(p, look, s, FAR, man);
}
/** The upper lids once more, over the hair, and the brows. A look has to show through any fringe. */
export function drawGaze(p: Pen, look: PersonLook, has: Has): void {
  const man = isMan(look, has), s = shapeOf(look, man), lid = (place: Place) => p.add(`<path d="${lidOf(s, place, man).lid}" fill="${INK}" stroke="${INK}" stroke-width=".7" stroke-linejoin="round"/>`);
  if (look.mood !== "blink" && look.mood !== "joy") { if (look.mood !== "hurt" && !isPatched(look, has)) lid(NEAR); lid(FAR); }
  drawBrows(p, look, has);
}

// ───────────── Brows ─────────────

/** Near and far brow: outer end, bend and inner end. The last number is how thick they are. */
type Brow = readonly [near: readonly number[], far: readonly number[], thick: number];
const BROWS: Record<Appearance["brows"] | "pain" | "glad", Brow> = {
  level: [[218, 151, 236, 145, 255.5, 154.5], [291.5, 156.5, 283, 151, 270, 159], 1],
  sharp: [[217.5, 147, 238, 147.5, 258, 162.5], [292, 154, 283, 153, 269, 166.5], 1.15],
  // One of them only: that is what makes it a question
  raised: [[218, 146, 234, 136, 254.5, 147], [291.5, 157, 283, 152.5, 270, 161], 1],
  heavy: [[217, 150.5, 234, 143.5, 257, 157], [292.5, 156.5, 284, 150.5, 269, 162], 1.45],
  short: [[228, 148, 240, 142.5, 254, 151.5], [290, 154.5, 282.5, 150, 271, 157.5], 1.45],
  pain: [[217, 157, 234, 149, 255.5, 152.5], [292, 160, 283, 152, 270.5, 156.5], 1],
  glad: [[218, 148, 233, 135.500, 253, 143.5], [292, 153.5, 283, 143.5, 271.5, 150], 1],
};
/** Thick, dark strokes that stay close to the eyes. They show through the hair, or nobody could read them. */
function drawBrows(p: Pen, look: PersonLook, has: Has): void {
  const { mood } = look, man = isMan(look, has), low = man ? 2 : 0.5, id = mood === "shout" || mood === "focus" ? "sharp" : mood === "joy" ? "glad" : mood === "hurt" ? "pain" : look.brows, [near, far, thick] = BROWS[id];
  const hair = HAIR[look.hairColor], colour = has("white-beard") ? "#e8e4ee" : has("bald") ? "#2c2028" : mix(dark(hair, 0.66), "#3a1c1c", 0.3), t = (man ? 1.12 : 0.84) * thick, edge = mix(has("bald") ? SKIN[look.skin] : hair, skinShade(SKIN[look.skin]), 0.5);
  for (const [i, [ax, ay, cx, cy, bx, by]] of ([near, far] as [number, number, number, number, number, number][]).map(([ax, ay, cx, cy, bx, by]) => [ax, ay + low, cx, cy + low, bx, by + low] as const).entries()) {
    const w = 6.2 * t * (i ? 0.88 : 1), cut = Math.sign(bx - ax) * 1.8;
    const d = `M${ax} ${f(ay - w * 0.1)}Q${cx} ${f(cy - w * 0.5)} ${bx} ${f(by - w * 0.55)}L${f(bx + cut)} ${f(by + w * 0.4)}Q${f(cx + cut)} ${f(cy + w * 0.56)} ${ax} ${f(ay + w * 0.22)}Z`;
    // A thin edge between hair and skin parts them from hair of the same colour
    p.add(`<path d="${d}" fill="none" stroke="${edge}" stroke-width="2.2" stroke-linejoin="round" opacity=".8"/><path d="${d}" fill="${colour}" stroke="${colour}" stroke-width=".8" stroke-linejoin="round"/>`);
  }
}

// ───────────── Nose and mouth ─────────────

/** Hardly there: a short line down from the bridge and the shadow under the tip. */
export function drawNose(p: Pen, skin: string, man: boolean): void {
  const line = mix(dark(skin, 0.58), "#7a2a20", 0.32);
  p.shape("M272 191Q273.500 194 274.500 196.500Q271.500 199.500 266 198Q271 195.500 272 191Z", skinShade(skin), [], 0);
  p.add(`<path d="M${man ? "270.500 186.500" : "271.500 191"}Q273.200 193.500 272.700 196Q270.500 198.500 267 197.600Q270.300 197 271.400 195.200Q271.700 192.500 ${man ? "270.500 186.500" : "271.500 191"}Z" fill="${line}" stroke="${line}" stroke-width=".4" stroke-linejoin="round"/>`);
}

/** Open mouths are drawn larger and upright, then set between nose and chin, where they follow the bow of the head. */
const MOUTH = "translate(255 209.500) rotate(9) scale(.82 .88) translate(-263.500 -201.500)";
/** In a beard only the opening of the mouth shows. */
export function drawBeardMouth(p: Pen, { mood }: PersonLook): void {
  const red = "#6f1626", teeth = "#fffaf0";
  if (mood !== "shout" && mood !== "hurt" && mood !== "joy") { p.line(mood === "focus" ? "M246.500 212.500Q254.500 209.500 264 212.500" : "M247 210.500Q255 213 263.500 211", 1.9, INK); return; }
  p.group(MOUTH, () => {
    if (mood === "shout") p.shape("M249.500 201.500Q262 198.500 275.500 200Q276 209 270 214.500Q263 217.500 256 214Q250.500 209 249.500 201.500Z", red, [["M246 196H280V203.500Q263 206.500 246 205.500Z", teeth], ["M254 213Q262 207.500 271 210L266 220H256Z", "#e2685f"]], 2);
    else if (mood === "hurt") p.shape("M251 203.500Q262 199.500 274.500 200L273 208Q263 208.500 253 210.500Z", teeth, [["M248 206.400L278 203.400V204.700L248 207.700Z", INK], ["M258.300 196H259.500V214H258.300ZM265.500 196H266.700V214H265.500Z", INK]], 1.9);
    else p.shape("M249.500 200.500Q262 204 275.500 198.500Q275 207 268.500 210.500Q262 212.500 256 209.500Q251 206 249.500 200.500Z", red, [["M246 196H280V201.500Q263 206.500 246 204.500Z", teeth]], 1.9);
  });
}

export function drawMouth(p: Pen, look: PersonLook, skin: string): void {
  const red = "#6f1626", lip = mix(dark(skin, 0.56), "#7a1f1f", 0.42), tongue = "#e2685f", teeth = "#fffaf0", { mood } = look, own = mood !== "focus", stern = look.mouth === "stern" || !own;
  /** A closed mouth is one thin stroke, thickest in the middle, and the shadow under the lower lip. */
  const closed = (d: string, low = 0) => p.add(`<path d="${d}" fill="${lip}" stroke="${lip}" stroke-width=".9" stroke-linejoin="round"/>`).shape(`M251 ${215 + low}Q256 ${216.6 + low} 260.500 ${215.4 + low}Q256 ${219 + low} 251 ${215 + low}Z`, skinShade(skin), [], 0);
  if (mood === "shout") p.group(MOUTH, () => p.shape("M246.500 195.500Q250 190 262 189.500Q274 188.500 279.500 190.500Q282.500 203 275.500 213Q269 219.500 260.500 217.500Q249.500 214 246.500 195.500Z", red, [["M242 186H284V196.500L277 197.500L274.500 201.500L272 198Q262 198.500 255.500 200L253 204L250.500 200.800L244 202Z", teeth], ["M250 213Q262 205 277 209L268 222H254Z", tongue], ["M250 214.500Q262 219 274 213.500L272 222H252Z", teeth]], 2.2));
  else if (mood === "hurt") p.group(MOUTH, () => p.shape("M250.500 199.500Q262 193.500 277 194L275.500 206Q264 206 253.500 209.500Z", teeth, [["M248 203.800L280 199.400V200.900L248 205.300Z", INK], ["M258.300 192H259.600V212H258.300ZM265.500 192H266.700V212H265.500ZM271.800 192H273V212H271.800Z", INK]], 2.2));
  else if (mood === "joy" || (look.mouth === "grin" && own)) p.group(MOUTH, () => p.shape("M248.500 196Q262 199.500 278 192Q278.500 204 270.500 209.500Q262.500 213 255.500 208Q250 203.500 248.500 196Z", red, [["M244 190H282V197Q264 204 246 201.500Z", teeth], ["M253 210Q262 202.500 273 206L266 216H256Z", tongue]], 2).line("M247 194.500L249.500 197.500M279 190.500L277.500 193.500", 1.6, lip));
  else if (look.mouth === "smirk" && own) closed("M246 209.500Q254 212.800 260.500 210.800Q264 209.500 266 206.200Q265.200 210.800 261 212.400Q254 214.200 246 209.500Z");
  else if (look.mouth === "fang" && own) { closed("M246 209.200Q255 212 264.500 209Q262 212 255.500 212.400Q250 212.200 246 209.200Z", 1); p.add(`<path d="M259.500 211L261.400 216L263 210.200Z" fill="${teeth}" stroke="${lip}" stroke-width="1" stroke-linejoin="round"/>`); }
  else if (stern) closed("M246 211.800Q250 209.700 255.500 209.800Q261 210.100 264.500 213Q260 211.600 255 211.400Q250 211.200 246 211.800Z");
  else closed("M246.500 209.600Q254.500 212 264 210Q261 212.300 255.500 212.500Q250 212.300 246.500 209.600Z");
}
