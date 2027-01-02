import type { Clip } from "../pose.ts";
import type { SceneClip } from "./shared.ts";

// What bodies do in the great jutsu of each discipline, and what the one does who is thrown through the air by it. The
// stage moves the whole figure (stage/ultimates.ts). All of these wait in their last pose until they are told to go on.

/** Down low with the blade far behind, and everything about to happen. */
const iai: Clip = {
  length: 0.5, hold: true,
  keys: [
    { t: 0.06, x: 2, y: 62, footN: -98, liftN: 0, heelN: 20, footF: 96, liftF: 20, heelF: -6 }, { t: 0.14, footF: 142, liftF: 0, heelF: 0, sharp: true },
    { t: 0.18, x: 12, y: 104, hip: 26, chest: 27, twist: -1, head: -4, armN: -78, elbowN: 42, handN: -102, armF: 26, elbowF: 112, heelN: 42, grip: 0 },
    { t: 0.5, x: 6, y: 111, hip: 28, chest: 29, twist: -1.1, head: -7, armN: -84, elbowN: 40, handN: -104, armF: 22, elbowF: 118, footN: -98, liftN: 0, heelN: 44, footF: 142, liftF: 0, heelF: 0, breath: -1 },
  ],
  faces: [{ from: 0, to: 99, face: "focus" }],
};

/** It is over, and only the one who struck knows. */
const aftercut: Clip = {
  length: 0.4, hold: true,
  keys: [
    { t: 0.05, x: 34, y: 70, footN: -140, liftN: 22, heelN: 40, footF: 120, liftF: 18, heelF: -6 }, { t: 0.1, footN: -176, liftN: 0, heelN: 56, footF: 150, liftF: 0, heelF: 0, sharp: true },
    { t: 0.12, x: 24, y: 112, hip: 22, chest: 24, twist: 1, head: 10, armN: 98, elbowN: 8, handN: -32, armF: -58, elbowF: 34, grip: 0, sharp: true },
    { t: 0.4, x: 16, y: 118, hip: 20, chest: 20, twist: 1, head: 20, armN: 92, elbowN: 10, handN: -30, armF: -52, elbowF: 40, footN: -176, liftN: 0, heelN: 58, footF: 150, liftF: 0, heelF: 0, breath: 1 },
  ],
  faces: [{ from: 0, to: 99, face: "focus" }],
};

/** In the air without falling, while the hands make one sign after another. */
const hover: Clip = {
  length: 0.84, loop: true,
  keys: [
    { t: 0, x: -4, y: -92, hip: 5, chest: -2, twist: 0, head: 4, breath: -1, armN: 14, elbowN: 104, handN: -110, armF: 40, elbowF: 122, grip: 0, footN: -74, liftN: 126, heelN: 62, footF: 30, liftF: 156, heelF: 44 },
    { t: 0.2, armN: 52, elbowN: 88, armF: 62, elbowF: 96 }, { t: 0.28, armN: 50, elbowN: 90, armF: 60, elbowF: 98 },
    { t: 0.42, x: -2, y: -104, hip: 3, chest: -5, head: 1, breath: 1, liftN: 138, liftF: 168, armN: 22, elbowN: 118, handN: -116, armF: 84, elbowF: 70 },
    { t: 0.62, armN: 40, elbowN: 110, armF: 34, elbowF: 128 }, { t: 0.7, armN: 38, armF: 36 },
  ],
  faces: [{ from: 0, to: 0.84, face: "focus" }],
};

/** Both arms up under a weight that nobody else could lift, and then down with it. */
const hurl: Clip = {
  length: 1.1, hold: true,
  keys: [
    { t: 0.08, footN: -90, liftN: 20, heelN: 62, footF: 70, liftF: 24, heelF: 50 },
    { t: 0.2, x: -14, y: -106, hip: -6, chest: -14, twist: -0.3, head: -14, armN: 176, elbowN: 24, handN: -70, armF: 156, elbowF: 22, grip: 0, footN: -84, liftN: 142, heelN: 70, footF: 24, liftF: 166, heelF: 48, breath: 1 },
    { t: 0.62, x: -20, y: -114, hip: -8, chest: -18, head: -16, armN: 188, elbowN: 28, handN: -66, armF: 166, elbowF: 28, footN: -90, liftN: 148, heelN: 74, footF: 18, liftF: 172 },
    { t: 0.74, x: 34, y: -96, hip: 20, chest: 28, twist: 0.2, head: 2, armN: 104, elbowN: 8, handN: -60, armF: 110, elbowF: 6, footN: -150, liftN: 150, heelN: 80, footF: 20, liftF: 128, heelF: 50, sharp: true },
    { t: 1.1, x: 30, y: -90, hip: 17, chest: 24, head: 2, armN: 98, elbowN: 12, handN: -62, armF: 104, elbowF: 10, footN: -140, liftN: 140, heelN: 78, footF: 22, liftF: 124, heelF: 48, grip: 0, breath: 0 },
  ],
  faces: [{ from: 0, to: 0.6, face: "focus" }, { from: 0.6, to: 99, face: "shout" }],
  marks: [{ t: 0.72, mark: "release" }],
};

