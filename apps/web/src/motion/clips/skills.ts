import type { Clip, Key } from "../pose.ts";
import type { SkillClip } from "./shared.ts";

// What bodies do in a jutsu. Each is a picture that is told apart from all others even as a shadow: a hand on the ground, a
// finger in the sky, a breath with the whole chest. The stage decides when they go on (stage/skills.ts). Blows before the
// last one have the mark `graze`, and whatever leaves the hand has `release`, as often as something leaves it.

const inOrder = (clip: Clip): Clip => ({ ...clip, keys: [...clip.keys].sort((a, b) => a.t - b.t) });
/** One step forwards with the front foot, which lands at `at`, and home again. */
const step = (at: number, to: number, home: number, heel = 42): Key[] => [
  { t: Math.max(0.01, at - 0.12), footF: 84, liftF: 0, heelF: 0 }, { t: at - 0.06, footF: 84 + (to - 84) * 0.5, liftF: 20, heelF: -8 }, { t: at, footF: to, liftF: 0, heelF: 0, heelN: heel, sharp: true },
  { t: home - 0.18, footF: to, liftF: 0, heelN: heel }, { t: home - 0.08, footF: 84 + (to - 84) * 0.45, liftF: 16 }, { t: home, footF: 84, liftF: 0 },
];

/** Three cuts without a pause: up, down, and the last one out of the knees. */
const flurry: Clip = inOrder({
  length: 1.18,
  keys: [
    ...step(0.17, 138, 1.08),
    { t: 0.09, x: -18, y: 64, hip: 2, chest: 0, twist: -1, head: 4, armN: -74, elbowN: 36, handN: -96, armF: 58, elbowF: 44 },
    { t: 0.19, x: 46, y: 56, hip: 14, chest: 14, twist: 0.9, head: 0, armN: 112, elbowN: 10, handN: -46, armF: -40, elbowF: 52, sharp: true },
    { t: 0.27, x: 50, y: 46, hip: 8, chest: -2, twist: -0.2, armN: 176, elbowN: 56, handN: 8, armF: 30, elbowF: 70 },
    { t: 0.37, x: 58, y: 72, hip: 19, chest: 26, twist: 1.1, head: 4, armN: 92, elbowN: 8, handN: -44, armF: -62, elbowF: 44, sharp: true },
    { t: 0.48, x: 40, y: 96, hip: 24, chest: 26, twist: -1.1, head: -4, armN: -62, elbowN: 40, handN: -100, armF: 70, elbowF: 46 },
    { t: 0.52, x: 42, y: 98, armN: -68, elbowN: 42, handN: -102 },
    { t: 0.61, x: 70, y: 34, hip: 8, chest: 2, twist: 1.3, head: -6, armN: 138, elbowN: 10, handN: -32, armF: -60, elbowF: 50, sharp: true },
    { t: 0.68, x: 72, y: 30, hip: 5, chest: -6, armN: 164, elbowN: 18, handN: -18 }, { t: 0.86, x: 68, y: 34, hip: 6, chest: -4, twist: 1.2, head: -4, armN: 160, elbowN: 24, handN: -14, armF: -56, elbowF: 58 },
    { t: 1, y: 42, armN: 40, elbowN: 92, handN: 8 },
  ],
  faces: [{ from: 0, to: 0.16, face: "focus" }, { from: 0.16, to: 0.9, face: "shout" }],
  marks: [{ t: 0.13, mark: "swing" }, { t: 0.17, mark: "step" }, { t: 0.19, mark: "graze" }, { t: 0.37, mark: "graze" }, { t: 0.55, mark: "swing" }, { t: 0.61, mark: "impact" }, { t: 1.08, mark: "step" }],
  trail: [0.11, 0.72],
});

