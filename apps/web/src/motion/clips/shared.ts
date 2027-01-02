import { REST } from "../pose.ts";
import type { Channel, Clip, Key, Pose } from "../pose.ts";

// Movements that everybody shares. They are written for a sword in the near hand; styles.ts fits them to other weapons.
// Angles and places are explained in pose.ts. A key only says what changes, so arms, trunk and feet can each arrive in
// their own time. Watch every change on /motion.html before it goes anywhere else.

const inOrder = (keys: Key[]): Key[] => keys.sort((a, b) => a.t - b.t);

/** Ready to fight: weight low, back heel up, blade towards the foe, free hand in front of the chest. */
export const STANCE: Pose = {
  ...REST, x: -8, y: 34, hip: 7, chest: 9, twist: -0.2, head: 3,
  armN: -34, elbowN: 88, handN: 6, armF: 26, elbowF: 92, handF: 0,
  footN: -98, heelN: 16, footF: 84,
};

const idle: Clip = {
  length: 3.2, loop: true,
  keys: [
    { t: 0, x: -8, y: 34, breath: -1, chest: 9, hip: 7, twist: -0.2, head: 3, armN: -34, elbowN: 88, handN: 6, armF: 26, elbowF: 92, footN: -98, heelN: 16, footF: 84 },
    { t: 0.85, handN: 3 }, { t: 1, armF: 28, elbowF: 89 },
    { t: 1.35, x: -4, y: 29, breath: 1, chest: 6.5, hip: 6, head: 1.5, armN: -36.5, elbowN: 91 },
    { t: 1.7, twist: -0.12, heelN: 18 }, { t: 2.3, handN: 9, armF: 24.5, elbowF: 95 },
  ],
};

/** Steps: how long both of them take, how fast the ground goes by, and for how much of the time a foot stands on it. */
export interface Gait { length: number; speed: number; ground: number; front: number; back: number; /** How the foot rolls while it stands. */ roll?: readonly (readonly [at: number, heel: number])[]; air: readonly (readonly [at: number, foot: number, lift: number, heel: number])[] }
const RUN: Gait = { length: 0.52, speed: 1050, ground: 0.34, front: 84, back: 46, air: [[0.5, -114, 74, 82], [0.66, -26, 112, 58], [0.82, 84, 70, 6], [0.93, 112, 22, -14]] };
const WALK: Gait = { length: 0.96, speed: 330, ground: 0.6, front: 78, back: 34, roll: [[0.1, 0], [0.5, 18]], air: [[0.7, -112, 26, 52], [0.8, -34, 40, 34], [0.9, 52, 26, -2], [0.96, 84, 8, -12]] };
/** One foot, from the moment it touches the ground. `names` says which one: where it is, how high, and its heel. Both feet do the same, half a circle apart. */
export const footOf = ({ length, speed, ground, front, back: heelUp, roll = [], air }: Gait, [foot, lift, heel]: readonly [Channel, Channel, Channel], from: number): Key[] => {
  const back = front - speed * length * ground, path: (readonly [at: number, foot: number, lift: number, heel: number, sharp?: true])[] = [[0, front, 0, -10, true], ...roll.map(([at, heel]) => [at, front - speed * length * at, 0, heel, true] as const), [ground, back, 0, heelUp, true], ...air];
  return [...path.map(([at, x, up, turn, sharp]) => ({ t: ((at + from) % 1) * length, [foot]: x, [lift]: up, [heel]: turn, ...(sharp && { sharp }) })), { t: ((ground * 0.42 + from) % 1) * length, [heel]: 0, [foot]: front - speed * length * ground * 0.42, [lift]: 0 }];
};
export const NEAR = ["footN", "liftN", "heelN"] as const, FAR = ["footF", "liftF", "heelF"] as const;
const L = RUN.length;
const run: Clip = {
  length: L, loop: true, speed: RUN.speed,
  keys: [
    ...footOf(RUN, NEAR, 0), ...footOf(RUN, FAR, 0.5),
    // Down after each step, up between them
    { t: 0, y: 24 }, { t: L * 0.12, y: 34 }, { t: L * 0.4, y: 10 }, { t: L * 0.5, y: 24 }, { t: L * 0.62, y: 34 }, { t: L * 0.9, y: 10 },
    { t: 0, x: 14, hip: 15, chest: 20, head: 9, breath: 0 }, { t: L * 0.12, chest: 24, head: 5 }, { t: L * 0.4, chest: 18, head: 10 }, { t: L * 0.62, chest: 24, head: 5 }, { t: L * 0.9, chest: 18, head: 10 },
    // The blade stays low and behind. The free arm does the pumping
    { t: L * 0.03, twist: -0.75, armN: -58, elbowN: 74, handN: -128, armF: 66, elbowF: 88 }, { t: L * 0.53, twist: 0.7, armN: -4, elbowN: 88, handN: -142, armF: -46, elbowF: 74 },
  ].sort((a, b) => a.t - b.t),
  marks: [{ t: 0.01, mark: "step" }, { t: L / 2 + 0.01, mark: "step" }],
};

