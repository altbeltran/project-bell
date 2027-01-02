import type { Clip, Key } from "../pose.ts";

// The second and the third blow of every weapon. Nobody strikes the same way twice in a row: the stage takes them in turn.
// The first one of each stands with its style in styles.ts.

const inOrder = (clip: Clip): Clip => ({ ...clip, keys: [...clip.keys].sort((a, b) => a.t - b.t) });
/** One long step that lands at `at`, and home again. */
const lunge = (at: number, to: number, home: number, x = 62): Key[] => [
  { t: at - 0.12, x: -40, y: 62, heelN: 0, footF: 84, liftF: 0, heelF: 0 }, { t: at - 0.06, footF: 84 + (to - 84) * 0.5, liftF: 22, heelF: -8 }, { t: at, footF: to, liftF: 0, heelF: 0, sharp: true },
  { t: at + 0.04, x, y: 54, heelN: 42 }, { t: home - 0.2, x: x - 4, y: 53, heelN: 42, footF: to, liftF: 0 }, { t: home - 0.08, footF: 84 + (to - 84) * 0.45, liftF: 16 }, { t: home, footF: 84, liftF: 0 },
];
const shouting = (from: number, to: number) => [{ from: 0.04, to: from, face: "focus" as const }, { from, to, face: "shout" as const }];

/** From above the far shoulder, down through the whole foe. */
export const cleave: Clip = inOrder({
  length: 0.9,
  keys: [
    ...lunge(0.33, 150, 0.78),
    { t: 0.13, hip: 0, chest: -6, twist: -0.8, head: 2, armN: 128, elbowN: 80, handN: 10, armF: 96, elbowF: 40 }, { t: 0.25, hip: -3, chest: -14, twist: -1.1, head: -4, armN: 188, elbowN: 70, handN: 20, armF: 92, elbowF: 30 },
    { t: 0.37, hip: 18, chest: 24, twist: 1.1, head: 4, armN: 98, elbowN: 8, handN: -46, armF: -56, elbowF: 46, sharp: true }, { t: 0.43, y: 72, chest: 30, armN: 88, elbowN: 6, handN: -38 }, { t: 0.58, y: 68, hip: 17, chest: 27, twist: 1, armN: 86, elbowN: 10, handN: -40, armF: -52, elbowF: 54 },
    { t: 0.72, armN: 10, elbowN: 84, handN: -4 },
  ],
  faces: shouting(0.27, 0.56), marks: [{ t: 0.29, mark: "swing" }, { t: 0.33, mark: "step" }, { t: 0.37, mark: "impact" }, { t: 0.78, mark: "step" }], trail: [0.28, 0.46],
});
/** One that opens the guard, and one that goes through it. */
export const twoCuts: Clip = inOrder({
  length: 1,
  keys: [
    ...lunge(0.22, 142, 0.88, 56),
    { t: 0.1, hip: 1, chest: -2, twist: -1, head: 4, armN: -74, elbowN: 36, handN: -96, armF: 60, elbowF: 42 },
    { t: 0.24, hip: 14, chest: 14, twist: 0.9, head: 0, armN: 110, elbowN: 10, handN: -46, armF: -40, elbowF: 52, sharp: true },
    { t: 0.33, y: 44, hip: 8, chest: -4, twist: -0.6, armN: 182, elbowN: 62, handN: 14, armF: 60, elbowF: 50 },
    { t: 0.44, x: 66, y: 64, hip: 18, chest: 24, twist: 1.1, head: 4, armN: 96, elbowN: 8, handN: -46, armF: -58, elbowF: 46, sharp: true }, { t: 0.5, y: 70, chest: 28, armN: 88, elbowN: 6, handN: -40 }, { t: 0.64, x: 62, y: 66, hip: 17, chest: 26, twist: 1, armN: 86, elbowN: 10, handN: -40, armF: -54, elbowF: 54 },
    { t: 0.8, armN: 10, elbowN: 84, handN: -4 },
  ],
  faces: shouting(0.16, 0.62), marks: [{ t: 0.16, mark: "swing" }, { t: 0.22, mark: "step" }, { t: 0.24, mark: "graze" }, { t: 0.38, mark: "swing" }, { t: 0.44, mark: "impact" }, { t: 0.88, mark: "step" }], trail: [0.14, 0.52],
});

