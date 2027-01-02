import type { Clip } from "../pose.ts";
import type { ClipName, OwnClip } from "./shared.ts";

// The straw sentinel: a dummy on a post. It hops, it tips its beam, and it turns on its post.

const idle: Clip = { length: 3, loop: true, keys: [{ t: 0, chest: -1, armN: 0, head: 0 }, { t: 0.8, armN: 2.4 }, { t: 1.5, chest: 1.4, head: 2 }, { t: 2.3, armN: -2 }] };
/** One hop on the spot. */
const hop = (length: number, high: number, lean: number): Clip => ({ length, loop: true, keys: [{ t: 0, y: 0, chest: 0 }, { t: length * 0.25, y: 0, chest: -lean, armN: 8 }, { t: length * 0.55, y: -high, chest: lean * 0.6, armN: -10 }, { t: length * 0.85, y: 0, chest: lean, armN: 4, sharp: true }], marks: [{ t: length * 0.85, mark: "step" }] });
const dash: Clip = { length: 0.36, hold: true, keys: [{ t: 0.08, x: -14, chest: -10, armN: 8 }, { t: 0.12, chest: 10, y: 0, sharp: true }, { t: 0.22, x: 0, y: -84, chest: 14, armN: -12 }, { t: 0.34, x: 0, y: 0, chest: -8, armN: 10, sharp: true }], marks: [{ t: 0.1, mark: "leap" }, { t: 0.34, mark: "land" }] };
const jump: Clip = { length: 0.6, keys: [{ t: 0.1, chest: 9 }, { t: 0.14, y: 0, chest: -6, sharp: true }, { t: 0.28, y: -84, chest: -10, armN: 10 }, { t: 0.44, y: 0, chest: 9, armN: -8, sharp: true }], marks: [{ t: 0.14, mark: "leap" }, { t: 0.44, mark: "land" }] };

/** Swinging Arm: the front end of the beam goes down and back, and comes over the top. */
const strike: Clip = {
  length: 1.08,
  keys: [
    { t: 0.16, x: -10, chest: -13, armN: 62, head: -8 }, { t: 0.3, chest: -15, armN: 70, head: -10, y: 0 }, { t: 0.36, chest: 6, y: 0, sharp: true }, { t: 0.45, y: -80, chest: 8, armN: 40 }, { t: 0.54, y: 0, chest: -8, armN: 48, head: 0, sharp: true },
    { t: 0.62, x: 26, chest: 24, armN: -22, head: 12, sharp: true }, { t: 0.72, x: 24, chest: 20, armN: -30 }, { t: 0.86, x: 4, chest: -5, armN: 8 },
  ],
  marks: [{ t: 0.36, mark: "leap" }, { t: 0.54, mark: "land" }, { t: 0.57, mark: "swing" }, { t: 0.62, mark: "impact" }],
};
/** Whirl: wound up on its post until it is seen from the side, and then around and around. */
const whirl: Clip = {
  length: 1.56,
  keys: [
    { t: 0.22, x: -8, chest: -6, twist: -0.22, armN: -4, head: 0 }, { t: 0.42, x: -10, y: 0, chest: -8, twist: -0.26 }, { t: 0.5, chest: 6, y: 0, twist: 0.2, sharp: true }, { t: 0.64, y: -96, chest: 8, twist: 1 }, { t: 0.78, y: 0, chest: 4, twist: 1.75, sharp: true },
    { t: 0.86, x: 20, chest: 15, twist: 2, sharp: true }, { t: 1.0, x: 20, chest: 10, twist: 2.6 }, { t: 1.2, x: 0, chest: -4, twist: 2.94 }, { t: 1.36, chest: 2, twist: 3.02 }, { t: 1.52, twist: 3 },
  ],
  marks: [{ t: 0.5, mark: "leap" }, { t: 0.7, mark: "swing" }, { t: 0.78, mark: "land" }, { t: 0.86, mark: "impact" }],
};
const hit: Clip = { length: 0.6, keys: [{ t: 0.06, chest: -19, armN: 14, head: -16, sharp: true }, { t: 0.2, chest: 12, armN: -10, head: 10 }, { t: 0.34, chest: -7, armN: 6, head: -5 }, { t: 0.48, chest: 3 }] };
const heavy: Clip = { length: 0.94, keys: [{ t: 0.07, chest: -34, armN: 26, head: -30, twist: 0, sharp: true }, { t: 0.24, chest: 20, armN: -18, head: 18, twist: 0.5 }, { t: 0.42, chest: -13, armN: 10, twist: 1 }, { t: 0.6, chest: 8, twist: 1 }, { t: 0.76, chest: -3 }, { t: 0.94, twist: 1 }] };
const block: Clip = { length: 1.8, loop: true, keys: [{ t: 0, chest: -5, armN: -42, head: 4 }, { t: 0.9, chest: -4, armN: -39 }] };
const cast = (slow: number): Clip => ({ length: slow, keys: [{ t: 0.26 * slow, chest: -14, armN: -50 }, { t: 0.36 * slow, chest: -15 }, { t: 0.44 * slow, chest: 14, armN: 10, sharp: true }, { t: 0.66 * slow, chest: 10 }], marks: [{ t: 0.44 * slow, mark: "release" }] });

export const SENTINEL_GUARD = { chest: -5, armN: -42, head: 4 } as const;
export const SENTINEL_MOVES: Record<ClipName, Clip> & Partial<Record<OwnClip, Clip>> = {
  idle, walk: hop(0.8, 30, 5), run: hop(0.5, 60, 9), dash, jump, strike, special: whirl, cast: cast(0.9), "cast-heavy": cast(1.4), seal: cast(0.8),
  dodge: { length: 0.8, keys: [{ t: 0.1, chest: 12, y: 0 }, { t: 0.26, x: -80, y: -70, chest: -10 }, { t: 0.42, x: -150, y: 0, chest: 10, sharp: true }, { t: 0.52, x: -150, y: 0, chest: -6 }, { t: 0.62, x: -70, y: -50 }, { t: 0.74, x: 0, y: 0, chest: 5, sharp: true }], marks: [{ t: 0.12, mark: "leap" }, { t: 0.42, mark: "land" }] },
  hit, "hit-heavy": heavy, block, brace: { length: 0.36, keys: [{ t: 0.05, chest: -13, armN: -30, sharp: true }, { t: 0.18, chest: 1 }] }, charge: { length: 0.3, loop: true, keys: [{ t: 0, chest: -8, twist: -0.1, armN: -8 }, { t: 0.15, chest: -9.5, twist: -0.12 }] },
  victory: { length: 0.9, hold: true, keys: [{ t: 0.2, y: 0, chest: -5, armN: 10 }, { t: 0.4, y: -50, twist: 0.5 }, { t: 0.6, y: 0, twist: 1, chest: 4, sharp: true }, { t: 0.9, chest: 0, twist: 1, armN: -10 }] },
  // The post breaks, and the straw falls over it
  defeat: { length: 0.9, hold: true, keys: [{ t: 0.08, chest: -24, armN: 20, head: -20, sharp: true }, { t: 0.24, chest: 12, armN: -30 }, { t: 0.5, x: 0, y: 0, chest: -84, armN: 40, head: -96, sharp: true }, { t: 0.6, chest: -78, head: -88 }, { t: 0.7, chest: -84, head: -96 }, { t: 0.9, chest: -84 }], marks: [{ t: 0.5, mark: "land" }] }, whirl,
};
