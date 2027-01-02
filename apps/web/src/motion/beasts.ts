import type { Point } from "../art/pen.ts";
import { RAD, bendCloth, clamp, down, smooth, turned } from "./bend.ts";
import { REST } from "./pose.ts";
import type { Pose } from "./pose.ts";
import { GROUND, limb } from "./skeleton.ts";
import type { Limb } from "./skeleton.ts";

// The skeletons of everybody who is not human. They take the same poses as people and make of them what their bodies can
// do. A pose goes in, places and angles come out, on the grid of the drawings. No pictures here, so that tests can look.

const add = (a: Point, b: Point): Point => [a[0] + b[0], a[1] + b[1]];

// ───────────── Hound ─────────────

/**
 * Four legs of three bones, a back that bends, a neck that reaches, and jaws. All zeros is how it stands. `hip` tips the
 * whole back, front down if positive, and `chest` rounds it. Feet are the hind legs, paws the front legs.
 */
export const HOUND = {
  /** Where the back begins and ends, and where the neck is fastened at the chest and at the skull. */
  hips: [140, 552], chest: [344, 536], neck: [[326, 516], [358, 462]], jaw: [380, 476],
  /** Hip and shoulder joints, the bones from there to the paw, and where each paw stands. */
  hind: { top: { N: [138, 560], F: [170, 556] }, bones: [64, 60, 42], home: { N: 132, F: 196 }, slant: 16 },
  fore: { top: { N: [338, 548], F: [370, 542] }, bones: [64, 74, 24], home: { N: 346, F: 412 }, slant: 10 },
  /** From the last joint of a leg to the ground, and from a knee or an elbow that lies on it. */
  paw: 15, floor: 24,
} as const;
/** The bones of a leg from top to paw, as places and as angles from straight down. */
export interface Paw { joints: [Point, Point, Point, Point]; turns: [number, number, number, number]; /** How long the bones look. */ long: [number, number, number]; reach: number }
export interface HoundBones { hips: Point; spine: number[]; neck: [Point, Point]; neckTurn: number; head: number; jaw: number; hindN: Paw; hindF: Paw; foreN: Paw; foreF: Paw; reach: number }

/** The knee of a hind leg bends forwards, the elbow of a front leg backwards. Both are found from where the paw is. */
function pawTo(root: Point, kind: "hind" | "fore", side: "N" | "F", x: number, lift: number, heel: number): Paw {
  const { bones: [a, b, c], home, slant } = HOUND[kind], last = (slant - heel) * RAD, end: Point = [home[side] + x, GROUND - HOUND.paw - (side === "F" ? 8 : 0) - lift], k = down(last), hock: Point = [end[0] - k[0] * c, end[1] - k[1] * c];
  const dx = hock[0] - root[0], dy = hock[1] - root[1], far = Math.hypot(dx, dy), d = clamp(far, Math.abs(a - b) + 6, a + b - 0.5), bend = Math.acos(clamp((a * a + d * d - b * b) / (2 * a * d), -1, 1)), upper = Math.atan2(dx, dy) + (kind === "hind" ? bend : -bend);
  const u = down(upper), sunk = root[1] + u[1] * a - (GROUND - HOUND.floor), to: Point = [root[0] + (dx / (far || 1)) * d, root[1] + (dy / (far || 1)) * d];
  // No knee goes through the ground. It turns outwards instead, and is seen a little shortened
  const knee: Point = [root[0] + u[0] * a, root[1] + u[1] * a - Math.max(0, sunk)], turn = Math.atan2(knee[0] - root[0], knee[1] - root[1]), lower = Math.atan2(to[0] - knee[0], to[1] - knee[1]), long: Paw["long"] = [Math.hypot(knee[0] - root[0], knee[1] - root[1]), Math.hypot(to[0] - knee[0], to[1] - knee[1]), c], ankle = to;
  // A paw is flat on the ground, and hangs from the leg in the air
  return { joints: [root, knee, ankle, [ankle[0] + k[0] * c, ankle[1] + k[1] * c]], turns: [turn, lower, last, smooth(lift / 26) * (last - 26 * RAD)], long, reach: far / (a + b) };
}
const spot = new Float32Array(2), found = new Float32Array(2);
/** Where a point of the back is now. */
export function onBack(b: Pick<HoundBones, "hips" | "spine">, [x, y]: Point): Point { spot[0] = x; spot[1] = y; bendCloth(spot, found, HOUND.hips, HOUND.chest, b.hips, b.spine); return [found[0]!, found[1]!]; }