/** In, out, and in again before the first one hurts. */
export const twoStabs: Clip = inOrder({
  length: 0.88,
  keys: [
    ...lunge(0.19, 150, 0.76, 70),
    { t: 0.09, hip: 0, chest: -2, twist: -1, head: 4, armN: -56, elbowN: 118, handN: -10, armF: 80, elbowF: 36 },
    { t: 0.21, hip: 15, chest: 12, twist: 1.1, head: 0, armN: 124, elbowN: 4, handN: -20, armF: -40, elbowF: 76, sharp: true },
    { t: 0.3, hip: 9, chest: 6, twist: -0.8, armN: -20, elbowN: 128, handN: -10, armF: 70, elbowF: 44 },
    { t: 0.4, x: 80, y: 62, hip: 19, chest: 18, twist: 1.3, head: 0, armN: 108, elbowN: 3, handN: -16, armF: -54, elbowF: 72, sharp: true }, { t: 0.52, x: 78, y: 62, hip: 18, chest: 18, twist: 1.3, armN: 108, elbowN: 5, handN: -16, armF: -54, elbowF: 74 },
    { t: 0.66, armN: 30, elbowN: 92, handN: -4, twist: 0.2 },
  ],
  faces: shouting(0.16, 0.56), marks: [{ t: 0.14, mark: "swing" }, { t: 0.19, mark: "step" }, { t: 0.21, mark: "graze" }, { t: 0.35, mark: "swing" }, { t: 0.4, mark: "impact" }, { t: 0.76, mark: "step" }], trail: [0.13, 0.46],
});
/** Out of a turn: the back of the blade goes first. */
export const backhand: Clip = inOrder({
  length: 0.84,
  keys: [
    ...lunge(0.3, 150, 0.72, 66),
    { t: 0.13, hip: 4, chest: 8, twist: 1, head: 2, armN: 58, elbowN: 124, handN: 44, armF: -30, elbowF: 50 }, { t: 0.22, twist: 1.2, armN: 62, elbowN: 130, handN: 50 },
    { t: 0.34, hip: 14, chest: 12, twist: -0.6, head: -2, armN: 114, elbowN: 6, handN: -16, armF: -58, elbowF: 40, sharp: true }, { t: 0.42, twist: -0.9, armN: 142, elbowN: 10, handN: -30 }, { t: 0.54, twist: -0.8, armN: 140, elbowN: 16, handN: -26, armF: -54, elbowF: 46 },
    { t: 0.68, armN: 40, elbowN: 88, handN: 0 },
  ],
  faces: shouting(0.24, 0.5), marks: [{ t: 0.26, mark: "swing" }, { t: 0.3, mark: "step" }, { t: 0.34, mark: "impact" }, { t: 0.72, mark: "step" }], trail: [0.25, 0.46],
});

