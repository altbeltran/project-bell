import { FAR, NEAR, footOf } from "./shared.ts";
import type { Gait } from "./shared.ts";
import { REST, compile } from "../pose.ts";
import type { Clip, Pose } from "../pose.ts";
import type { Moves } from "../clips.ts";

// How people move who have nothing to fight: upright, with loose arms. It takes the place of the walk and the stance of ninja.

const STAND: Pose = { ...REST, y: 6, hip: 1, chest: 3, twist: -0.1, head: 2, armN: 6, elbowN: 18, armF: 10, elbowF: 22, footN: -26, footF: 30 };
const stand: Clip = {
  length: 4.4, loop: true,
  keys: [
    { t: 0, x: 0, y: 6, breath: -1, chest: 3, hip: 1, twist: -0.1, head: 2, armN: 6, elbowN: 18, handN: 0, armF: 10, elbowF: 22, footN: -26, footF: 30 },
    { t: 1.1, breath: 1, chest: 1.5, armN: 4, elbowN: 20 }, { t: 1.9, head: -3, twist: 0.06 }, { t: 2.2, breath: -1, x: 6, y: 8, hip: 2.4 }, { t: 3.3, breath: 1, armF: 7, elbowF: 26, head: 4 },
  ],
};
const STROLL: Gait = { length: 1.06, speed: 270, ground: 0.6, front: 70, back: 32, roll: [[0.1, 0], [0.5, 16]], air: [[0.7, -100, 22, 46], [0.8, -32, 34, 30], [0.9, 44, 22, -2], [0.96, 74, 7, -11]] };
const S = STROLL.length;
const stroll: Clip = {
  length: S, loop: true, speed: STROLL.speed,
  keys: [
    ...footOf(STROLL, NEAR, 0), ...footOf(STROLL, FAR, 0.5),
    ...[0, 0.5].flatMap((k) => [{ t: S * k, y: 15 }, { t: S * (k + 0.12), y: 19 }, { t: S * (k + 0.36), y: 7 }]),
    { t: 0, x: 0, hip: 2, chest: 3, head: 1, breath: 0 }, { t: S * 0.25, chest: 4.5 }, { t: S * 0.75, chest: 4 },
    // Each arm goes with the leg on the other side
    { t: S * 0.02, twist: -0.34, armN: -24, elbowN: 14, handN: 0, armF: 26, elbowF: 30 }, { t: S * 0.52, twist: 0.3, armN: 20, elbowN: 30, armF: -20, elbowF: 14 },
  ].sort((a, b) => a.t - b.t),
};
export const TOWN_CLIPS = { idle: stand, walk: stroll } as const;
/** Everything that somebody in the streets can do. */
export const townMoves = (): Partial<Moves> => ({ idle: compile("idle", stand, STAND), walk: compile("walk", stroll, STAND) });
