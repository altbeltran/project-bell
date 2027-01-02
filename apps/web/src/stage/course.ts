import type { ClipName, RoofClip } from "../motion/clips/shared.ts";

// A way over the roofs, without anything that draws. Given a time, it says where the ninja is, how tall, which way up and
// what the body does. Places are those of the painting of the main menu, 1600 × 900 (rooftops in art/scenes.ts).

/** Grid units from head to foot, and how fast the clip for running goes over the ground. */
export const TALL = 610, RUN_SPEED = 1050;
/** Somewhere to stand: where the feet are, how tall one looks there, and which way the wall leans, in turns. 0 is the ground. */
export interface Spot { x: number; y: number; tall: number; lean?: number }
export type Leg =
  | { do: "run"; to: Spot; /** How much faster than in a fight. Small people look slow. */ rate: number }
  | { do: "leap"; to: Spot; time: number; /** How high above the straight line. */ up: number; /** Whole turns in the air, forwards. Backwards when negative. */ over?: number; /** A curve sideways. */ out?: number }
  | { do: "rest"; clip: RoofClip; time: number; face?: 1 | -1 };
export interface Course { from: Spot; face: 1 | -1; legs: readonly Leg[] }

/** Where the ninja stands on the main menu. */
export const HOME: Spot = { x: 1180, y: 806, tall: 561 };
const TOP: Spot = { x: 940, y: 282, tall: 94 }, far = 80, near = 98;
/** Down from the tower, right up to the viewer. */
const DIVE: Leg = { do: "leap", to: HOME, time: 1.02, up: 52, over: 2 };

/** In from the right, over two roofs and a chimney, across the sun, and up the tower. */
const RIGHT: Course = {
  from: { x: 1690, y: 640, tall: far }, face: -1,
  legs: [
    { do: "leap", to: { x: 1566, y: 576, tall: far }, time: 0.36, up: 40 }, { do: "run", to: { x: 1470, y: 576, tall: far }, rate: 1.9 },
    { do: "leap", to: { x: 1440, y: 506, tall: far }, time: 0.26, up: 22 }, { do: "leap", to: { x: 1372, y: 538, tall: far }, time: 0.38, up: 46, over: 1 }, { do: "run", to: { x: 1302, y: 538, tall: far }, rate: 1.9 },
    { do: "leap", to: { x: 1002, y: 514, tall: 86, lean: 0.25 }, time: 0.86, up: 132 }, { do: "run", to: { x: 995, y: 436, tall: 88, lean: 0.25 }, rate: 1.9 },
    { do: "leap", to: TOP, time: 0.62, up: 66, over: -1, out: 46 }, { do: "rest", clip: "perch", time: 0.62, face: 1 }, DIVE,
  ],
};
/** In from the left, over the three roofs in front. The menu covers most of them, so this goes quickly. */
const LEFT: Course = {
  from: { x: 40, y: 640, tall: near }, face: 1,
  legs: [
    { do: "leap", to: { x: 190, y: 627, tall: near }, time: 0.3, up: 40 }, { do: "run", to: { x: 238, y: 627, tall: near }, rate: 2.2 },
    { do: "leap", to: { x: 446, y: 644, tall: near }, time: 0.44, up: 78, over: 1 }, { do: "run", to: { x: 514, y: 644, tall: near }, rate: 2.2 },
    { do: "leap", to: { x: 680, y: 655, tall: near }, time: 0.42, up: 76 }, { do: "run", to: { x: 764, y: 655, tall: near }, rate: 2 },
    { do: "leap", to: { x: 880, y: 514, tall: 92, lean: -0.25 }, time: 0.6, up: 84 }, { do: "run", to: { x: 886, y: 436, tall: 90, lean: -0.25 }, rate: 1.9 },
    { do: "leap", to: TOP, time: 0.62, up: 66, over: -1, out: -46 }, { do: "rest", clip: "perch", time: 0.62, face: 1 }, DIVE,
  ],
};
/** Away over the edge of the picture. */
const AWAY: Course = { from: HOME, face: 1, legs: [{ do: "run", to: { ...HOME, x: 1400 }, rate: 1.1 }, { do: "leap", to: { x: 1900, y: 800, tall: 590 }, time: 0.62, up: 150 }] };
/** On the spot, head over heels. */
const BACKFLIP: Course = { from: HOME, face: 1, legs: [{ do: "leap", to: { ...HOME, x: 1130 }, time: 0.72, up: 190, over: -1 }] };
export const COURSES = { right: RIGHT, left: LEFT, away: AWAY, backflip: BACKFLIP } as const;
export type CourseId = keyof typeof COURSES;

