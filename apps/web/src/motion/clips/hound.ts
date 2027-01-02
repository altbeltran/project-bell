import type { Clip, Key } from "../pose.ts";
import { FAR, NEAR, footOf } from "./shared.ts";
import type { ClipName, Gait, OwnClip } from "./shared.ts";

// The slag hound. All zeros is how it stands. An attack is one movement from the first pose to the bite: it shows what is
// coming while it is still far away, and only then crosses the field.

const PAW_N = ["pawN", "riseN", "bendN"] as const, PAW_F = ["pawF", "riseF", "bendF"] as const;
const inOrder = (keys: Key[]): Key[] => keys.sort((a, b) => a.t - b.t);
/** All four on the ground, where they stand. */
const HOME = { footN: 0, liftN: 0, footF: 0, liftF: 0, pawN: 0, riseN: 0, pawF: 0, riseF: 0 } as const, FLAT = { heelN: 0, heelF: 0, bendN: 0, bendF: 0 } as const;
/** In the air, gathered: hind legs forwards under the belly, front legs back. */
const TUCKED = { footN: 40, liftN: 46, heelN: 10, footF: 58, liftF: 62, heelF: 8, pawN: -54, riseN: 62, bendN: 92, pawF: -44, riseF: 78, bendF: 84 } as const;
/** In the air, as long as it can be. */
const STRETCHED = { footN: -96, liftN: 54, heelN: 66, footF: -84, liftF: 70, heelF: 60, pawN: 92, riseN: 74, bendN: -22, pawF: 76, riseF: 96, bendF: -14 } as const;

const idle: Clip = {
  length: 2.8, loop: true,
  keys: [
    { t: 0, y: 0, hip: 0, chest: 0, neck: 0, head: 0, jaw: 0, twist: -0.12 }, { t: 0.5, jaw: 7 }, { t: 0.95, jaw: 2, twist: 0.1 },
    { t: 1.4, y: 6, hip: -0.6, chest: 2.4, neck: 5, head: 2.4, jaw: 7, twist: -0.06 }, { t: 1.9, jaw: 1, twist: 0.14 }, { t: 2.3, jaw: 6 },
  ],
};

// A gallop: both hind legs, then both front legs, and twice in every circle nothing touches the ground
const HIND: Gait = { length: 0.46, speed: 1180, ground: 0.19, front: 64, back: 44, air: [[0.32, -96, 44, 74], [0.5, -40, 78, 66], [0.74, 62, 60, 4], [0.91, 88, 20, -14]] };
const FORE: Gait = { length: 0.46, speed: 1180, ground: 0.19, front: 62, back: 40, air: [[0.32, -88, 48, 96], [0.5, -38, 86, 118], [0.74, 58, 84, 40], [0.91, 88, 26, -14]] };
const G = HIND.length;
const run: Clip = {
  length: G, loop: true, speed: HIND.speed,
  keys: inOrder([
    ...footOf(HIND, FAR, 0), ...footOf(HIND, NEAR, 0.09), ...footOf(FORE, PAW_F, 0.45), ...footOf(FORE, PAW_N, 0.55),
    { t: 0, y: 16, x: -6, hip: -9, chest: 17, neck: 4, head: 2, jaw: 10, twist: 0.2 }, { t: G * 0.14, y: 26, hip: -4, chest: 9 }, { t: G * 0.34, y: -8, x: 8, hip: 0, chest: -13, neck: 24, head: 7, jaw: 18, twist: -0.1 },
    { t: G * 0.55, y: 4, hip: 10, chest: -2, neck: 12, head: 5 }, { t: G * 0.68, y: 0, hip: 9, chest: 8 }, { t: G * 0.84, y: -6, x: -8, hip: -3, chest: 18, neck: 0, head: 1, jaw: 10 },
  ]),
  marks: [{ t: 0.02, mark: "step" }, { t: G * 0.55, mark: "step" }],
};
// Four beats, one paw after the other
const STROLL: Gait = { length: 1.04, speed: 170, ground: 0.64, front: 52, back: 22, air: [[0.76, -66, 16, 44], [0.88, 6, 24, 20], [0.97, 54, 8, -8]] };
const S = STROLL.length;
const walk: Clip = {
  length: S, loop: true, speed: STROLL.speed,
  keys: inOrder([
    ...footOf(STROLL, NEAR, 0), ...footOf(STROLL, PAW_N, 0.25), ...footOf(STROLL, FAR, 0.5), ...footOf(STROLL, PAW_F, 0.75),
    ...[0, 0.5].flatMap((k) => [{ t: S * k, y: 4, neck: 6, head: 3 }, { t: S * (k + 0.25), y: 10, neck: 12, head: 5 }]), { t: 0, hip: 1.4, chest: 1, jaw: 3, twist: 0.16 }, { t: S * 0.5, hip: -1.4, chest: 3, jaw: 7, twist: -0.16 },
  ]),
  marks: [0, 0.25, 0.5, 0.75].map((k) => ({ t: S * k + 0.01, mark: "step" as const })),
};