const W = WALK.length;
const walk: Clip = {
  length: W, loop: true, speed: WALK.speed,
  keys: inOrder([
    ...footOf(WALK, NEAR, 0), ...footOf(WALK, FAR, 0.5),
    ...[0, 0.5].flatMap((k) => [{ t: W * k, y: 22 }, { t: W * (k + 0.12), y: 27 }, { t: W * (k + 0.36), y: 13 }]),
    { t: 0, x: 2, hip: 4, chest: 6, head: 2, breath: 0 }, { t: W * 0.25, chest: 8 }, { t: W * 0.75, chest: 7 },
    { t: W * 0.02, twist: -0.45, armN: -40, elbowN: 48, handN: -86, armF: 26, elbowF: 40 }, { t: W * 0.52, twist: 0.35, armN: -8, elbowN: 52, handN: -96, armF: -26, elbowF: 26 },
  ]),
  marks: [{ t: 0.01, mark: "step" }, { t: W / 2 + 0.01, mark: "step" }],
};

/** Off with one push and low through the air, right up to the foe. The feet touch nothing on the way, so nothing slides. */
const dash: Clip = {
  length: 0.36, hold: true,
  keys: [
    { t: 0.06, x: -16, y: 78, hip: 20, chest: 20, twist: -0.5, head: 0, armN: -66, elbowN: 48, handN: -104, armF: 34, elbowF: 88, heelN: 34 },
    { t: 0.1, x: 30, y: 58, hip: 32, chest: 22, footN: -98, liftN: 0, heelN: 62, footF: 84, liftF: 0, heelF: 40, sharp: true },
    { t: 0.17, x: 52, y: 44, hip: 40, chest: 24, twist: -0.9, head: 8, armN: -88, elbowN: 30, handN: -100, armF: 72, elbowF: 54, footN: -216, liftN: 104, heelN: 84, footF: 120, liftF: 92, heelF: 30 },
    { t: 0.26, x: 40, y: 46, hip: 34, chest: 20, armN: -90, footN: -190, liftN: 96, heelN: 76, footF: 128, liftF: 60, heelF: 4 },
    { t: 0.34, x: -8, y: 62, hip: 12, chest: 6, twist: -1, head: 4, armN: -82, elbowN: 36, handN: -98, armF: 62, elbowF: 40, footN: -98, liftN: 0, heelN: 10, footF: 84, liftF: 0, heelF: -4, sharp: true },
    { t: 0.36, x: -14, y: 66 },
  ],
  faces: [{ from: 0, to: 0.36, face: "focus" }],
  marks: [{ t: 0.1, mark: "leap" }, { t: 0.34, mark: "land" }],
};