/** The blade before the eyes, and an open hand that goes along it from the guard to the point. */
const readBlade: Clip = {
  length: 1.15,
  keys: [
    { t: 0.16, x: -14, y: 30, hip: 2, chest: 2, twist: 0.5, head: 8, armN: 46, elbowN: 104, handN: -50, armF: 58, elbowF: 96, heelN: 6, grip: 0 },
    { t: 0.3, x: -14, y: 28, chest: 1, head: 9, armN: 50, elbowN: 102, handN: -52, armF: 62, elbowF: 98, breath: -1 },
    { t: 0.62, x: -10, y: 24, chest: -2, head: 2, armN: 54, elbowN: 98, handN: -52, armF: 96, elbowF: 26, breath: 1 },
    { t: 0.72, x: 4, y: 66, hip: 12, chest: 14, twist: -0.7, head: -2, armN: -58, elbowN: 34, handN: -82, armF: 98, elbowF: 14, heelN: 22, sharp: true },
    { t: 0.95, x: 2, y: 64, hip: 12, chest: 13, twist: -0.7, armN: -54, elbowN: 38, handN: -80, armF: 94, elbowF: 22, heelN: 20, breath: 0, grip: 0 },
  ],
  faces: [{ from: 0.04, to: 0.95, face: "focus" }],
  marks: [{ t: 0.3, mark: "swing" }, { t: 0.62, mark: "release" }],
};

/** Three throws out of the whole body: one hand, the other one, and both together. */
const toss3: Clip = inOrder({
  length: 1.05,
  keys: [
    ...step(0.22, 124, 0.95, 30),
    { t: 0.13, x: -22, y: 50, hip: 2, chest: 2, twist: 0.9, head: 4, armF: 36, elbowF: 134, armN: -36, elbowN: 70, handN: -60, grip: 0 },
    { t: 0.24, x: 30, y: 54, hip: 12, chest: 10, twist: -1, head: 0, armF: 112, elbowF: 4, armN: 30, elbowN: 128, handN: -20, sharp: true },
    { t: 0.3, twist: -1.1, armF: 104, armN: 26, elbowN: 134 },
    { t: 0.4, x: 42, y: 56, hip: 15, chest: 14, twist: 1.1, armN: 110, elbowN: 6, handN: -34, armF: -20, elbowF: 96, sharp: true },
    { t: 0.52, x: 6, y: 80, hip: 18, chest: 22, twist: 0.2, head: -4, armN: 30, elbowN: 132, handN: -30, armF: 34, elbowF: 132 },
    { t: 0.62, x: 56, y: 58, hip: 17, chest: 16, twist: 0, head: -2, armN: 98, elbowN: 8, handN: -34, armF: 106, elbowF: 4, sharp: true },
    { t: 0.8, x: 52, y: 56, hip: 16, chest: 14, armN: 96, elbowN: 14, handN: -36, armF: 104, elbowF: 10, grip: 0 },
  ],
  faces: [{ from: 0, to: 0.2, face: "focus" }, { from: 0.2, to: 0.82, face: "shout" }],
  marks: [{ t: 0.22, mark: "step" }, { t: 0.23, mark: "release" }, { t: 0.39, mark: "release" }, { t: 0.61, mark: "release" }, { t: 0.95, mark: "step" }],
});

/** Up on the toes, and then down with one palm on the ground. */
const slam: Clip = {
  length: 1.15,
  keys: [
    { t: 0.16, x: -6, y: 14, hip: -2, chest: -10, twist: -0.3, head: -6, armF: 172, elbowF: 16, armN: -44, elbowN: 50, handN: -60, heelN: 42, grip: 0, breath: 1 },
    { t: 0.22, y: 10, chest: -12, armF: 178, handF: 20 },
    { t: 0.32, x: 20, y: 132, hip: 40, chest: 44, twist: -0.9, head: -18, armF: 20, elbowF: 6, handF: 64, armN: -92, elbowN: 24, handN: -70, heelN: 58, breath: -1, sharp: true },
    { t: 0.36, y: 136, chest: 46, armF: 18 },
    { t: 0.78, x: 20, y: 130, hip: 39, chest: 43, twist: -0.9, head: -20, armF: 20, elbowF: 8, handF: 64, armN: -94, elbowN: 26, handN: -70, heelN: 56, grip: 0 },
    { t: 0.98, x: 2, y: 62, hip: 14, chest: 16, armF: 40, elbowF: 70, handF: 20, heelN: 24 },
  ],
  faces: [{ from: 0, to: 0.24, face: "focus" }, { from: 0.24, to: 0.8, face: "shout" }],
  marks: [{ t: 0.32, mark: "release" }],
};