const dash: Clip = {
  length: 0.36, hold: true,
  keys: [
    { t: 0.07, x: -22, y: 38, hip: -4, chest: 12, neck: -14, head: 4, ...HOME }, { t: 0.1, x: 12, y: 8, hip: -14, chest: -6, neck: 14, ...HOME, heelN: 48, heelF: 42, bendN: 30, bendF: 24, sharp: true },
    { t: 0.19, x: 26, y: -26, hip: -3, chest: -14, neck: 28, head: 6, jaw: 14, twist: -0.2, ...STRETCHED }, { t: 0.34, x: -4, y: 26, hip: 6, chest: 10, neck: 4, head: 2, ...HOME, ...FLAT, sharp: true }, { t: 0.36, x: -8, y: 30 },
  ],
  marks: [{ t: 0.1, mark: "leap" }, { t: 0.34, mark: "land" }],
};
const jump: Clip = {
  length: 0.62,
  keys: [
    { t: 0.1, x: 14, y: 34, hip: 8, chest: 8, neck: -6, ...HOME }, { t: 0.14, x: -6, y: 4, hip: 12, chest: -4, ...HOME, heelN: 20, heelF: 16, bendN: 50, bendF: 44, sharp: true },
    { t: 0.27, x: -8, y: -58, hip: -2, chest: 16, neck: 6, head: 4, ...TUCKED }, { t: 0.42, y: 26, hip: -7, chest: 6, ...HOME, ...FLAT, sharp: true }, { t: 0.48, y: 34, hip: 0, chest: 10 },
  ],
  marks: [{ t: 0.14, mark: "leap" }, { t: 0.42, mark: "land" }],
};