/** Tall, at ease and already half turned away. Two fingers are all it takes. */
const snap: Clip = {
  length: 0.9, hold: true,
  keys: [
    { t: 0.06, footF: 70, liftF: 14 }, { t: 0.13, footF: 48, liftF: 0, sharp: true },
    { t: 0.16, x: -10, y: 16, hip: -3, chest: -6, twist: 0.5, head: 8, heelN: 6, armN: -46, elbowN: 62, handN: -20, armF: 76, elbowF: 74, grip: 0 },
    { t: 0.5, x: -12, y: 13, hip: -4, chest: -8, twist: 0.6, head: 10, armN: -50, elbowN: 66, armF: 84, elbowF: 78, breath: 1 },
    { t: 0.56, armF: 78, elbowF: 92 }, { t: 0.62, twist: 0.3, head: 2, armF: 100, elbowF: 34, sharp: true },
    { t: 0.9, x: -12, y: 14, hip: -4, chest: -7, twist: 0.35, head: 3, armN: -48, elbowN: 64, handN: -18, armF: 98, elbowF: 40, footN: -98, liftN: 0, heelN: 6, footF: 48, liftF: 0, heelF: 0, breath: 0 },
  ],
  faces: [{ from: 0, to: 0.58, face: "focus" }],
  marks: [{ t: 0.62, mark: "release" }],
};

/** One fist is back before the other one arrives. */
const barrage: Clip = {
  length: 0.16, loop: true,
  keys: [
    { t: 0, x: 62, y: 62, hip: 17, chest: 17, twist: 1.3, head: -2, armN: 112, elbowN: 5, handN: -34, armF: 22, elbowF: 124, grip: 0, footN: -98, heelN: 46, footF: 150 },
    { t: 0.08, x: 70, y: 58, hip: 18, chest: 19, twist: -1.2, armN: -8, elbowN: 128, armF: 104, elbowF: 5 },
  ],
  faces: [{ from: 0, to: 0.16, face: "shout" }],
};

/** From the knees, with everything, straight up. */
const uppercut: Clip = {
  length: 0.6, hold: true,
  keys: [
    { t: 0.03, footF: 110, liftF: 16 }, { t: 0.08, footF: 142, liftF: 0, heelF: 0, sharp: true },
    { t: 0.14, x: 34, y: 112, hip: 30, chest: 32, twist: -1.2, head: -8, armN: -46, elbowN: 84, handN: -40, armF: 52, elbowF: 96, heelN: 48, grip: 0 },
    { t: 0.24, x: 74, y: 26, hip: 4, chest: -10, twist: 1.3, head: -16, armN: 166, elbowN: 26, handN: -20, armF: -46, elbowF: 70, heelN: 66, heelF: 20, sharp: true },
    { t: 0.6, x: 72, y: 22, hip: 0, chest: -14, twist: 1.3, head: -18, armN: 172, elbowN: 20, handN: -18, armF: -50, elbowF: 74, footN: -98, liftN: 0, heelN: 68, footF: 142, liftF: 0, heelF: 22 },
  ],
  faces: [{ from: 0, to: 0.16, face: "focus" }, { from: 0.16, to: 99, face: "shout" }],
  marks: [{ t: 0.22, mark: "impact" }],
};

/** Off the ground against one's will: bent backwards, and everything else comes after. */
const tossed: Clip = {
  length: 0.7, hold: true,
  keys: [
    { t: 0.07, x: -20, y: -10, hip: -16, chest: -24, twist: 0.5, head: -34, armN: 20, elbowN: 40, handN: -30, armF: 62, elbowF: 40, grip: 0, footN: -60, liftN: 30, heelN: 30, footF: 104, liftF: 48, heelF: 0, sharp: true },
    { t: 0.24, x: -30, y: -56, hip: -40, chest: -18, head: -44, armN: -12, elbowN: 24, handN: -40, armF: 30, elbowF: 28, footN: 30, liftN: 110, heelN: 6, footF: 128, liftF: 158, heelF: -14 },
    { t: 0.7, x: -34, y: -60, hip: -50, chest: -20, head: -52, armN: -34, elbowN: 18, handN: -50, armF: 8, elbowF: 22, footN: 62, liftN: 128, heelN: -4, footF: 146, liftF: 182, heelF: -24, grip: 0 },
  ],
  faces: [{ from: 0, to: 99, face: "hurt" }],
};

export const SCENES: Record<SceneClip, Clip> = { iai, aftercut, hover, hurl, snap, barrage, uppercut, tossed };