/** One long leap, backwards in a fight. Knees come up, and the landing is caught. */
const jump: Clip = {
  length: 0.66,
  keys: [
    { t: 0.09, x: 4, y: 84, hip: 16, chest: 14, head: 0, heelN: 8, armN: -52, elbowN: 60, handN: -30, armF: -10, elbowF: 60 },
    { t: 0.14, x: -10, y: 14, hip: 2, chest: 2, head: -4, footN: -98, liftN: 0, heelN: 52, footF: 84, liftF: 0, heelF: 58, sharp: true },
    { t: 0.28, x: -10, y: -78, hip: 4, chest: 16, twist: 0.3, head: 6, armN: -10, elbowN: 70, handN: -30, armF: 84, elbowF: 34, footN: -76, liftN: 158, heelN: 50, footF: 62, liftF: 186, heelF: 36 },
    { t: 0.36, y: -58, hip: 8, chest: 14, footN: -92, liftN: 112, heelN: 34, footF: 78, liftF: 128, heelF: 16 },
    { t: 0.46, x: -6, y: 66, hip: 12, chest: 14, head: 6, armN: -40, elbowN: 74, handN: -8, armF: 50, elbowF: 70, footN: -98, liftN: 0, heelN: 26, footF: 84, liftF: 0, heelF: 0, sharp: true },
    { t: 0.51, y: 82, hip: 14, chest: 18 },
  ],
  marks: [{ t: 0.14, mark: "leap" }, { t: 0.46, mark: "land" }],
};

/** From low behind, forwards and up. */
const strike: Clip = {
  length: 0.86,
  keys: [
    { t: 0.13, x: -40, y: 58, hip: 0, chest: -5, twist: -1, head: 4, armN: -72, elbowN: 34, handN: -92, armF: 58, elbowF: 44, heelN: 0 },
    { t: 0.23, x: -46, y: 64, hip: -1, chest: -8, twist: -1.1, armN: -80, elbowN: 36, handN: -98, armF: 64, elbowF: 36, heelN: 0, footF: 84, liftF: 0, heelF: 0 },
    { t: 0.28, footF: 118, liftF: 22, heelF: -8 }, { t: 0.33, footF: 148, liftF: 0, heelF: 0, sharp: true },
    { t: 0.3, x: 6, y: 52, hip: 10, chest: 8, twist: -0.6, armN: -66, elbowN: 30, handN: -96, armF: 50, elbowF: 50, heelN: 14 },
    // The elbow gives a little, so that the point clears the ground
    { t: 0.335, elbowN: 42 },
    { t: 0.37, x: 58, y: 52, hip: 15, chest: 17, twist: 1, head: -2, armN: 96, elbowN: 10, handN: -52, armF: -44, elbowF: 50, heelN: 42 },
    { t: 0.43, x: 66, y: 50, hip: 14, chest: 9, twist: 1.1, armN: 148, elbowN: 20, handN: -24, armF: -58, elbowF: 58, heelN: 46 },
    { t: 0.55, x: 62, y: 50, hip: 13, chest: 8, twist: 1, head: 0, armN: 152, elbowN: 26, handN: -16, armF: -54, elbowF: 62, heelN: 44, footF: 148, liftF: 0 },
    { t: 0.66, footF: 112, liftF: 16 }, { t: 0.74, footF: 84, liftF: 0 },
    { t: 0.68, y: 42, armN: 40, elbowN: 92, handN: 10 },
  ].sort((a, b) => a.t - b.t) as Key[],
  faces: [{ from: 0.06, to: 0.27, face: "focus" }, { from: 0.27, to: 0.52, face: "shout" }],
  marks: [{ t: 0.29, mark: "swing" }, { t: 0.33, mark: "step" }, { t: 0.36, mark: "impact" }, { t: 0.74, mark: "step" }],
  trail: [0.29, 0.44],
};

