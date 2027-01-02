import type { Point } from "../art/pen.ts";
import { BONES, POSES, UPPER, jointsOf, raised } from "../art/rig.ts";
import type { PersonLook, Tool } from "../art/rig.ts";
import { RAD, clamp, lerp, smooth, turned } from "./bend.ts";
import { GROUND, limb } from "./skeleton.ts";
import type { Limb } from "./skeleton.ts";

interface Held {
  /** How weapons.ts turns and sizes it. The second of two is turned differently. */
  turn: number; size: number; other?: number;
  /** What draws a line in the air, seen from the hand: from the guard to the point. */
  from: Point; to: Point;
  /** Everything that could touch the ground, if that is more than the point. */
  ends?: readonly Point[];
  /** Where on the shaft the far hand holds on: before the near one, or behind it for a blow from above. */
  hold?: readonly [before: number, behind: number];
}
/** Everything that is longer than a hand, as weapons.ts draws it. */
export const HELD: Partial<Record<Tool, Held>> = {
  edge: { turn: -34, size: 1.12, from: [24, 0], to: [224, -44] }, katana: { turn: -32, size: 1.1, from: [24, 0], to: [264, -72] }, "short-sword": { turn: -28, size: 1.12, from: [20, 0], to: [161, -4] },
  kunai: { turn: -12, size: 1.12, from: [12, 0], to: [126, -2] }, "twin-blades": { turn: -30, other: -58, size: 1.08, from: [18, 0], to: [149, -61] }, dagger: { turn: -14, size: 1, from: [12, 0], to: [118, -2] },
  staff: { turn: -50.2, size: 1, from: [130, 0], to: [288, 0], ends: [[290, 0], [286, -58], [286, 58], [-212, 0]], hold: [158, -66] }, hammer: { turn: -26, size: 1.1, from: [70, 0], to: [174, 0], ends: [[160, 52], [164, -52], [-64, 6]], hold: [-46, -46] },
  "mute-bell": { turn: 0, size: 1, from: [12, -80], to: [18, -152], ends: [[18, -152], [74, -62], [-40, -62]] }, veil: { turn: -4, size: 1.12, from: [40, -30], to: [106, -85], ends: [[138, 52], [106, -85], [-34, -140]] },
};
/** Hands and weapons are drawn as they are held in the first pose: where the hand is, and the angle of the forearm. */
export function gripOf(look: PersonLook, side: "near" | "far"): { at: Point; angle: number } {
  const [, elbow, hand] = jointsOf({ ...look, straight: false }, side);
  return { at: raised(POSES[look.tool][side][1]), angle: Math.atan2(hand[0] - elbow[0], hand[1] - elbow[1]) };
}
/**
 * The two ends of the blade, and how long it looks. A blade that is too long for the hand's height does not cut the
 * ground: it points towards the viewer a little, and so it looks shorter.
 */
export function bladeAt(tool: Tool, hand: Limb, grip: number, side: "near" | "far" = "near"): { from: Point; to: Point; size: number; shaft: readonly [before: Point, behind: Point] | null } | null {
  const held = HELD[tool]; if (!held || (side === "far" && held.other === undefined)) return null;
  const a = (side === "far" ? held.other! : held.turn) * RAD - (hand.tip - grip), large = held.size * UPPER.size, place = (p: Point, k: number): Point => { const [x, y] = turned(p[0] * large * k, p[1] * large * k, a); return [hand.end[0] + x, hand.end[1] + y]; };
  const free = GROUND - 3 - hand.end[1];
  let size = 1;
  for (const p of held.ends ?? [held.to]) { const down = place(p, 1)[1] - hand.end[1]; if (down > free) size = Math.min(size, clamp(free / down, 0.7, 1)); }
  return { from: place(held.from, size), to: place(held.to, size), size, shaft: held.hold ? [place([held.hold[0], 0], size), place([held.hold[1], 0], size)] : null };
}
/** The foremost point of what somebody holds, or else of their hand: this is what lands. */
export function tipOf(look: PersonLook, { armN }: { armN: Limb }): Point {
  const blade = bladeAt(look.tool, armN, gripOf(look, "near").angle); if (!blade) return armN.end;
  const held = HELD[look.tool]!, a = held.turn * RAD - (armN.tip - gripOf(look, "near").angle), points = (held.ends ?? [held.to]).map((p) => { const [x, y] = turned(p[0] * held.size * UPPER.size * blade.size, p[1] * held.size * UPPER.size * blade.size, a); return [armN.end[0] + x, armN.end[1] + y] as Point; });
  return points.reduce((best, p) => (p[0] > best[0] ? p : best), blade.to);
}
/** Brings the far hand to the shaft. It lets go softly where it cannot reach, and `grip` says how much it wants to, and where. */
export function holdOn(arm: Limb, shaft: readonly [Point, Point], grip: number): Limb {
  const [x, y] = shaft[grip < 0 ? 1 : 0], { upperArm: a, forearm: b } = BONES, dx = x - arm.root[0], dy = y - arm.root[1], far = Math.hypot(dx, dy), k = clamp(Math.abs(grip), 0, 1) * smooth((a + b + 26 - far) / 26) * smooth((far - 36) / 30);
  if (k <= 0) return arm;
  const d = clamp(far, 62, a + b - 1), upper = Math.atan2(dx, dy) - Math.acos(clamp((a * a + d * d - b * b) / (2 * a * d), -1, 1)), end: Point = [arm.root[0] + (dx / far) * d, arm.root[1] + (dy / far) * d];
  const lower = Math.atan2(end[0] - arm.root[0] - Math.sin(upper) * a, end[1] - arm.root[1] - Math.cos(upper) * a), near = (from: number, to: number) => lerp(from, from + Math.atan2(Math.sin(to - from), Math.cos(to - from)), k), fore = near(arm.lower, lower);
  return limb(arm.root, a, b, near(arm.upper, upper), fore, fore + arm.tip - arm.lower);
}