/** Snap: the whole body leans back and the head is drawn in between the shoulders, like a spring, and then one quick bite. */
const strike: Clip = {
  length: 1.02,
  keys: [
    { t: 0.13, x: -52, y: 34, hip: -7, chest: 10, neck: -52, stretch: -0.3, head: 14, jaw: 0, twist: -0.7, ...HOME, ...FLAT }, { t: 0.24, x: -60, y: 38, hip: -8, chest: 12, neck: -60, stretch: -0.36, head: 18, twist: -0.8, ...HOME },
    { t: 0.28, x: 6, y: 16, hip: -10, chest: -6, neck: 0, stretch: 0, ...HOME, heelN: 52, heelF: 46, bendN: 26, bendF: 20, sharp: true },
    { t: 0.36, x: 22, y: -14, hip: -2, chest: -12, neck: 14, stretch: 0.06, head: -4, jaw: 30, twist: -0.3, ...STRETCHED },
    { t: 0.46, x: -6, y: 28, hip: 8, chest: 6, neck: -16, stretch: -0.1, head: -10, jaw: 54, ...HOME, ...FLAT, sharp: true },
    { t: 0.53, x: 40, y: 20, hip: 5, chest: 0, neck: 40, stretch: 0.42, head: 6, jaw: 2, sharp: true },
    // It shakes what it has caught
    { t: 0.6, head: -12, neck: 32 }, { t: 0.67, x: 40, y: 22, head: 14, neck: 40, stretch: 0.34 }, { t: 0.74, head: 0, jaw: 2 },
  ],
  marks: [{ t: 0.28, mark: "leap" }, { t: 0.46, mark: "land" }, { t: 0.48, mark: "swing" }, { t: 0.53, mark: "impact" }],
};
/** Molten Bite: up on its hind legs, jaws wide open to the sky, until the fire has risen in its throat. */
const molten: Clip = {
  length: 1.3,
  keys: [
    { t: 0.1, x: -8, y: 34, hip: 4, chest: 8, neck: 10, head: 8, ...HOME },
    { t: 0.27, x: -10, y: 22, hip: -40, chest: -8, neck: -30, stretch: 0.12, head: -56, jaw: 46, twist: -0.4, pawN: 14, riseN: 122, bendN: 74, pawF: 30, riseF: 140, bendF: 60, footN: 0, liftN: 0, footF: 0, liftF: 0 },
    { t: 0.42, x: -16, y: 28, hip: -44, chest: -9, neck: -34, stretch: 0.16, head: -62, jaw: 54, pawN: 8, riseN: 128, bendN: 82, pawF: 24, riseF: 146, bendF: 68, footN: 0, liftN: 0, footF: 0, liftF: 0 },
    { t: 0.48, x: 20, y: 0, hip: -26, chest: -10, neck: 6, head: -30, jaw: 50, pawN: 60, riseN: 110, bendN: 10, pawF: 60, riseF: 126, bendF: 6, footN: 0, liftN: 0, heelN: 56, footF: 0, liftF: 0, heelF: 50, sharp: true },
    { t: 0.56, x: 30, y: -30, hip: -10, chest: -12, neck: 20, head: -14, jaw: 56, ...STRETCHED },
    { t: 0.66, x: 4, y: 22, hip: 2, chest: 0, neck: 2, stretch: 0.1, head: -18, jaw: 60, ...HOME, ...FLAT, sharp: true },
    { t: 0.73, x: 42, y: 24, hip: 9, chest: 9, neck: 52, stretch: 0.34, head: 26, jaw: 6, sharp: true }, { t: 0.86, x: 40, y: 27, hip: 9, chest: 10, neck: 50, stretch: 0.28, head: 22, jaw: 10 }, { t: 0.96, jaw: 5, head: 26 },
  ],
  marks: [{ t: 0.48, mark: "leap" }, { t: 0.66, mark: "land" }, { t: 0.68, mark: "swing" }, { t: 0.73, mark: "impact" }],
};
/** Pounce: chest on the ground and rump in the air, like a dog that wants to play, and then from above with both paws. */
const pounce: Clip = {
  length: 1.42,
  keys: [
    { t: 0.04, ...HOME }, { t: 0.09, riseN: 22, riseF: 16 },
    { t: 0.16, x: -34, y: -20, hip: 22, chest: 4, neck: 34, stretch: 0, head: -8, jaw: 8, twist: 0.9, ...HOME, pawN: 52, pawF: 40, heelN: 18, heelF: 14, sharp: true },
    { t: 0.23, x: -42 }, { t: 0.29, x: -30 }, { t: 0.35, x: -42 },
    { t: 0.42, x: -38, y: -16, hip: 23, chest: 5, neck: 38, head: -8, twist: 1, footN: 0, liftN: 0, footF: 0, liftF: 0, pawN: 52, riseN: 0, pawF: 40, riseF: 0, heelN: 14, heelF: 12 },
    { t: 0.5, x: 0, y: 10, hip: -22, chest: -6, neck: 4, head: -14, footN: 0, liftN: 0, heelN: 58, footF: 0, liftF: 0, heelF: 52, pawN: 52, riseN: 44, bendN: 30, pawF: 44, riseF: 60, bendF: 24, sharp: true },
    { t: 0.66, x: 16, y: -166, hip: -16, chest: -4, neck: 20, head: 2, jaw: 26, twist: -0.4, footN: -74, liftN: 176, heelN: 58, footF: -60, liftF: 196, heelF: 52, pawN: 86, riseN: 262, bendN: 0, pawF: 70, riseF: 286, bendF: 4 },
    { t: 0.82, x: 34, y: -92, hip: 4, chest: 4, neck: 26, head: 16, jaw: 34, footN: 6, liftN: 124, heelN: 36, footF: 20, liftF: 140, heelF: 32, pawN: 104, riseN: 172, bendN: -44, pawF: 88, riseF: 190, bendF: -40, sharp: true },
    { t: 0.9, x: 30, y: -40, hip: -4, chest: 14, footN: 30, liftN: 60, footF: 40, liftF: 70, pawN: 84, riseN: 96, pawF: 70, riseF: 110 },
    { t: 0.98, x: 10, y: 36, hip: 0, chest: 14, neck: 10, head: 6, ...HOME, ...FLAT, sharp: true }, { t: 1.06, y: 44, chest: 16 },
  ],
  marks: [{ t: 0.5, mark: "leap" }, { t: 0.72, mark: "swing" }, { t: 0.81, mark: "land" }, { t: 0.82, mark: "impact" }],
};