/** Gathers strength, leaps, hangs in the air for a moment and comes down with the whole body behind the blade. */
const special: Clip = {
  length: 1.62,
  keys: [
    { t: 0.2, x: -26, y: 96, hip: 24, chest: 24, twist: -0.9, head: 8, armN: -84, elbowN: 46, handN: -96, armF: 40, elbowF: 118, heelN: 34 },
    { t: 0.44, x: -30, y: 104, hip: 27, chest: 28, twist: -1.1, head: 6, armN: -92, elbowN: 44, handN: -104, armF: 44, elbowF: 124, heelN: 38, footN: -98, footF: 84, liftN: 0, liftF: 0, heelF: 0 },
    // Off the ground with both feet
    { t: 0.52, x: 14, y: 6, hip: 10, chest: 4, twist: -0.4, head: -8, armN: 60, elbowN: 60, handN: -40, armF: 120, elbowF: 30, footN: -98, heelN: 62, liftN: 0, footF: 84, heelF: 52, liftF: 0, sharp: true },
    { t: 0.62, x: 48, y: -120, hip: 2, chest: -14, twist: -0.8, head: 2, armN: 176, elbowN: 62, handN: 10, armF: 112, elbowF: 24, footN: -96, liftN: 150, heelN: 74, footF: 104, liftF: 178, heelF: 26 },
    { t: 0.74, x: 74, y: -158, hip: 0, chest: -22, twist: -1, head: 10, armN: 196, elbowN: 74, handN: 22, armF: 100, elbowF: 18, footN: -84, liftN: 206, heelN: 88, footF: 132, liftF: 238, heelF: 30 },
    { t: 0.83, x: 92, y: -122, hip: 10, chest: -12, twist: -0.7, armN: 200, elbowN: 70, handN: 20, armF: 70, elbowF: 40, footN: -66, liftN: 150, heelN: 78, footF: 176, liftF: 170, heelF: 8 },
    // Down
    { t: 0.93, x: 118, y: 92, hip: 26, chest: 30, twist: 1.1, head: 2, armN: 94, elbowN: 8, handN: -44, armF: -62, elbowF: 40, footN: -52, liftN: 0, heelN: 58, footF: 232, liftF: 0, heelF: 0, sharp: true },
    { t: 0.99, y: 110, chest: 35, armN: 86, elbowN: 6, handN: -34, armF: -80 },
    { t: 1.18, x: 120, y: 100, hip: 25, chest: 32, twist: 1, head: 0, armN: 82, elbowN: 8, handN: -40, armF: -74, elbowF: 46, footN: -52, liftN: 0, heelN: 56, footF: 232, liftF: 0, heelF: 0 },
    // Two steps back
    { t: 1.3, x: 88, y: 66, footN: -78, liftN: 14, heelN: 26 }, { t: 1.38, footN: -98, liftN: 0, heelN: 12, footF: 232, liftF: 0 }, { t: 1.38, x: 58, y: 62 }, { t: 1.47, x: 20, y: 44, armN: 0, elbowN: 80, handN: -10 }, { t: 1.47, footF: 152, liftF: 24 }, { t: 1.56, footF: 84, liftF: 0 },
  ],
  faces: [{ from: 0.1, to: 0.5, face: "focus" }, { from: 0.5, to: 1.14, face: "shout" }],
  marks: [{ t: 0.52, mark: "leap" }, { t: 0.86, mark: "swing" }, { t: 0.93, mark: "land" }, { t: 0.94, mark: "impact" }, { t: 1.38, mark: "step" }, { t: 1.56, mark: "step" }],
  trail: [0.84, 1.0],
};