/** An open hand towards the foe, and then everything that is tied to it is pulled back. */
const beckon: Clip = inOrder({
  length: 1.1,
  keys: [
    { t: 0.16, x: 22, y: 48, hip: 12, chest: 10, twist: -1, head: 0, armF: 108, elbowF: 6, armN: -40, elbowN: 70, handN: -50, heelN: 34, grip: 0 },
    { t: 0.3, x: 26, y: 50, armF: 110, elbowF: 4 }, { t: 0.36, x: 28, armF: 112, elbowF: 8 },
    { t: 0.48, x: -40, y: 84, hip: 2, chest: -2, twist: 1, head: 8, armF: 10, elbowF: 122, armN: -20, elbowN: 96, handN: -30, heelN: 0, heelF: -16, sharp: true },
    { t: 0.78, x: -38, y: 80, hip: 3, chest: 0, twist: 1, head: 6, armF: 12, elbowF: 126, armN: -22, elbowN: 98, handN: -30, heelN: 0, heelF: -12, grip: 0 }, { t: 0.94, heelF: 0 },
  ],
  faces: [{ from: 0, to: 0.38, face: "focus" }, { from: 0.38, to: 0.74, face: "shout" }],
  marks: [{ t: 0.16, mark: "swing" }, { t: 0.46, mark: "release" }],
});

/** Everything is gathered between two hands at the hip, and then both palms go forwards at once. */
const palms: Clip = inOrder({
  length: 1.2,
  keys: [
    ...step(0.5, 160, 1.1, 46),
    { t: 0.14, x: -32, y: 84, hip: 6, chest: 2, twist: 0.9, head: 6, armN: -34, elbowN: 96, handN: 0, armF: -8, elbowF: 116, heelN: 4, grip: 0 },
    { t: 0.4, x: -42, y: 94, hip: 5, chest: 0, twist: 1.1, head: 8, armN: -42, elbowN: 104, armF: -14, elbowF: 122, heelN: 0, breath: 1 },
    { t: 0.52, x: 78, y: 62, hip: 20, chest: 20, twist: -0.1, head: -2, armN: 100, elbowN: 6, handN: 0, armF: 108, elbowF: 4, breath: -0.6, sharp: true },
    { t: 0.84, x: 76, y: 62, hip: 19, chest: 19, twist: -0.1, armN: 98, elbowN: 10, handN: 0, armF: 106, elbowF: 8, grip: 0 },
    { t: 1.02, x: 20, y: 46, armN: 0, elbowN: 96, armF: 40, elbowF: 80 },
  ],
  faces: [{ from: 0, to: 0.44, face: "focus" }, { from: 0.44, to: 0.86, face: "shout" }],
  marks: [{ t: 0.16, mark: "swing" }, { t: 0.5, mark: "step" }, { t: 0.52, mark: "impact" }, { t: 1.1, mark: "step" }],
});