const hit: Clip = {
  length: 0.56,
  keys: [{ t: 0.06, x: -34, y: 14, hip: -7, chest: -10, neck: -34, head: -34, jaw: 34, twist: 0.5, sharp: true }, { t: 0.16, x: -46, y: 30, hip: 2, chest: 10, neck: -10, head: 14, jaw: 12 }, { t: 0.32, x: -20, y: 22, hip: 2, chest: 8, neck: 8, head: 10, jaw: 3 }],
  faces: [{ from: 0, to: 0.3, face: "hurt" }],
};
const heavy: Clip = {
  length: 0.98,
  keys: [
    { t: 0.06, x: -50, y: -8, hip: -16, chest: -14, neck: -44, head: -48, jaw: 44, ...HOME, heelN: 30, heelF: 26, bendN: 30, bendF: 20, sharp: true },
    { t: 0.18, x: -124, y: -34, hip: -26, chest: -6, neck: -30, head: -36, footN: -90, liftN: 40, footF: -76, liftF: 54, pawN: -60, riseN: 116, bendN: 60, pawF: -50, riseF: 130, bendF: 50 },
    { t: 0.32, x: -150, y: 40, hip: 2, chest: 14, neck: 12, head: 20, jaw: 14, footN: -150, liftN: 0, heelN: 0, footF: -150, liftF: 0, heelF: 0, pawN: -150, riseN: 0, bendN: 0, pawF: -150, riseF: 0, bendF: 0, sharp: true },
    { t: 0.42, y: 56, head: -8, neck: 20 }, { t: 0.52, x: -152, y: 46, head: 16, footN: -150, liftN: 0, footF: -150, liftF: 0, pawN: -150, riseN: 0, pawF: -150, riseF: 0 },
    // Back in one bound
    { t: 0.58, x: -130, y: 18, hip: -8, heelN: 40, heelF: 36, bendN: 24, bendF: 20 }, { t: 0.68, x: -60, y: -6, hip: 0, chest: -6, footN: -110, liftN: 40, heelN: 40, footF: -96, liftF: 50, heelF: 36, pawN: -30, riseN: 56, bendN: 20, pawF: -40, riseF: 70, bendF: 20 },
    { t: 0.8, x: -6, y: 22, hip: 3, chest: 8, neck: 4, head: 2, ...HOME, ...FLAT, sharp: true },
  ],
  faces: [{ from: 0, to: 0.5, face: "hurt" }], marks: [{ t: 0.32, mark: "land" }, { t: 0.8, mark: "step" }],
};
/** The plates on its back towards the foe. */
const GUARD = { x: -14, y: 40, hip: 3, chest: 20, neck: 34, stretch: -0.2, head: 34, jaw: 0, twist: 0.3 } as const;
const block: Clip = { length: 1.8, loop: true, keys: [{ t: 0, ...GUARD }, { t: 0.9, y: 44, chest: 23, head: 36 }] };
const brace: Clip = { length: 0.36, keys: [{ t: 0.05, x: -40, y: 52, chest: 26, neck: 24, head: 42, sharp: true }, { t: 0.14, x: -44, y: 56 }], faces: [{ from: 0, to: 0.2, face: "hurt" }] };
const charge: Clip = { length: 0.4, loop: true, keys: [{ t: 0, x: -10, y: 36, hip: 2, chest: 12, neck: 18, head: 12, jaw: 18, twist: 0.6 }, { t: 0.1, x: -7, jaw: 21 }, { t: 0.2, x: -11, y: 34, chest: 14, head: 10 }, { t: 0.3, x: -8, jaw: 16 }] };