/** Away backwards, low on the ground with one hand down, and back again. */
const dodge: Clip = {
  length: 1,
  keys: [
    { t: 0.08, x: -2, y: 72, hip: 16, chest: 16, head: 0, armN: -30, elbowN: 70, armF: 40, elbowF: 80, footN: -98, liftN: 0, heelN: 4, footF: 84, liftF: 0, heelF: 0 },
    { t: 0.15, x: -44, y: 24, hip: -4, chest: 6, footF: 84, liftF: 0, heelF: 44, footN: -98, liftN: 0, heelN: 24, armF: 86, elbowF: 40, sharp: true },
    { t: 0.28, x: -140, y: -34, hip: 4, chest: 26, twist: 0.5, head: 6, armN: 30, elbowN: 70, handN: -40, armF: 92, elbowF: 22, footN: -214, liftN: 62, heelN: 40, footF: -14, liftF: 84, heelF: 34 },
    { t: 0.4, x: -206, y: 62, footN: -318, liftN: 0, heelN: 24, footF: -106, liftF: 24, heelF: -6, sharp: true },
    { t: 0.44, footF: -98, liftF: 0, heelF: 0, sharp: true },
    { t: 0.5, x: -214, y: 118, hip: 34, chest: 40, twist: -0.5, head: 2, armN: -86, elbowN: 26, handN: -60, armF: 76, elbowF: 26, footN: -318, liftN: 0, heelN: 40 },
    { t: 0.62, x: -210, y: 116, hip: 34, chest: 40, twist: -0.5, head: 0, armN: -90, elbowN: 24, handN: -62, armF: 76, elbowF: 26, footN: -318, liftN: 0, heelN: 42, footF: -98, liftF: 0, heelF: 0 },
    // Back in one long low step
    { t: 0.7, x: -140, y: 60, hip: 24, chest: 24, armN: -50, elbowN: 60, handN: -60, footN: -318, liftN: 0, heelN: 62, footF: -40, liftF: 34 },
    { t: 0.82, footF: 84, liftF: 0, sharp: true }, { t: 0.8, x: -48, y: 48, footN: -210, liftN: 48, heelN: 40 }, { t: 0.92, footN: -98, liftN: 0, heelN: 20 },
  ].sort((a, b) => a.t - b.t) as Key[],
  marks: [{ t: 0.15, mark: "leap" }, { t: 0.41, mark: "land" }, { t: 0.82, mark: "step" }, { t: 0.92, mark: "step" }],
};

/** The blow goes through the whole body: chest first, then the head, then the arms. */
const hit: Clip = {
  length: 0.62,
  keys: [
    { t: 0.06, x: -30, y: 30, hip: -9, chest: -22, twist: 0.7, sharp: true }, { t: 0.08, head: -28, armN: -6, elbowN: 60, handN: -30, armF: 52, elbowF: 60, heelF: -10 },
    { t: 0.15, x: -52, y: 44, hip: -8, chest: -12, twist: 0.5, head: -14, armN: 36, elbowN: 48, handN: -46, armF: 78, elbowF: 40, heelN: 0, heelF: -16 },
    { t: 0.3, x: -46, y: 58, hip: 8, chest: 20, twist: -0.2, head: 18, armN: -14, elbowN: 72, handN: -10, armF: 34, elbowF: 70, heelF: 0, heelN: 6 },
    { t: 0.44, x: -20, y: 44, hip: 9, chest: 14, head: 9 },
  ],
  faces: [{ from: 0, to: 0.4, face: "hurt" }],
};

/** Thrown off the feet, caught low, and two steps back into the fight. */
const hitHeavy: Clip = {
  length: 1.02,
  keys: [
    { t: 0.06, x: -46, y: 20, hip: -12, chest: -28, twist: 0.8, head: -34, footN: -98, liftN: 0, heelN: 40, footF: 84, liftF: 0, heelF: 30, sharp: true },
    { t: 0.08, armN: 6, elbowN: 50, handN: -40, armF: 70, elbowF: 46 },
    { t: 0.18, x: -128, y: 6, hip: -18, chest: -22, head: -24, armN: 60, elbowN: 34, handN: -50, armF: 104, elbowF: 24, footN: -190, liftN: 46, heelN: 18, footF: -6, liftF: 66, heelF: -18 },
    { t: 0.29, x: -178, y: 72, hip: 2, chest: 4, head: -4, footN: -272, liftN: 0, heelN: 22, footF: -86, liftF: 0, heelF: -12, sharp: true },
    { t: 0.4, x: -186, y: 104, hip: 26, chest: 34, twist: -0.3, head: 30, armN: -8, elbowN: 70, handN: -34, armF: 40, elbowF: 40, heelN: 34, heelF: 0 },
    { t: 0.56, x: -178, y: 98, hip: 24, chest: 30, head: 14, armN: -18, armF: 38, footN: -272, liftN: 0, heelN: 32, footF: -86, liftF: 0 },
    { t: 0.64, footF: -10, liftF: 26, heelF: 8 }, { t: 0.72, footF: 84, liftF: 0, heelF: 0, sharp: true }, { t: 0.72, x: -86, y: 62, hip: 16, chest: 16, footN: -272, liftN: 0, heelN: 54, sharp: true },
    { t: 0.8, footN: -180, liftN: 34, heelN: 40 }, { t: 0.89, footN: -98, liftN: 0, heelN: 18 },
  ],
  faces: [{ from: 0, to: 0.56, face: "hurt" }],
  marks: [{ t: 0.29, mark: "land" }, { t: 0.72, mark: "step" }, { t: 0.89, mark: "step" }],
};

