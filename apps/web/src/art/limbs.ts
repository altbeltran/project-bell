import { skinShade } from "./face.ts";
import { OUTFITS } from "./outfits.ts";
import { CLOTH, SKIN } from "./palette.ts";
import { GOLD, INK, along, dark, fold, light, limb, steady } from "./pen.ts";
import type { Pen, Point } from "./pen.ts";
import { BUILD, between, jointsOf } from "./rig.ts";
import type { Fit, Has, Kit, Leg } from "./rig.ts";

// The shape of arms and legs. A limb is not a pipe: the calf swells at the back and the shin is straight, the forearm is
// strong below the elbow and slim at the wrist. Everything that is worn on a limb takes its measures from here, so that a
// bracer lies on the arm and a boot on the calf, whatever the build.

/** How far a limb reaches from its bone to the back and to the front, at a place between two joints. */
export type Section = readonly [t: number, back: number, front: number];
export const UPPER_ARM: readonly Section[] = [[0, 20, 20], [0.2, 25, 23], [0.42, 21, 22], [0.64, 18.5, 23], [0.86, 17, 18.5], [1, 18, 16.5]];
export const FOREARM: readonly Section[] = [[0, 18, 16.5], [0.18, 18, 22], [0.38, 16.5, 21], [0.62, 13.5, 15.5], [0.86, 11, 12], [1, 11, 12]];
export const THIGH: readonly Section[] = [[0, 32, 33], [0.25, 33, 37], [0.5, 29, 33.5], [0.75, 23.5, 27], [1, 21.5, 24.5]];
export const SHIN: readonly Section[] = [[0, 21.5, 24.5], [0.1, 22.5, 20], [0.22, 28, 18.5], [0.36, 31.5, 17.5], [0.52, 26, 16], [0.72, 15, 13.5], [0.88, 11.5, 12], [1, 12.5, 13]];

/** A middle line with a width at each of its points, as `limb` and `along` take them. */
export interface Form { path: readonly Point[]; widths: readonly number[] }
export const outline = ({ path, widths }: Form, round?: readonly [number, number]): string => limb(path, widths, round);
/** The piece of a limb between two places. `more` is the thickness of what is worn on it, and `n` how many points describe it. */
export function formOf(a: Point, b: Point, shape: readonly Section[], k: number, from = 0, to = 1, more = 0, n = 5): Form {
  const l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, fx = (b[1] - a[1]) / l, fy = -(b[0] - a[0]) / l, at = shape.map(([t]) => t), back = steady(at, shape.map(([, v]) => v)), front = steady(at, shape.map(([, , v]) => v));
  const path: Point[] = [], widths: number[] = [];
  for (let i = 0; i < n; i++) { const t = from + ((to - from) * i) / (n - 1), q = back(t) * k + more, r = front(t) * k + more, [x, y] = between(a, b, t), off = (r - q) / 2; path.push([x + fx * off, y + fy * off]); widths.push(q + r); }
  return { path, widths };
}
export const joined = (...parts: readonly Form[]): Form => ({ path: parts.flatMap((f) => f.path), widths: parts.flatMap((f) => f.widths) });
/** A stripe along a form, for its shadow or its light. `side` runs from -1 at the back to 1 at the front, `wide` is a part of the width. */
export function stripe(f: Form, side: number, wide: number, from = 0, to = 1): string {
  const at = along(f.path, f.widths), n = 4, t = (i: number) => from + ((to - from) * i) / n, width = steady(f.widths.map((_, i) => i / (f.widths.length - 1)), f.widths);
  return limb(Array.from({ length: n + 1 }, (_, i) => at(Math.min(0.9999, t(i)), side)), Array.from({ length: n + 1 }, (_, i) => width(t(i)) * wide));
}
const n = (v: number) => v.toFixed(1), pair = ([x, y]: Point) => `${n(x)} ${n(y)}`;
/** A line across a form. It hangs a little towards the hand or the foot, as on anything round. */
export function across(f: Form, t: number, sag = 0.1, tilt = 0): string {
  const at = along(f.path, f.widths), clip = (v: number) => Math.max(0, Math.min(0.9999, v));
  return `M${pair(at(clip(t + tilt), -1))}Q${pair(at(clip(t + sag), 0))} ${pair(at(clip(t - tilt), 1))}`;
}
/** A strap around it. */
export const strapOn = (p: Pen, f: Form, t: number, colour: string, width = 4.6, sag = 0.1): Pen => p.line(across(f, t, sag), width + 3.4, INK).line(across(f, t, sag), width, colour);
/** Linen, wound around a limb from the joint outwards: every turn lies over the last one and throws a shadow on it. */
export function wound(p: Pen, f: Form, colour: string, turns: number, width = 3.2): void {
  p.shape(outline(f), colour, [[stripe(f, -0.62, 0.5), dark(colour, 0.34), 0.85], [stripe(f, 0.5, 0.2), light(colour, 0.5), 0.6]], width);
  for (let i = 0; i < turns; i++) { const t = (i + 0.7) / (turns + 0.3), tilt = i % 2 ? 0.05 : 0.075; p.line(across(f, t, 0.1, tilt), 2.1, dark(colour, 0.52)); }
}

