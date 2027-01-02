import type { Point } from "../art/pen.ts";
import { BONES, BUILD, HIPS, MID, UPPER, raised } from "../art/rig.ts";
import type { PersonLook } from "../art/rig.ts";
import { BALL, RAD, clamp, down, trunkPoint, turned } from "./bend.ts";
import type { TrunkBind, TrunkNow } from "./bend.ts";
import type { Pose } from "./pose.ts";

// Seventeen bones: hips, chest and head, two arms and two legs of three bones each, the weapon, and the root that carries
// them all. A pose goes in, places and angles come out. Points are on the grid of the drawings, the ground at y = 700.

export const GROUND = 700, HOME: Point = UPPER.hips;
export const TRUNK: TrunkBind = { hips: HOME, waist: raised([MID, 380]), neck: raised([249, 238]), belt: raised([MID, 414])[1], ground: GROUND };
/** Clips were written for legs of 248 units. Who has longer ones goes down further in the same crouch. */
const DEEPER = (BONES.thigh + BONES.shin) / 248;
/** The far foot stands a little higher on the picture, because it is further away. */
const DEPTH = { near: 0, far: 8 } as const;
/** Where a foot rolls: over the ball when the heel rises, over the heel when the toes do. Seen from the ankle. */
const HEEL: Point = [-20, BONES.sole];
/** Where the head sits on the neck. */
export const NECK: Point = raised([248, 222]);
export const shoulderOf = (frame: PersonLook["frame"], side: "near" | "far"): Point => raised(side === "near" ? [MID - BUILD[frame].shoulder + 14, 262] : [MID + BUILD[frame].shoulder - 16, 260]);

export interface Limb { root: Point; joint: Point; end: Point; /** Angles of the bones, in radians from straight down. */ upper: number; lower: number; tip: number }
export interface Bones { trunk: TrunkNow; /** Where the head turns, and where the collar lies on the chest. */ neck: Point; collar: Point; head: number; armN: Limb; armF: Limb; legN: Limb; legF: Limb; /** How much of the leg's length the pose asks for. More than 1 cannot be reached. */ reach: number }

export const limb = (root: Point, a: number, b: number, upper: number, lower: number, tip: number): Limb => {
  const d = down(upper), e = down(lower), joint: Point = [root[0] + d[0] * a, root[1] + d[1] * a];
  return { root, joint, end: [joint[0] + e[0] * b, joint[1] + e[1] * b], upper, lower, tip };
};
/** Where the ankle is, so that the part of the foot that touches the ground stays where it is while the foot rolls. */
export function ankleOf(foot: number, lift: number, heel: number, side: "near" | "far"): Point {
  const over = heel >= 0 ? BALL : HEEL, [x, y] = turned(-over[0], -over[1], heel * RAD);
  return [MID + foot + over[0] + x, GROUND - DEPTH[side] - lift + y];
}
/** The knee is found, not given: it always bends forwards and always reaches the foot. */
function legTo(root: Point, [x, y]: Point, heel: number): Limb & { reach: number } {
  const { thigh: a, shin: b } = BONES, dx = x - root[0], dy = y - root[1], far = Math.hypot(dx, dy), d = clamp(far, Math.abs(a - b) + 4, a + b - 0.5), to = Math.atan2(dx, dy);
  const upper = to + Math.acos(clamp((a * a + d * d - b * b) / (2 * a * d), -1, 1)), k = down(upper), knee: Point = [root[0] + k[0] * a, root[1] + k[1] * a], end = down(to);
  const lower = Math.atan2(root[0] + end[0] * d - knee[0], root[1] + end[1] * d - knee[1]);
  return { ...limb(root, a, b, upper, lower, -heel * RAD), reach: far / (a + b) };
}

export function solve(p: Pose, frame: PersonLook["frame"], sway = 0): Bones {
  const hips: Point = [HOME[0] + p.x, HOME[1] + (p.y > 0 ? p.y * DEEPER : p.y)], hip = p.hip * RAD;
  const socket = (side: "near" | "far"): Point => { const [x, y] = turned(HIPS[side][0] - HOME[0], HIPS[side][1] - HOME[1], hip); return [hips[0] + x, hips[1] + y]; };
  const legN = legTo(socket("near"), ankleOf(p.footN, p.liftN, p.heelN, "near"), p.heelN), legF = legTo(socket("far"), ankleOf(p.footF, p.liftF, p.heelF, "far"), p.heelF);
  // Cloth lies on whichever thigh is further out, in front and behind
  const front = Math.max(legN.upper, legF.upper), back = Math.min(legN.upper, legF.upper);
  const trunk: TrunkNow = { hips, hip, chest: p.chest * RAD, head: p.head * RAD, twist: p.twist, breath: p.breath, skirt: [Math.min(0.12, back * 0.75) + sway, clamp(front * 0.5, -0.1, 0.5) + sway * 0.7] };
  const at = (q: Point) => trunkPoint(TRUNK, trunk, q[0], q[1]), lean = hip + trunk.chest;
  const arm = (side: "near" | "far", a: number, e: number, h: number): Limb => {
    // Turned shoulders swing around the spine: one comes forwards while the other goes back
    const [sx, sy] = shoulderOf(frame, side), k = side === "near" ? 18 : -14, root = at([sx + p.twist * k, sy + Math.abs(p.twist) * 3]), upper = a * RAD - lean, lower = upper + e * RAD;
    return limb(root, BONES.upperArm, BONES.forearm, upper, lower, lower + h * RAD);
  };
  return { trunk, neck: at(NECK), collar: at(TRUNK.neck), head: p.head * RAD, armN: arm("near", p.armN, p.elbowN, p.handN), armF: arm("far", p.armF, p.elbowF, p.handF), legN, legF, reach: Math.max(legN.reach, legF.reach) };
}