/** Weight down and about to go. Whoever has been told what to do waits like this for the moment in which it happens. */
export const READY: Clip = {
  length: 1, loop: true,
  keys: [{ t: 0, x: -20, y: 60, hip: 13, chest: 15, head: 1, twist: -0.35, heelN: 24, breath: 0.6 }, { t: 0.5, x: -21, y: 62, chest: 16, breath: 1 }],
  faces: [{ from: 0, to: 1, face: "focus" }],
};

/** Behind the weapon, for as long as the guard lasts. */
export const BLOCK: Pose = { ...STANCE, x: -28, y: 62, hip: 2, chest: 8, twist: 0.3, head: 6, armN: 46, elbowN: 86, handN: -6, armF: 62, elbowF: 74, heelN: 22 };
const block: Clip = { length: 1.8, loop: true, keys: [{ ...BLOCK, t: 0, breath: -1 }, { t: 0.9, x: -26, y: 59, breath: 1, chest: 6 }] };
/** What gets through the guard. */
const brace: Clip = {
  length: 0.36,
  keys: [{ t: 0.05, x: -58, y: 70, hip: -5, chest: -2, head: -4, armN: 34, elbowN: 98, armF: 48, elbowF: 88, heelN: 6, sharp: true }, { t: 0.13, x: -64, y: 76, hip: 0, chest: 6 }],
  faces: [{ from: 0, to: 0.24, face: "focus" }],
};

/** Down on the heels, hands together, and all strength drawn inwards. It goes on for as long as it is needed. */
const charge: Clip = {
  length: 0.44, loop: true,
  keys: [
    { t: 0, x: -10, y: 112, hip: 12, chest: 12, twist: 0, head: 10, breath: 0, armN: 18, elbowN: 98, handN: -140, armF: 32, elbowF: 96, grip: 0, footN: -98, heelN: 46, footF: 84 },
    { t: 0.11, x: -7, chest: 13.5, breath: 0.8 }, { t: 0.22, x: -11, y: 109.5, chest: 11, armN: 20, armF: 34 }, { t: 0.33, x: -8, chest: 13, breath: -0.8 },
  ],
  faces: [{ from: 0, to: 0.44, face: "focus" }],
};

/** Two fingers before the lips, one breath, and the free hand sends it off. */
const cast: Clip = {
  length: 0.94,
  keys: [
    { t: 0.1, x: -18, y: 46, hip: 4, chest: 8, twist: 0.2, head: 5, armN: -52, elbowN: 40, handN: -84, armF: 56, elbowF: 116, grip: 0 },
    { t: 0.24, x: -24, y: 50, chest: 6, armN: -58, armF: 60, elbowF: 120, footF: 84, liftF: 0 },
    { t: 0.3, x: -34, y: 54, hip: 0, chest: -4, twist: 0.5, armF: 20, elbowF: 132 },
    { t: 0.31, footF: 104, liftF: 18 }, { t: 0.37, footF: 136, liftF: 0, sharp: true },
    { t: 0.38, x: 46, y: 56, hip: 15, chest: 13, twist: -1.1, head: 0, armN: -78, elbowN: 26, handN: -76, armF: 116, elbowF: 6, heelN: 40, sharp: true },
    { t: 0.58, x: 42, y: 54, hip: 14, chest: 12, twist: -1, armF: 114, elbowF: 9, armN: -72, grip: 0, heelN: 38, footF: 136, liftF: 0 },
    { t: 0.69, footF: 108, liftF: 14 }, { t: 0.78, footF: 84, liftF: 0 },
  ],
  faces: [{ from: 0.05, to: 0.31, face: "focus" }, { from: 0.31, to: 0.6, face: "shout" }],
  marks: [{ t: 0.37, mark: "step" }, { t: 0.38, mark: "release" }, { t: 0.78, mark: "step" }],
};