/** One knee up to the chest, and then the whole weight into the ground with both arms open. */
const stomp: Clip = {
  length: 1,
  keys: [
    { t: 0.06, footF: 84, liftF: 0, heelF: 0 },
    { t: 0.2, x: -40, y: 8, hip: -6, chest: 8, twist: 0.4, head: 8, armN: 52, elbowN: 118, handN: 0, armF: 62, elbowF: 112, footF: 72, liftF: 158, heelF: 14, heelN: 4, grip: 0, breath: 1 },
    { t: 0.26, y: 4, liftF: 166, footF: 72 },
    { t: 0.34, x: 2, y: 102, hip: 10, chest: 8, twist: 0, head: 2, armN: -44, elbowN: 26, handN: -40, armF: 74, elbowF: 20, footF: 104, liftF: 0, heelF: 0, heelN: 14, breath: -1, sharp: true },
    { t: 0.4, y: 108, chest: 10 },
    { t: 0.72, x: 2, y: 98, hip: 9, chest: 7, armN: -42, elbowN: 30, handN: -40, armF: 72, elbowF: 26, footF: 104, liftF: 0, heelN: 14, grip: 0 },
    { t: 0.82, footF: 94, liftF: 10 }, { t: 0.9, footF: 84, liftF: 0 },
  ],
  faces: [{ from: 0, to: 0.28, face: "focus" }, { from: 0.28, to: 0.7, face: "shout" }],
  marks: [{ t: 0.34, mark: "release" }, { t: 0.9, mark: "step" }],
};

/** As much air as there is room for, and then all of it between two hands. */
const breathe: Clip = inOrder({
  length: 1.5,
  keys: [
    ...step(0.5, 140, 1.4, 34),
    { t: 0.14, x: -20, y: 44, hip: 0, chest: -4, twist: 0, head: -4, armN: 20, elbowN: 110, handN: -60, armF: 58, elbowF: 116, heelN: 4, grip: 0 },
    { t: 0.42, x: -46, y: 50, hip: -7, chest: -20, twist: 0.2, head: -18, armN: -10, elbowN: 118, handN: -70, armF: 34, elbowF: 126, heelN: 0, breath: 1.6 },
    { t: 0.53, x: 42, y: 62, hip: 17, chest: 22, twist: -0.3, head: -4, armN: 62, elbowN: 108, handN: -40, armF: 84, elbowF: 88, heelN: 40, breath: 1, sharp: true },
    { t: 0.66, x: 46, chest: 24 }, { t: 0.78, x: 44, y: 64, chest: 22 }, { t: 0.9, x: 47, chest: 25 },
    { t: 1.1, x: 44, y: 64, hip: 17, chest: 24, twist: -0.3, head: -2, armN: 60, elbowN: 110, handN: -42, armF: 82, elbowF: 90, breath: -1.2, grip: 0 },
  ],
  faces: [{ from: 0, to: 0.46, face: "focus" }, { from: 0.46, to: 1.12, face: "shout" }],
  marks: [{ t: 0.14, mark: "swing" }, { t: 0.5, mark: "step" }, { t: 0.52, mark: "release" }, { t: 1.4, mark: "step" }],
});

/** Two fingers at the lips, and then an open palm with something on it. */
const kiss: Clip = inOrder({
  length: 0.98,
  keys: [
    ...step(0.38, 116, 0.88, 26),
    { t: 0.14, x: -24, y: 34, hip: -2, chest: -4, twist: 0.3, head: 2, armF: 62, elbowF: 124, armN: -52, elbowN: 46, handN: -76, heelN: 4, grip: 0 },
    { t: 0.28, x: -28, y: 34, chest: -6, head: 0, armF: 66, elbowF: 130, breath: 1 },
    { t: 0.4, x: 20, y: 40, hip: 8, chest: 8, twist: -0.8, head: -6, armF: 100, elbowF: 18, armN: -58, elbowN: 40, handN: -74, breath: -0.8 },
    { t: 0.68, x: 22, y: 40, hip: 8, chest: 9, twist: -0.8, head: -6, armF: 98, elbowF: 22, armN: -56, elbowN: 42, grip: 0 },
  ],
  faces: [{ from: 0, to: 0.3, face: "focus" }],
  marks: [{ t: 0.38, mark: "release" }, { t: 0.88, mark: "step" }],
});