export function solveHound(p: Pose): HoundBones {
  const hips = add(HOUND.hips, [p.x, p.y]), spine = [0, 0.15, 0.5, 0.85, 1].map((k) => (p.hip + p.chest * k) * RAD), back = { hips, spine }, [root, skull] = HOUND.neck;
  const at = onBack(back, root), neckTurn = (p.hip + p.chest) * 0.55 * RAD + p.neck * RAD, long = 1 + p.stretch, [nx, ny] = turned((skull[0] - root[0]) * long, (skull[1] - root[1]) * long, neckTurn);
  const leg = (kind: "hind" | "fore", side: "N" | "F", x: number, lift: number, heel: number) => pawTo(onBack(back, HOUND[kind].top[side]), kind, side, x, lift, heel);
  const legs = { hindN: leg("hind", "N", p.footN, p.liftN, p.heelN), hindF: leg("hind", "F", p.footF, p.liftF, p.heelF), foreN: leg("fore", "N", p.pawN, p.riseN, p.bendN), foreF: leg("fore", "F", p.pawF, p.riseF, p.bendF) };
  return { ...back, neck: [at, add(at, [nx, ny])], neckTurn, head: p.head * RAD, jaw: p.jaw * RAD, ...legs, reach: Math.max(...Object.values(legs).map((l) => l.reach)) };
}
/** Between the teeth, where a bite lands. */
export const mouthOf = (b: HoundBones): Point => add(b.neck[1], turned(466 - HOUND.neck[1][0], 474 - HOUND.neck[1][1], b.head));

// ───────────── Moth ─────────────

/**
 * Four wings around a small body that hangs in the air. `arm` lifts the wings on one side and `elbow` closes them: at 90
 * they are seen edge on. The lower pair follows a little late. `hip` tips the body, `chest` curls its tail, and `foot`
 * swings all legs forwards.
 */
export const MOTH = {
  middle: [246, 392], head: [266, 356], tail: [[232, 428], [184, 546]], legs: [[252, 436], [250, 530]],
  upperN: [[238, 410], [60, 214]], lowerN: [[238, 424], [136, 540]], upperF: [[250, 406], [392, 216]], lowerF: [[252, 420], [334, 518]],
  feelers: [[[272, 318], [216, 236]], [[288, 316], [358, 250]]],
} as const;
export interface Wing { at: Point; raise: number; fold: number }
export interface MothBones { middle: Point; turn: number; head: Point; headTurn: number; tail: Point; tailTurns: number[]; legs: Point; legsTurn: number; upperN: Wing; lowerN: Wing; upperF: Wing; lowerF: Wing }
export function solveMoth(p: Pose): MothBones {
  const turn = p.hip * RAD, middle = add(MOTH.middle, [p.x, p.y]), at = (q: Point): Point => add(middle, turned(q[0] - MOTH.middle[0], q[1] - MOTH.middle[1], turn));
  const wing = (q: readonly [Point, Point], raise: number, fold: number): Wing => ({ at: at(q[0]), raise: turn + raise * RAD, fold: fold * RAD });
  // Lifted wings turn towards each other: the near ones clockwise, the far ones the other way
  return {
    middle, turn, head: at(MOTH.head), headTurn: p.head * RAD, tail: at(MOTH.tail[0]), tailTurns: [0, 0.3, 0.6, 0.85, 1].map((k) => turn - p.chest * k * RAD), legs: at(MOTH.legs[0]), legsTurn: turn - p.footN * RAD,
    upperN: wing(MOTH.upperN, p.armN, p.elbowN), upperF: wing(MOTH.upperF, -p.armF, p.elbowF), lowerN: wing(MOTH.lowerN, Math.max(-38, p.armN * 0.6), p.elbowN * 0.85), lowerF: wing(MOTH.lowerF, -Math.max(-38, p.armF * 0.6), p.elbowF * 0.85),
  };
}

// ───────────── Straw sentinel ─────────────

/** A post in a stone, and straw around it. `chest` bends the post, `armN` tips the beam, and `twist` turns everything on the post, in whole turns. */
export const SENTINEL = { foot: [240, 676], neck: [240, 300], beam: [240, 338] } as const;
export interface SentinelBones { foot: Point; turns: number[]; beam: Point; beamTurn: number; wide: number; neck: Point; head: number }
export function solveSentinel(p: Pose): SentinelBones {
  const foot = add(SENTINEL.foot, [p.x, p.y]), turns = [0, 0.35, 0.65, 0.9, 1].map((k) => p.chest * k * RAD), on = (q: Point): Point => { spot[0] = q[0]; spot[1] = q[1]; bendCloth(spot, found, SENTINEL.foot, SENTINEL.neck, foot, turns); return [found[0]!, found[1]!]; };
  return { foot, turns, beam: on(SENTINEL.beam), beamTurn: (p.chest + p.armN) * RAD, wide: Math.cos(p.twist * Math.PI * 2), neck: on(SENTINEL.neck), head: p.head * RAD };
}