/** The sign is held before the chest and then opened: this one stays with whoever makes it. */
const seal: Clip = {
  length: 0.8,
  keys: [
    { t: 0.12, x: -8, y: 58, hip: 8, chest: 12, twist: 0, head: 10, armN: -8, elbowN: 96, handN: -120, armF: 44, elbowF: 124, grip: 0 },
    { t: 0.3, x: -8, y: 64, hip: 9, chest: 14, head: 12, armN: -4, elbowN: 100, handN: -124, armF: 46, elbowF: 128, breath: -1 },
    { t: 0.42, x: -4, y: 20, hip: -2, chest: -9, twist: 0.3, head: -6, armN: -50, elbowN: 30, handN: -70, armF: 70, elbowF: 22, breath: 1, sharp: true },
    { t: 0.6, x: -4, y: 24, hip: -1, chest: -7, armN: -46, elbowN: 34, armF: 66, elbowF: 28, grip: 0 },
  ],
  faces: [{ from: 0.06, to: 0.36, face: "focus" }, { from: 0.36, to: 0.62, face: "shout" }],
  marks: [{ t: 0.4, mark: "release" }],
};

/** Strength from the ground, up over the head, and forwards with both arms. */
const castHeavy: Clip = {
  length: 1.42,
  keys: [
    { t: 0.18, x: -16, y: 106, hip: 22, chest: 26, twist: 0, head: 14, armN: -36, elbowN: 34, handN: -70, armF: -14, elbowF: 40, heelN: 40, grip: 0 },
    { t: 0.3, x: -16, y: 110, armN: -40, armF: -18 }, { t: 0.36, elbowN: 70, handN: -14 },
    { t: 0.52, x: -12, y: 18, hip: -3, chest: -14, twist: -0.7, head: -10, armN: 186, elbowN: 22, handN: -66, armF: 156, elbowF: 20, heelN: 10, breath: 1 },
    { t: 0.66, x: -20, y: 22, hip: -5, chest: -16, head: -9, armN: 192, elbowN: 26, armF: 164, elbowF: 26, footF: 84, liftF: 0 },
    { t: 0.68, footF: 100, liftF: 26 }, { t: 0.75, footF: 146, liftF: 0, sharp: true },
    { t: 0.76, x: 58, y: 70, hip: 20, chest: 24, twist: -0.3, head: 2, armN: 128, elbowN: 8, handN: -62, armF: 132, elbowF: 6, heelN: 48, breath: 0, sharp: true },
    { t: 1.02, x: 54, y: 68, hip: 19, chest: 22, armN: 124, elbowN: 12, armF: 128, elbowF: 10, heelN: 46, footF: 146, liftF: 0, grip: 0 },
    { t: 1.14, footF: 112, liftF: 16 }, { t: 1.24, footF: 84, liftF: 0 },
  ],
  faces: [{ from: 0.06, to: 0.62, face: "focus" }, { from: 0.62, to: 1.06, face: "shout" }],
  marks: [{ t: 0.75, mark: "step" }, { t: 0.76, mark: "release" }, { t: 1.24, mark: "step" }],
};

/** Weapon to the sky. It stays there. */
const victory: Clip = {
  length: 0.9, hold: true,
  keys: [
    { t: 0.16, x: -10, y: 74, hip: 14, chest: 18, twist: -0.4, head: 10, armN: -46, elbowN: 70, handN: -20, armF: 14, elbowF: 92, heelN: 24 },
    { t: 0.36, x: -4, y: 12, hip: -3, chest: -9, twist: -0.6, head: -7, armN: 190, elbowN: 8, handN: -84, armF: -38, elbowF: 104, heelN: 2, grip: 0 },
    { t: 0.48, y: 20, chest: -6, head: -5, armN: 183, elbowN: 15 },
    { t: 0.9, x: -4, y: 17, hip: -3, chest: -7, twist: -0.6, head: -5, armN: 185, elbowN: 13, handN: -84, armF: -36, elbowF: 102, heelN: 2, grip: 0 },
  ],
  faces: [{ from: 0.22, to: 99, face: "joy" }],
};