/** One blade opens, and the other one follows it. */
export const oneAfterOther: Clip = inOrder({
  length: 0.98,
  keys: [
    ...lunge(0.2, 144, 0.86, 58),
    { t: 0.1, hip: 1, chest: -4, twist: -0.9, head: 2, armN: 170, elbowN: 66, handN: 12, armF: 40, elbowF: 80, handF: -20 },
    { t: 0.23, hip: 15, chest: 18, twist: 1, head: 2, armN: 92, elbowN: 8, handN: -44, armF: 140, elbowF: 70, handF: -30, sharp: true },
    { t: 0.32, hip: 14, chest: 12, twist: 0.6, armN: 40, elbowN: 40, handN: -60, armF: 160, elbowF: 60, handF: -40 },
    { t: 0.42, x: 66, y: 66, hip: 18, chest: 24, twist: -1.1, head: 4, armN: -50, elbowN: 50, handN: -80, armF: 84, elbowF: 6, handF: -60, sharp: true }, { t: 0.5, y: 70, chest: 26, armF: 74 }, { t: 0.62, x: 62, y: 66, hip: 17, chest: 24, twist: -1, armN: -46, elbowN: 56, handN: -76, armF: 72, elbowF: 12, handF: -58 },
    { t: 0.8, armF: 50, elbowF: 66, handF: -10 },
  ],
  faces: shouting(0.15, 0.62), marks: [{ t: 0.16, mark: "swing" }, { t: 0.2, mark: "step" }, { t: 0.23, mark: "graze" }, { t: 0.36, mark: "swing" }, { t: 0.42, mark: "impact" }, { t: 0.86, mark: "step" }], trail: [0.13, 0.36],
});
/** Both arms crossed in front of the chest, and then open like scissors. */
export const scissors: Clip = inOrder({
  length: 0.9,
  keys: [
    ...lunge(0.32, 150, 0.78, 62),
    { t: 0.14, hip: 6, chest: 12, twist: 0.4, head: 6, armN: 56, elbowN: 124, handN: 30, armF: 48, elbowF: 126, handF: 20 }, { t: 0.24, y: 72, hip: 8, chest: 16, armN: 60, elbowN: 130, handN: 36, armF: 52, elbowF: 130, handF: 24 },
    { t: 0.36, hip: 10, chest: 2, twist: -0.3, head: -4, armN: 118, elbowN: 8, handN: -20, armF: 96, elbowF: 8, handF: -40, sharp: true }, { t: 0.43, chest: -4, armN: 156, elbowN: 12, handN: -30, armF: 56, elbowF: 12, handF: -58 }, { t: 0.58, hip: 8, chest: -3, twist: -0.3, armN: 154, elbowN: 18, handN: -26, armF: 54, elbowF: 18, handF: -54 },
    { t: 0.74, armN: 20, elbowN: 88, handN: 0, armF: 48, elbowF: 66, handF: -10 },
  ],
  faces: shouting(0.26, 0.54), marks: [{ t: 0.28, mark: "swing" }, { t: 0.32, mark: "step" }, { t: 0.36, mark: "impact" }, { t: 0.78, mark: "step" }], trail: [0.27, 0.47],
});