const dodge: Clip = {
  length: 0.94,
  keys: [
    { t: 0.08, y: 36, hip: 6, chest: 10, ...HOME }, { t: 0.13, x: -20, y: 10, hip: 12, ...HOME, bendN: 52, bendF: 46, heelN: 14, heelF: 10, sharp: true },
    { t: 0.26, x: -110, y: -48, hip: 0, chest: 18, neck: -10, head: 6, ...TUCKED, footN: -90, footF: -70, pawN: -150, pawF: -140 },
    { t: 0.4, x: -196, y: 46, hip: 4, chest: 12, neck: 20, head: 10, footN: -200, liftN: 0, heelN: 0, footF: -200, liftF: 0, heelF: 0, pawN: -170, riseN: 0, bendN: 0, pawF: -160, riseF: 0, bendF: 0, sharp: true },
    { t: 0.56, x: -196, y: 50, hip: 5, footN: -200, liftN: 0, footF: -200, liftF: 0, pawN: -170, riseN: 0, pawF: -160, riseF: 0, heelN: 10, heelF: 8 },
    { t: 0.62, x: -150, y: 20, hip: -8, footN: -200, liftN: 0, heelN: 50, footF: -200, liftF: 0, heelF: 46, pawN: -120, riseN: 40, bendN: 40, pawF: -100, riseF: 50, bendF: 36 },
    { t: 0.7, x: -70, y: -4, hip: 0, chest: -6, footN: -130, liftN: 40, heelN: 40, footF: -110, liftF: 50, heelF: 36, pawN: -20, riseN: 50, bendN: 10, pawF: -20, riseF: 60, bendF: 10 }, { t: 0.82, x: -4, y: 22, hip: 3, chest: 8, ...HOME, ...FLAT, sharp: true },
  ],
  marks: [{ t: 0.13, mark: "leap" }, { t: 0.4, mark: "land" }, { t: 0.82, mark: "step" }],
};

/** Head down for a breath, and then out with it. */
const breath = (slow: number): Clip => ({
  length: 0.94 * slow,
  keys: [{ t: 0.24 * slow, x: -26, y: 34, hip: 4, chest: 12, neck: -30, stretch: -0.2, head: -26, jaw: 10 }, { t: 0.34 * slow, x: -30, neck: -34 }, { t: 0.42 * slow, x: 30, y: 16, hip: 2, chest: -4, neck: 34, stretch: 0.24, head: -4, jaw: 46, sharp: true }, { t: 0.62 * slow, x: 26, neck: 30, stretch: 0.2, head: -4, jaw: 42 }],
  marks: [{ t: 0.42 * slow, mark: "release" }],
});
/** It sits down and sings. */
const victory: Clip = {
  length: 0.95, hold: true,
  keys: [
    { t: 0.24, x: 0, y: 20, hip: -4, chest: 8, neck: 20, head: 16, jaw: 0, ...HOME }, { t: 0.56, x: 20, y: 64, hip: -24, chest: -10, neck: -34, stretch: 0.2, head: -52, jaw: 30, twist: -0.5, ...HOME, pawN: -34, pawF: -40, heelN: -14, heelF: -12 },
    { t: 0.95, x: 20, y: 62, hip: -23, chest: -9, neck: -32, stretch: 0.18, head: -50, jaw: 26, twist: -0.3 },
  ],
};
/** The front legs give way first. */
const defeat: Clip = {
  length: 0.95, hold: true,
  keys: [
    { t: 0.07, x: -30, y: 0, hip: -12, chest: -12, neck: -36, head: -40, jaw: 40, ...HOME, sharp: true }, { t: 0.3, x: -20, y: 40, hip: 12, chest: 16, neck: 30, head: 20, jaw: 12, footN: 0, liftN: 0, footF: 0, liftF: 0, pawN: 74, riseN: 0, pawF: 84, riseF: 0 },
    { t: 0.5, x: -10, y: 70, hip: 2, chest: 6, neck: 64, stretch: 0.1, head: 12, jaw: 6, footN: -46, footF: -30, pawN: 118, pawF: 120, twist: -0.9, sharp: true }, { t: 0.6, y: 64, head: 4 }, { t: 0.72, y: 72, hip: 1, head: 14, jaw: 10 }, { t: 0.95, y: 72 },
  ],
  faces: [{ from: 0, to: 99, face: "hurt" }], marks: [{ t: 0.5, mark: "land" }],
};

export const HOUND_MOVES: Record<ClipName, Clip> & Partial<Record<OwnClip, Clip>> = {
  idle, walk, run, dash, jump, strike, special: pounce, cast: breath(1), "cast-heavy": breath(1.5), seal: breath(0.85), dodge, hit, "hit-heavy": heavy, block, brace, charge, victory, defeat, "molten-bite": molten, pounce,
};
export const HOUND_GUARD = GUARD;