/** The opening of a sleeve or a trouser leg: its edge, and the inside that can be seen behind it. */
export function opening(path: readonly Point[], width: number, deep: number): { inside: string; edge: string } {
  const [bx, by] = path.at(-2)!, [x, y] = path.at(-1)!, l = Math.hypot(x - bx, y - by) || 1, ux = (x - bx) / l, uy = (y - by) / l, w = width / 2 - 1.5, a: Point = [x - uy * w, y + ux * w], b: Point = [x + uy * w, y - ux * w], m = (d: number) => pair([x + ux * d * 2, y + uy * d * 2]);
  return { inside: `M${pair(a)}Q${m(deep)} ${pair(b)}Q${m(-deep)} ${pair(a)}Z`, edge: `M${pair(a)}Q${m(-deep)} ${pair(b)}` };
}

// ───────────── Arms ─────────────

const WRAP = "#ecdcbc", HIDE = "#453544", STEEL = "#938ba6";
/** The forearm, for whatever is worn on it. */
export const forearmOf = ({ look }: Pick<Fit, "look">, side: "near" | "far", from: number, to: number, more = 0): Form => { const [, e, h] = jointsOf(look, side); return formOf(e, h, FOREARM, BUILD[look.frame].arm, from, to, more, 4); };

/** The plate on a shin, seen from the side: it lies in front, comes to a point below the knee, and leaves the calf free. */
const PLATE: readonly Section[] = [[0, -4, 29], [0.14, 9, 27.5], [0.4, 9.5, 23], [0.7, 6.5, 18.5], [0.92, 6, 17], [1, 1, 16]];
export function greave(p: Pen, { far, k, knee, ankle }: Pick<Leg, "far" | "k" | "knee" | "ankle">, steel: string, straps: string): void {
  const c = far ? dark(steel, 0.27) : steel, leg = formOf(knee, ankle, SHIN, k, 0.1, 0.96, 1.6), f = formOf(knee, ankle, PLATE, k, 0.1, 0.9, 0, 7);
  for (const t of [0.4, 0.8]) strapOn(p, leg, t, far ? dark(straps, 0.25) : straps, 4.4);
  p.shape(outline(f, [3, 2]), c, [[stripe(f, -0.55, 0.6), dark(c, 0.4), 0.9], [stripe(f, 0.34, 0.15, 0.08, 0.95), "#f4f6ff", 0.9]], 3.1);
  const q = along(f.path, f.widths), dots = [0.4, 0.8].map((t) => q(t * 0.97 + 0.01, -0.5)); for (const [x, y] of dots) p.dot(+x.toFixed(1), +y.toFixed(1), 2.8, GOLD, 2.8, 1.8);
}