/** Both arms from far behind and below, up over the head, and on towards the foe: whatever lies there has to follow. */
const conduct: Clip = inOrder({
  length: 1.2,
  keys: [
    ...step(0.62, 142, 1.1, 42),
    { t: 0.18, x: -24, y: 92, hip: 20, chest: 24, twist: -0.4, head: 6, armN: -48, elbowN: 16, handN: -66, armF: -40, elbowF: 14, heelN: 30, grip: 0 },
    { t: 0.24, y: 94, armN: -52, armF: -44 }, { t: 0.33, armN: 20, elbowN: 24, handN: -60, armF: 44, elbowF: 16 },
    { t: 0.44, x: -18, y: 18, hip: -4, chest: -14, twist: 0, head: -10, armN: 158, elbowN: 20, handN: -70, armF: 160, elbowF: 14, heelN: 10, breath: 1 },
    { t: 0.52, x: -20, y: 16, chest: -15, armN: 166, armF: 168 },
    { t: 0.65, x: 46, y: 66, hip: 17, chest: 20, twist: -0.5, head: 0, armN: 104, elbowN: 14, handN: -62, armF: 110, elbowF: 6, breath: -0.6, sharp: true },
    { t: 0.92, x: 44, y: 64, hip: 16, chest: 18, armN: 102, elbowN: 18, handN: -62, armF: 108, elbowF: 10, grip: 0 },
  ],
  faces: [{ from: 0, to: 0.36, face: "focus" }, { from: 0.36, to: 0.94, face: "shout" }],
  marks: [{ t: 0.24, mark: "swing" }, { t: 0.36, mark: "release" }, { t: 0.62, mark: "step" }, { t: 0.64, mark: "release" }, { t: 1.1, mark: "step" }],
});

/** One finger in the clouds until they answer, and then it says where. */
const skyward: Clip = inOrder({
  length: 1.25,
  keys: [
    ...step(0.64, 138, 1.15, 40),
    { t: 0.18, x: -16, y: 12, hip: -3, chest: -11, twist: -0.6, head: -18, armF: 182, elbowF: 6, armN: -50, elbowN: 54, handN: -60, heelN: 6, grip: 0, breath: 1 },
    { t: 0.5, x: -18, y: 9, chest: -13, head: -20, armF: 185, elbowF: 4, armN: -54, elbowN: 56, handN: -62 },
    { t: 0.66, x: 40, y: 62, hip: 16, chest: 16, twist: -1.1, head: 0, armF: 106, elbowF: 2, armN: -76, elbowN: 34, handN: -74, breath: -0.6, sharp: true },
    { t: 0.94, x: 38, y: 60, hip: 15, chest: 15, twist: -1.1, armF: 104, elbowF: 6, armN: -72, elbowN: 38, handN: -72, grip: 0 },
  ],
  faces: [{ from: 0, to: 0.54, face: "focus" }, { from: 0.54, to: 0.96, face: "shout" }],
  marks: [{ t: 0.2, mark: "release" }, { t: 0.64, mark: "step" }, { t: 0.65, mark: "release" }, { t: 1.15, mark: "step" }],
});

/** Hands close around something far above, and then it is torn down. */
const pulldown: Clip = inOrder({
  length: 1.2,
  keys: [
    { t: 0.16, x: -8, y: 10, hip: -3, chest: -10, twist: 0, head: -16, armN: 172, elbowN: 18, handN: -60, armF: 166, elbowF: 14, heelN: 40, heelF: 30, grip: 0, breath: 1 },
    { t: 0.42, x: -10, y: 4, hip: -4, chest: -13, head: -18, armN: 180, elbowN: 12, handN: -62, armF: 174, elbowF: 10, heelN: 48, heelF: 38 },
    { t: 0.56, x: 8, y: 118, hip: 30, chest: 32, twist: 0, head: -14, armN: 36, elbowN: 60, handN: -60, armF: 44, elbowF: 56, heelN: 36, heelF: 0, breath: -1, sharp: true },
    { t: 0.84, x: 8, y: 114, hip: 29, chest: 30, head: -14, armN: 34, elbowN: 64, handN: -60, armF: 42, elbowF: 60, heelN: 34, heelF: 0, grip: 0 },
    { t: 1.04, x: -2, y: 54, hip: 12, chest: 14 },
  ],
  faces: [{ from: 0, to: 0.46, face: "focus" }, { from: 0.46, to: 0.88, face: "shout" }],
  marks: [{ t: 0.2, mark: "swing" }, { t: 0.5, mark: "release" }],
});