// ───────────── Kiln Mother ─────────────

/**
 * A kiln with a fire in it, two arms of clay, tongs in the near hand and a ladle in the far one. She stands on her own
 * weight: `y` presses her down or lifts her off the ground, `chest` leans her, `swell` fills her. Angles of the arms are
 * those of people. `jaw` opens the tongs and `open` lifts the grate. Below zero there is no fire left behind it.
 */
export const KILN = {
  middle: 241, foot: [241, 700], neck: [248, 330], shoulders: { N: [150, 356], F: [342, 352] }, upper: 100, lower: 104,
  /** How tongs and ladle point away from the hand as they are drawn: straight to the right. */
  tongs: 214, ladle: 150,
} as const;
/** How she stands. The arms have angles of their own, so this is not all zeros. */
export const KILN_STANCE: Pose = { ...REST, armN: -20, elbowN: 98, handN: 34, armF: -20, elbowF: 86, handF: -58, jaw: 12 };
export interface KilnBones { armN: Limb; armF: Limb; neck: Point; neckTurn: number; head: number; jaw: number; open: number; now: KilnNow }
/** What her body is made of: how high, how wide, and how far it leans. */
export interface KilnNow { x: number; y: number; lean: number; press: number; swell: number }
/** Where a point of the kiln is now. The ground does not give way: pressed down she gets wider. */
export function kilnPoint({ x: dx, y: dy, lean, press, swell }: KilnNow, x: number, y: number): Point {
  const up = (GROUND - y) / 340, belly = Math.sin(clamp(up, 0, 1) * Math.PI * 0.8 + 0.3), wide = 1 + swell * 0.12 * belly + press * 0.55 * (1 - clamp(up, 0, 1) * 0.5), high = (GROUND - y) * (1 - press) * (1 + swell * 0.045), a = lean * smooth(clamp(up, 0, 1.4) / 1.4) * 1.1;
  const [ox, oy] = turned((x - KILN.middle) * wide, -high, a);
  return [KILN.middle + dx + ox, GROUND + dy + oy];
}
export function solveKiln(p: Pose): KilnBones {
  const now: KilnNow = { x: p.x, y: Math.min(0, p.y), press: Math.max(0, p.y) / 610, lean: p.chest * RAD, swell: p.swell }, lean = p.chest * RAD;
  const arm = (side: "N" | "F", a: number, e: number, h: number): Limb => { const [x, y] = KILN.shoulders[side], upper = a * RAD - lean * 0.8, lower = upper + e * RAD; return limb(kilnPoint(now, x, y), KILN.upper, KILN.lower, upper, lower, lower + h * RAD); };
  const [nx, ny] = kilnPoint(now, KILN.neck[0], KILN.neck[1]), neckTurn = lean * 0.7, [ox, oy] = turned(0, -p.stretch * 60, neckTurn + p.neck * RAD);
  return { now, armN: arm("N", p.armN, p.elbowN, p.handN), armF: arm("F", p.armF, p.elbowF, p.handF), neck: [nx + ox, ny + oy], neckTurn, head: p.head * RAD, jaw: p.jaw * RAD, open: clamp(p.open, -1, 1) };
}
/** The end of what somebody holds, which points along `tip`. */
export const endOf = (l: Limb, long: number): Point => { const d = down(l.tip); return [l.end[0] + d[0] * long, l.end[1] + d[1] * long]; };

/** Where a blow of each of them lands: teeth or paws, wings, a wooden arm, the tongs. */
export const TOUCH = {
  hound: (p: Pose, clip: string): Point => { const b = solveHound(p); return clip === "pounce" || clip === "special" ? b.foreN.joints[3] : mouthOf(b); },
  moth: (p: Pose): Point => { const [x, y] = solveMoth(p).middle; return [x + 74, y + 30]; },
  sentinel: (p: Pose): Point => { const b = solveSentinel(p); return add(b.beam, turned(224 * Math.max(0.5, Math.abs(b.wide)), -70, b.beamTurn)); },
  "kiln-mother": (p: Pose): Point => endOf(solveKiln(p).armN, KILN.tongs - 14),
} as const;