/** The whole leg, as high as a head. The front foot is where the body turns. */
export const roundhouse: Clip = inOrder({
  length: 0.94,
  keys: [
    { t: 0.06, footF: 84, liftF: 0, heelF: 0 }, { t: 0.12, footF: 108, liftF: 18, heelF: -6 }, { t: 0.18, footF: 130, liftF: 0, heelF: 0, sharp: true },
    { t: 0.16, x: 14, y: 58, hip: 4, chest: 8, twist: 0.8, head: 4, armN: 24, elbowN: 110, handN: 0, armF: 66, elbowF: 92, footN: -98, liftN: 0, heelN: 44 },
    { t: 0.22, x: 54, y: 34, hip: -6, chest: 4, footN: -98, liftN: 0, heelN: 66, sharp: true }, { t: 0.28, x: 72, y: 20, hip: -16, chest: -4, footN: 60, liftN: 190, heelN: 50, twist: -0.4 },
    { t: 0.36, x: 78, y: 10, hip: -30, chest: -14, twist: -1.1, head: 18, armN: -64, elbowN: 34, armF: 30, elbowF: 104, footN: 322, liftN: 338, heelN: -40, heelF: 26, sharp: true },
    { t: 0.44, x: 76, y: 12, hip: -31, chest: -14, footN: 316, liftN: 344, heelN: -42, armN: -68, armF: 26, heelF: 26 },
    { t: 0.58, x: 60, y: 40, hip: -2, chest: 6, twist: 0, head: 6, footN: 130, liftN: 150, heelN: 10, armN: -30, elbowN: 80, heelF: 6 }, { t: 0.7, x: 20, y: 46, footN: -40, liftN: 40, heelN: 20 }, { t: 0.76, footN: -98, liftN: 0, heelN: 18, footF: 130, liftF: 0, heelF: 0, sharp: true },
    { t: 0.82, footF: 106, liftF: 14 }, { t: 0.88, footF: 84, liftF: 0 },
  ],
  faces: shouting(0.26, 0.52), marks: [{ t: 0.18, mark: "step" }, { t: 0.3, mark: "swing" }, { t: 0.36, mark: "impact" }, { t: 0.76, mark: "step" }, { t: 0.88, mark: "step" }],
});
/** A short one to the ribs, and one from the knees to the chin. */
export const lowHigh: Clip = inOrder({
  length: 0.98,
  keys: [
    ...lunge(0.2, 146, 0.86, 60),
    { t: 0.1, hip: 2, chest: 2, twist: 0.9, head: 4, armF: 20, elbowF: 126, armN: -10, elbowN: 118, handN: 0 },
    { t: 0.22, hip: 16, chest: 18, twist: -1.1, head: 2, armF: 92, elbowF: 8, armN: -50, elbowN: 112, sharp: true },
    { t: 0.34, x: 50, y: 106, hip: 28, chest: 30, twist: -1.2, head: -6, armF: 60, elbowF: 84, armN: -44, elbowN: 88 },
    { t: 0.45, x: 78, y: 26, hip: 4, chest: -8, twist: 1.3, head: -12, armN: 158, elbowN: 30, armF: -44, elbowF: 74, heelN: 62, sharp: true }, { t: 0.62, x: 74, y: 28, hip: 3, chest: -9, twist: 1.3, head: -12, armN: 164, elbowN: 28, handN: 0, armF: -46, elbowF: 78, heelN: 60 },
    { t: 0.8, armN: 10, elbowN: 108, armF: 40, elbowF: 84 },
  ],
  faces: shouting(0.16, 0.66), marks: [{ t: 0.18, mark: "swing" }, { t: 0.2, mark: "step" }, { t: 0.22, mark: "graze" }, { t: 0.4, mark: "swing" }, { t: 0.45, mark: "impact" }, { t: 0.86, mark: "step" }],
});
/** Both hands at once, with the hips behind them. */
export const bothPalms: Clip = inOrder({
  length: 0.86,
  keys: [
    ...lunge(0.31, 154, 0.74, 74),
    { t: 0.14, hip: 2, chest: -2, twist: 0.3, head: 4, armN: -24, elbowN: 122, handN: 0, armF: 4, elbowF: 126 }, { t: 0.24, chest: -5, armN: -32, elbowN: 126, armF: -4, elbowF: 130 },
    { t: 0.35, hip: 18, chest: 18, twist: 0, head: -2, armN: 104, elbowN: 4, handN: 0, armF: 112, elbowF: 4, sharp: true }, { t: 0.52, hip: 17, chest: 17, armN: 102, elbowN: 8, handN: 0, armF: 110, elbowF: 8 },
    { t: 0.68, armN: 4, elbowN: 104, armF: 44, elbowF: 78 },
  ],
  faces: shouting(0.26, 0.54), marks: [{ t: 0.28, mark: "swing" }, { t: 0.31, mark: "step" }, { t: 0.35, mark: "impact" }, { t: 0.74, mark: "step" }],
});