/** The knees give way, then the back meets the ground. Whoever falls stays down. */
const defeat: Clip = {
  length: 1.1, hold: true,
  keys: [
    { t: 0.07, x: -30, y: 32, hip: -8, chest: -20, twist: 0.6, head: -26, armN: 0, elbowN: 54, handN: -30, armF: 54, elbowF: 56, grip: 0, sharp: true },
    { t: 0.28, x: -44, y: 116, hip: -6, chest: 12, twist: 0, head: 26, armN: -14, elbowN: 30, handN: -40, armF: 18, elbowF: 22, footN: -98, liftN: 0, heelN: 48, footF: 84, liftF: 0, heelF: 0 },
    { t: 0.38, x: -44, y: 138, hip: -20, chest: 4, head: 8, footF: 84, liftF: 0, footN: -98, liftN: 0, heelN: 56 },
    { t: 0.43, footN: 14, liftN: 40, heelN: 6 },
    { t: 0.5, x: -26, y: 200, hip: -58, chest: -10, head: -46, armN: 20, elbowN: 34, armF: 62, elbowF: 30, footN: 84, liftN: 56, heelN: -10, footF: 150, liftF: 46, heelF: -30 },
    { t: 0.6, x: 4, y: 246, hip: -86, chest: -4, head: -86, armN: 8, elbowN: 40, handN: -104, armF: -34, elbowF: 18, footN: 176, liftN: 0, heelN: -40, footF: 226, liftF: 20, heelF: -58, sharp: true },
    { t: 0.68, y: 239, hip: -82, head: -80, footF: 230, liftF: 26 },
    { t: 0.78, x: 4, y: 246, hip: -86, chest: -4, head: -88, footN: 176, liftN: 0, heelN: -30, footF: 232, liftF: 0, heelF: -62 },
    { t: 1.1, y: 246, breath: -1 },
  ],
  faces: [{ from: 0, to: 99, face: "hurt" }],
  marks: [{ t: 0.6, mark: "land" }],
};

export const SHARED = { idle, walk, run, dash, jump, strike, special, cast, "cast-heavy": castHeavy, seal, dodge, hit, "hit-heavy": hitHeavy, block, brace, charge, victory, defeat } as const satisfies Record<string, Clip>;
export type ClipName = keyof typeof SHARED;
/** What only one kind of foe can do. Each has the name of its action, and begins with a pose that nothing else begins with. */
export type OwnClip = "molten-bite" | "pounce" | "whirl" | "ember-dust" | "flashover" | "flutter" | "raking-coals" | "glaze" | "open-the-kiln" | "dirty-cut" | "smoke-pellet" | "anvil-drop" | "slag-plate" | "stolen-toll" | "unmaking-chord" | "hush" | "wool-and-wax";
/** What it takes to get over the roofs of the main menu (roof.ts). Nobody needs it in a fight. */
export type RoofClip = "stand" | "vault" | "tuck" | "drop" | "perch" | "touchdown" | "twirl";
/** What people do in front of a mirror (mirror.ts). */
export type MirrorClip = "nod" | "admire" | "preen" | "stretch" | "wave" | "hop" | "bow" | "tap" | "glance";
/** What only happens in a great jutsu (ultimates.ts). */
export type SceneClip = "iai" | "aftercut" | "hover" | "hurl" | "snap" | "barrage" | "uppercut" | "tossed";
/** What bodies do in one jutsu or another (skills.ts). */
export type SkillClip = "flurry" | "read-blade" | "toss3" | "slam" | "beckon" | "palms" | "stomp" | "breathe" | "kiss" | "conduct" | "skyward" | "pulldown" | "dance" | "circle";
/** The second and the third way to strike with the same weapon (blows.ts). */
export type BlowClip = "second" | "third";
export type Move = ClipName | OwnClip | RoofClip | MirrorClip | SceneClip | SkillClip | BlowClip | "ready";