export function drawArm(p: Pen, fit: Fit, side: "near" | "far", has: Has, kits: readonly Kit[]): void {
  const { look } = fit, far = side === "far", [s, e, h] = jointsOf(look, side), shade = (c: string, t = 0.26) => (far ? dark(c, t) : c), cloth = shade(has("captain") ? "#f8efe2" : CLOTH[look.cloth]), skin = shade(SKIN[look.skin], 0.2), trim = shade(look.colors[0]);
  const outfit = OUTFITS[look.outfit], sleeve = far && outfit.farSleeve ? { ...outfit.farSleeve, short: false } : outfit.sleeve, k = BUILD[look.frame].arm;
  const end = sleeve && (sleeve.short ? between(s, e, sleeve.end) : between(e, h, sleeve.end)), widths = sleeve?.widths.map((v) => v * k) ?? [], path = !sleeve || !end ? [] : sleeve.short ? [s, between(s, e, sleeve.end * 0.5), end] : [s, between(s, e, 0.55), e, end];
  const hem = end && opening(path, widths.at(-1)!, widths.at(-1)! * 0.15);
  if (hem) p.shape(hem.inside, dark(cloth, 0.6), [], 3);

  // One arm from the shoulder to the wrist, whatever covers it later
  const arm = joined(formOf(s, e, UPPER_ARM, k, 0, 0.9, 0, 6), formOf(e, h, FOREARM, k, 0.1, 0.97, 0, 6)), on = along(arm.path, arm.widths);
  p.shape(outline(arm, [20 * k, 0]), skin, [
    [stripe(arm, -0.7, 0.4), skinShade(skin), 0.9],
    // The shoulder ends in a point on the upper arm, the biceps lies in front, and the elbow has two creases
    [fold(on(0.1, -0.3), on(0.27, 0.15), 15, 0.12) + fold(on(0.2, 1), on(0.3, 0.2), 8, 0.2), skinShade(skin), 0.8],
    [fold(on(0.45, 1.02), on(0.47, 0.05), 6, 0.16) + fold(on(0.53, 1), on(0.64, 0.1), 7, -0.16), skinShade(skin)],
    [stripe(arm, 0.5, 0.2, 0.06, 0.42), light(skin, 0.5), 0.6],
  ], 3.3);
  p.line(`M${pair(on(0.455, -0.96))}Q${pair(on(0.475, -0.45))} ${pair(on(0.52, -0.62))}`, 1.8, dark(skin, 0.5));

  const wear = (from: number, to: number, more = 0) => forearmOf(fit, side, from, to, more);
  if (outfit.forearm === "plate") {
    // A guard of metal plates, with a raised edge along the arm
    const f = wear(0.1, 0.9, 3.4 * k), c = shade(STEEL, 0.28);
    wound(p, wear(0.04, 0.96, 0.6), shade(WRAP), 5, 2.8);
    p.shape(outline(f, [5, 0]), c, [[stripe(f, -0.6, 0.55), dark(c, 0.42), 0.9], [stripe(f, 0.42, 0.13), "#efeaf6", 0.9]], 3.3);
    p.line(`M${pair(along(f.path, f.widths)(0.06, 0.05))}L${pair(along(f.path, f.widths)(0.94, 0.1))}`, 2.2, dark(c, 0.55));
    strapOn(p, f, 0.16, trim); strapOn(p, f, 0.8, trim);
  } else if (outfit.forearm === "bracer") {
    // Dark leather over linen, held by two straps
    const f = wear(0.34, 0.87, 2.4 * k), c = shade(HIDE, 0.36);
    wound(p, wear(0.27, 0.96, 0.8), shade(WRAP), 3, 2.9);
    p.shape(outline(f), c, [[stripe(f, -0.62, 0.5), dark(c, 0.5)], [stripe(f, 0.5, 0.18), light(c, 0.34), 0.9]], 3.2);
    for (const t of [0.2, 0.72]) { strapOn(p, f, t, trim); const [x, y] = along(f.path, f.widths)(t + 0.05, 0.1); p.dot(+n(x), +n(y), 3.8, GOLD, 3.8, 1.8); }
  } else if (outfit.forearm === "dark") wound(p, wear(0.12, 0.96, 1), shade("#43374f", 0.34), 6);
  else wound(p, wear(0.27, 0.96, 1), shade(WRAP), 5);

  if (sleeve && end && hem) {
    const { short } = sleeve, f: Form = { path, widths }, q = along(path, widths), deep = dark(cloth, 0.44), last = widths.at(-1)!;
    // The sleeve throws its shadow on the arm that comes out of it
    const from = sleeve.end, cast = short ? formOf(s, e, UPPER_ARM, k, from, Math.min(1, from + 0.17), 1, 3) : wear(from, Math.min(1, from + 0.14), 2);
    if (sleeve.end < 0.8) p.add(`<path d="${outline(cast)}" fill="${dark(skin, 0.62)}" opacity=".42"/>`);
    p.shape(limb(path, widths, [widths[0]! * 0.46, -last * 0.15]), cloth, [
      [stripe(f, -0.64, 0.5), dark(cloth, 0.4), 0.85],
      // Folds come from the armpit and from the elbow, and run out towards the edge
      [short ? fold(q(0.16, 1), q(0.62, 0.1), 11, 0.18) + fold(q(0.3, -1), q(0.7, -0.2), 8, -0.16) + fold(q(0.99, 0.5), q(0.52, 0.55), 8, -0.1) + fold(q(0.99, -0.3), q(0.56, -0.35), 7, 0.08)
        : fold(q(0.08, 0.95), q(0.3, 0), 11, 0.2) + fold(q(0.64, 1), q(0.55, -0.1), 9, 0.16) + fold(q(0.69, 0.95), q(0.84, 0), 9, -0.16) + fold(q(0.62, 0.9), q(0.36, 0.3), 8, 0.1) + fold(q(0.99, -0.3), q(0.76, -0.1), 9, 0.1) + fold(q(0.99, 0.4), q(0.8, 0.45), 8, -0.08), deep, 0.85],
      [stripe(f, 0.56, 0.13, 0.12, short ? 0.9 : 0.5), light(cloth, 0.4), 0.55],
    ], 3.5);
    // A trim in the element's colour closes the sleeve
    p.line(hem.edge, 9.5, INK).line(hem.edge, 5.8, trim);
  }
  for (const kit of kits) kit[far ? "farArm" : "arm"]?.(p, fit);
}