/** The end of the shaft, straight through. */
export const thrust: Clip = inOrder({
  length: 0.86,
  keys: [
    ...lunge(0.3, 160, 0.74, 78),
    { t: 0.14, hip: 0, chest: -4, twist: -1, head: 4, armN: -50, elbowN: 96, handN: 6, armF: 52, elbowF: 50, grip: 1 }, { t: 0.23, twist: -1.1, armN: -56, elbowN: 102, handN: 4 },
    { t: 0.34, hip: 17, chest: 17, twist: 1.1, head: 0, armN: 88, elbowN: 10, handN: -46, armF: 80, elbowF: 20, grip: 1, sharp: true }, { t: 0.5, hip: 17, chest: 17, twist: 1.1, armN: 88, elbowN: 12, handN: -46, armF: 78, elbowF: 24, grip: 1 },
    { t: 0.66, armN: 0, elbowN: 88, handN: -10 },
  ],
  faces: shouting(0.26, 0.52), marks: [{ t: 0.28, mark: "swing" }, { t: 0.3, mark: "step" }, { t: 0.34, mark: "impact" }, { t: 0.74, mark: "step" }], trail: [0.27, 0.42],
});
/** From the ground up under the chin. */
export const upswing: Clip = inOrder({
  length: 0.92,
  keys: [
    ...lunge(0.33, 146, 0.8, 58),
    { t: 0.13, y: 74, hip: 6, chest: 10, twist: -1, head: 4, armN: -60, elbowN: 44, handN: -100, armF: 30, elbowF: 50, grip: 0 }, { t: 0.25, y: 82, hip: 8, chest: 12, twist: -1.1, armN: -66, elbowN: 46, handN: -104 },
    { t: 0.38, y: 46, hip: 12, chest: 8, twist: 1, head: -4, armN: 104, elbowN: 12, handN: -56, armF: 20, elbowF: 60, sharp: true }, { t: 0.46, y: 36, chest: -2, armN: 152, elbowN: 22, handN: -36 }, { t: 0.6, y: 38, hip: 8, chest: -2, twist: 1, armN: 150, elbowN: 28, handN: -30, armF: 24, elbowF: 66 },
    { t: 0.76, armN: 20, elbowN: 88, handN: -10 },
  ],
  faces: shouting(0.28, 0.56), marks: [{ t: 0.3, mark: "swing" }, { t: 0.33, mark: "step" }, { t: 0.38, mark: "impact" }, { t: 0.8, mark: "step" }], trail: [0.29, 0.5],
});

/** Closed like a stick, from above. */
export const chop: Clip = inOrder({
  length: 0.86,
  keys: [
    ...lunge(0.32, 142, 0.74, 54),
    { t: 0.13, hip: -2, chest: -8, twist: -0.8, head: -2, armN: 150, elbowN: 60, handN: 20, armF: -30, elbowF: 40 }, { t: 0.24, hip: -3, chest: -12, twist: -1, armN: 176, elbowN: 64, handN: 24, armF: -40 },
    { t: 0.36, hip: 16, chest: 20, twist: 0.9, head: 4, armN: 92, elbowN: 10, handN: -22, armF: -60, elbowF: 30, sharp: true }, { t: 0.43, y: 68, chest: 24, armN: 80, elbowN: 12 }, { t: 0.56, hip: 15, chest: 22, twist: 0.9, armN: 78, elbowN: 16, handN: -20, armF: -56, elbowF: 34 },
    { t: 0.68, armN: 20, elbowN: 90, handN: 0 },
  ],
  faces: shouting(0.26, 0.52), marks: [{ t: 0.28, mark: "swing" }, { t: 0.32, mark: "step" }, { t: 0.36, mark: "impact" }, { t: 0.74, mark: "step" }], trail: [0.27, 0.46],
});
/** One wave to the side and one upwards: the wind does the rest. */
export const gust: Clip = inOrder({
  length: 1,
  keys: [
    ...lunge(0.22, 138, 0.88, 50),
    { t: 0.1, hip: 2, chest: 6, twist: 0.9, head: 2, armN: 56, elbowN: 124, handN: 40, armF: -30, elbowF: 40 },
    { t: 0.24, hip: 12, chest: 10, twist: -0.6, head: -2, armN: 112, elbowN: 10, handN: -8, armF: -58, elbowF: 28, sharp: true },
    { t: 0.35, y: 82, hip: 14, chest: 18, twist: -0.9, head: 4, armN: -20, elbowN: 34, handN: -30, armF: -30, elbowF: 30 },
    { t: 0.46, x: 58, y: 30, hip: 4, chest: -8, twist: 0.8, head: -8, armN: 134, elbowN: 10, handN: -14, armF: -62, elbowF: 24, sharp: true }, { t: 0.62, x: 54, y: 32, hip: 4, chest: -8, twist: 0.8, armN: 148, elbowN: 16, handN: -12, armF: -58, elbowF: 30 },
    { t: 0.8, armN: 20, elbowN: 92, handN: 0 },
  ],
  faces: shouting(0.16, 0.64), marks: [{ t: 0.17, mark: "swing" }, { t: 0.22, mark: "step" }, { t: 0.24, mark: "graze" }, { t: 0.4, mark: "swing" }, { t: 0.46, mark: "impact" }, { t: 0.88, mark: "step" }], trail: [0.16, 0.54],
});