/** A dance: two poses, and a wide sweep out of the turn between them. */
const dance: Clip = inOrder({
  length: 1.35,
  keys: [
    ...step(0.72, 134, 1.25, 40),
    { t: 0.16, x: -14, y: 20, hip: -3, chest: -8, twist: -0.8, head: -6, armN: 154, elbowN: 34, handN: -20, armF: -44, elbowF: 20, heelN: 30, grip: 0, breath: 1 },
    { t: 0.3, y: 16, armN: 160, elbowN: 30 },
    { t: 0.44, x: -2, y: 72, hip: 12, chest: 14, twist: 0.9, head: 8, armN: 40, elbowN: 112, handN: 10, armF: 132, elbowF: 14, heelN: 26 },
    { t: 0.58, x: -22, y: 78, hip: 8, chest: 10, twist: 1.1, head: 8, armN: 46, elbowN: 124, handN: 20, armF: -20, elbowF: 40, heelN: 10 },
    { t: 0.74, x: 52, y: 54, hip: 15, chest: 12, twist: -0.9, head: -4, armN: 122, elbowN: 8, handN: -12, armF: -58, elbowF: 22, sharp: true },
    { t: 1.04, x: 48, y: 52, hip: 14, chest: 10, twist: -0.9, armN: 126, elbowN: 16, handN: -16, armF: -54, elbowF: 28, grip: 0 },
  ],
  faces: [{ from: 0, to: 0.62, face: "focus" }, { from: 0.62, to: 1.02, face: "shout" }],
  marks: [{ t: 0.2, mark: "swing" }, { t: 0.44, mark: "swing" }, { t: 0.72, mark: "step" }, { t: 0.73, mark: "release" }, { t: 1.25, mark: "step" }],
  trail: [0.34, 0.84],
});

/** A slow circle with both open hands, which whoever comes too close will understand too late. */
const circle: Clip = inOrder({
  length: 1.1,
  keys: [
    { t: 0.16, x: -18, y: 74, hip: 6, chest: 4, twist: 0.8, head: 4, armN: -20, elbowN: 60, handN: 0, armF: 44, elbowF: 50, heelN: 6, grip: 0 },
    { t: 0.34, x: -10, y: 66, chest: 0, twist: 0, armN: 150, elbowN: 30, armF: 20, elbowF: 30 },
    { t: 0.5, x: -4, y: 76, hip: 10, chest: 10, twist: -0.8, armN: 96, elbowN: 44, armF: 158, elbowF: 24, breath: 1 },
    { t: 0.66, x: 6, y: 90, hip: 14, chest: 12, twist: -0.6, head: 0, armN: 22, elbowN: 88, armF: 92, elbowF: 22, heelN: 22, breath: -1, sharp: true },
    { t: 0.9, x: 4, y: 88, hip: 14, chest: 12, twist: -0.6, armN: 20, elbowN: 92, handN: 0, armF: 90, elbowF: 26, heelN: 22, grip: 0 },
  ],
  faces: [{ from: 0, to: 0.95, face: "focus" }],
  marks: [{ t: 0.16, mark: "swing" }, { t: 0.5, mark: "release" }],
});

export const SKILL_CLIPS: Record<SkillClip, Clip> = { flurry, "read-blade": readBlade, toss3, slam, beckon, palms, stomp, breathe, kiss, conduct, skyward, pulldown, dance, circle };