export interface Moment { x: number; y: number; tall: number; /** In radians, clockwise. */ turn: number; face: 1 | -1; clip: ClipName | RoofClip; rate: number; leg: number; /** In the air there is no shadow under the feet. */ air: boolean; /** How much of this leg is done. */ k: number }
const mix = (a: number, b: number, k: number) => a + (b - a) * k, TURN = Math.PI * 2, HIPS = 0.49;
/** The middle of the body, which everything in the air turns around. */
const middle = (s: Spot): readonly [number, number] => { const a = (s.lean ?? 0) * TURN, h = s.tall * HIPS; return [s.x + Math.sin(a) * h, s.y - Math.cos(a) * h]; };
const lengthOf = (from: Spot, leg: Leg) => (leg.do === "run" ? Math.hypot(leg.to.x - from.x, leg.to.y - from.y) / ((RUN_SPEED * leg.rate * (from.tall + leg.to.tall)) / 2 / TALL) : leg.time);
export const lasts = (course: Course): number => { let from = course.from, all = 0; for (const leg of course.legs) { all += lengthOf(from, leg); if (leg.do !== "rest") from = leg.to; } return all; };

/** Where the ninja is after so many seconds. Before the first leg and after the last one, they stand at its end. */
export function momentOf(course: Course, time: number): Moment {
  let { from, face } = course, left = Math.max(0, time);
  for (const [i, leg] of course.legs.entries()) {
    const length = lengthOf(from, leg), last = i === course.legs.length - 1;
    if (leg.do === "rest" && leg.face) face = leg.face;
    if (left < length || last) {
      const k = Math.min(1, left / length);
      if (leg.do === "rest") return { x: from.x, y: from.y, tall: from.tall, turn: (from.lean ?? 0) * TURN, face, clip: leg.clip, rate: 1, leg: i, air: false, k };
      const { to } = leg, a = (from.lean ?? 0) * TURN, b = (to.lean ?? 0) * TURN;
      if (leg.do === "run") return { x: mix(from.x, to.x, k), y: mix(from.y, to.y, k), tall: mix(from.tall, to.tall, k), turn: a, face, clip: "run", rate: leg.rate, leg: i, air: false, k };
      // Whoever comes closer grows slowly at first and then very fast
      const tall = from.tall * (to.tall / from.tall) ** (k ** 1.25), close = Math.abs(to.tall - from.tall) < 60 ? k : mix(k, (tall - from.tall) / (to.tall - from.tall), 0.55);
      const [x0, y0] = middle(from), [x1, y1] = middle(to), over = leg.over ?? 0, turning = over ? Math.min(1, Math.max(0, (k - 0.1) / 0.78)) : k, eased = over ? turning * turning * (3 - 2 * turning) * 0.35 + turning * 0.65 : turning;
      // From a wall one turns on in the direction of the flip, and never back
      const aim = b + over * face * TURN, turn = mix(a, aim, eased), x = mix(x0, x1, close) + Math.sin(Math.PI * k) * (leg.out ?? 0), y = mix(y0, y1, close) - 4 * leg.up * k * (1 - k), h = tall * HIPS;
      const clip = !over ? (k < 0.82 || to.lean ? "vault" : "drop") : k < 0.14 ? "vault" : k < 0.74 ? "tuck" : "drop";
      return { x: x - Math.sin(turn) * h, y: y + Math.cos(turn) * h, tall, turn, face, clip, rate: 1, leg: i, air: true, k };
    }
    left -= length; if (leg.do !== "rest") from = leg.to;
  }
  throw new Error("A course needs at least one leg");
}
