import type { Clip, Key } from "../pose.ts";
import type { OwnClip } from "./shared.ts";

// What bandits, smiths and acolytes do. Like beasts they show each attack while they still stand in their own place, and
// then cross the field in the same movement. All turns of the hand fit the weapon that is held.

type Body = Omit<Key, "t">;
const inOrder = (keys: Key[]): Key[] => keys.sort((a, b) => a.t - b.t);
const PLANTED = { footN: -98, liftN: 0, footF: 84, liftF: 0, heelF: 0 } as const;
/** What the legs do: off with one push, low through the air, down into a wide step, and at last back under the body. */
const across = (leap: number, land: number, length: number, to = 150): Key[] => [
  { t: 0.05, ...PLANTED }, { t: leap - 0.06, ...PLANTED }, { t: leap, x: 30, y: 58, hip: 30, chest: 20, footN: -98, liftN: 0, heelN: 62, footF: 84, liftF: 0, heelF: 40, sharp: true },
  { t: leap + (land - leap) * 0.4, x: 48, y: 46, hip: 34, chest: 20, footN: -210, liftN: 100, heelN: 82, footF: 130, liftF: 92, heelF: 26 },
  { t: land, x: 0, y: 70, hip: 12, chest: 6, footN: -98, liftN: 0, heelN: 12, footF: to, liftF: 0, heelF: 0, sharp: true },
  { t: length - 0.22, footF: to, liftF: 0, heelN: 40 }, { t: length - 0.12, footF: (to + 84) / 2, liftF: 16 }, { t: length - 0.04, footF: 84, liftF: 0 },
];
/** Shown at home for as long as it takes to see it, then over there. */
function blow({ show, held = show, air = held, hit, after, leap, land, impact, length, to, trail = true }: { show: Body; held?: Body; air?: Body; hit: Body; after: Body; leap: number; land: number; impact: number; length: number; to?: number; trail?: boolean }): Clip {
  const { x: _x, y: _y, hip: _hip, chest: _chest, heelN: _heel, ...arms } = air;
  return {
    length,
    keys: inOrder([...across(leap, land, length, to), { t: leap * 0.5, ...show }, { t: leap - 0.05, ...held }, { t: leap + (land - leap) * 0.5, ...arms }, { t: land, ...arms }, { t: impact, ...hit, sharp: true }, { t: impact + 0.14, ...after }]),
    faces: [{ from: 0.04, to: land - 0.02, face: "focus" }, { from: land - 0.02, to: impact + 0.2, face: "shout" }],
    marks: [{ t: leap, mark: "leap" }, { t: land, mark: "land" }, { t: impact - 0.05, mark: "swing" }, { t: impact, mark: "impact" }, { t: length - 0.04, mark: "step" }],
    ...(trail && { trail: [impact - 0.08, impact + 0.08] as [number, number] }),
  };
}

// ───────────── Bandit ─────────────

/** Quick Stab: the knife at the hip, and the empty hand says where it will go. */
export const quickStab = blow({
  show: { x: -34, y: 88, hip: 8, chest: 8, twist: -1.1, head: 2, armN: -66, elbowN: 122, handN: 26, armF: 88, elbowF: 14 }, held: { x: -40, y: 92, hip: 7, chest: 7, twist: -1.2, armN: -70, elbowN: 124, handN: 28, armF: 92, elbowF: 8 },
  hit: { x: 80, y: 66, hip: 17, chest: 15, twist: 1.2, head: 0, armN: 118, elbowN: 4, handN: -18, armF: -50, elbowF: 70, heelN: 42 }, after: { x: 78, y: 66, hip: 17, chest: 15, twist: 1.2, armN: 118, elbowN: 6, handN: -18, armF: -52, elbowF: 72, heelN: 42 },
  leap: 0.26, land: 0.48, impact: 0.55, length: 1, to: 164,
});
/** Dirty Cut: almost on the ground, the knife high behind the back like the sting of a scorpion, and then under the guard. */
const dirtyCut = blow({
  show: { x: -14, y: 118, hip: 34, chest: 34, twist: -0.9, head: -14, armN: -122, elbowN: 30, handN: -52, armF: 92, elbowF: 8, heelN: 44 }, held: { x: -20, y: 126, hip: 36, chest: 37, twist: -1, head: -18, armN: -114, elbowN: 24, handN: -44, armF: 98, elbowF: 8, heelN: 48 },
  air: { twist: -0.9, armN: -112, elbowN: 34, handN: -50, armF: 40, elbowF: 30 },
  hit: { x: 58, y: 118, hip: 27, chest: 30, twist: 1.1, head: -10, armN: 84, elbowN: 8, handN: 0, armF: -64, elbowF: 30, heelN: 50 }, after: { x: 56, y: 112, hip: 24, chest: 24, twist: 1.3, head: -8, armN: 128, elbowN: 40, handN: 0, armF: -50, elbowF: 40, heelN: 50 },
  leap: 0.3, land: 0.52, impact: 0.6, length: 1.08, to: 158,
});
/** Smoke Pellet: something small, high over the head, and down with it in front of the own feet. */
const pellet: Clip = {
  length: 0.96,
  keys: [
    { t: 0.13, x: -12, y: 15, hip: -4, chest: -13, twist: -0.8, head: -9, armN: 10, elbowN: 96, handN: 0, armF: 146, elbowF: 8, ...PLANTED }, { t: 0.2, y: 14, armF: 149 }, { t: 0.33, x: -13, y: 13, hip: -5, chest: -14, head: -10, armN: 8, elbowN: 94, armF: 151, elbowF: 10 },
    { t: 0.43, x: -4, y: 112, hip: 26, chest: 32, twist: 0.4, head: 6, armN: -56, elbowN: 50, handN: 0, armF: 26, elbowF: 6, heelN: 40, sharp: true }, { t: 0.62, x: -6, y: 116, hip: 27, chest: 34, head: 2, armN: -60, armF: 44, elbowF: 96, heelN: 42, ...PLANTED },
  ],
  faces: [{ from: 0.04, to: 0.34, face: "focus" }], marks: [{ t: 0.43, mark: "release" }],
};

// ───────────── Smith ─────────────

/** Hammer: it hangs far behind him at the end of his arm, and comes all the way round. */
export const hammerSwing = blow({
  show: { x: -40, y: 74, hip: 4, chest: 12, twist: -1.2, head: 4, armN: -56, elbowN: 4, handN: 18, armF: 66, elbowF: 40, grip: 0 }, held: { x: -46, y: 80, hip: 4, chest: 14, twist: -1.3, armN: -62, elbowN: 4, handN: 16, armF: 72, elbowF: 34, grip: 0 },
  air: { twist: -1.2, armN: -70, elbowN: 40, handN: 20, armF: 70, elbowF: 44, grip: 0 },
  hit: { x: 56, y: 74, hip: 15, chest: 22, twist: 1.2, head: 2, armN: 92, elbowN: 8, handN: -8, armF: -40, elbowF: 40, heelN: 44, grip: 0 }, after: { x: 54, y: 72, hip: 14, chest: 18, twist: 1.4, armN: 118, elbowN: 40, handN: 20, armF: -54, elbowF: 44, heelN: 44, grip: 0 },
  leap: 0.32, land: 0.54, impact: 0.63, length: 1.16, to: 146,
});
/** Anvil Drop: the hammer straight up with both hands, on the tips of the toes, and then he comes down with it. */
const anvil: Clip = {
  length: 1.62,
  keys: [
    { t: 0.16, x: -12, y: 12, hip: -4, chest: -14, twist: -0.4, head: -10, armN: 168, elbowN: 14, handN: -20, grip: 1, heelN: 16, ...PLANTED }, { t: 0.34, x: -16, y: 8, hip: -6, chest: -19, twist: -0.5, head: -13, armN: 170, elbowN: 16, handN: -18, grip: 1, heelN: 20, ...PLANTED },
    { t: 0.42, x: -16, y: 88, hip: 16, chest: 8, head: 0, heelN: 30 },
    { t: 0.48, x: 14, y: 6, hip: 10, chest: 4, twist: -0.4, head: -8, armN: 176, elbowN: 24, handN: -10, footN: -98, heelN: 62, liftN: 0, footF: 84, heelF: 52, liftF: 0, sharp: true },
    { t: 0.6, x: 52, y: -128, hip: 2, chest: -16, twist: -0.8, head: 4, armN: 182, elbowN: 34, handN: 0, footN: -96, liftN: 158, heelN: 74, footF: 110, liftF: 186, heelF: 26 },
    { t: 0.7, x: 74, y: -158, hip: 0, chest: -22, twist: -1, head: 10, armN: 188, elbowN: 48, handN: 14, footN: -84, liftN: 206, heelN: 88, footF: 132, liftF: 238, heelF: 30 },
    { t: 0.78, x: 92, y: -122, hip: 10, chest: -12, twist: -0.7, armN: 192, elbowN: 48, handN: 16, footN: -66, liftN: 150, heelN: 78, footF: 176, liftF: 170, heelF: 8 },
    { t: 0.88, x: 118, y: 92, hip: 26, chest: 30, twist: 0.6, head: 2, armN: 86, elbowN: 10, handN: -30, grip: 1, footN: -52, liftN: 0, heelN: 58, footF: 232, liftF: 0, heelF: 0, sharp: true },
    { t: 0.94, y: 112, chest: 36, armN: 78, elbowN: 8, handN: -26 }, { t: 1.16, x: 120, y: 104, hip: 25, chest: 33, twist: 0.6, armN: 76, elbowN: 10, handN: -28, grip: 1, footN: -52, liftN: 0, heelN: 56, footF: 232, liftF: 0, heelF: 0 },
    { t: 1.3, x: 88, y: 66, footN: -78, liftN: 14, heelN: 26 }, { t: 1.38, x: 58, y: 62, footN: -98, liftN: 0, heelN: 12, footF: 232, liftF: 0 }, { t: 1.47, x: 20, y: 44, footF: 152, liftF: 24 }, { t: 1.56, footF: 84, liftF: 0 },
  ],
  faces: [{ from: 0.06, to: 0.46, face: "focus" }, { from: 0.46, to: 1.1, face: "shout" }],
  marks: [{ t: 0.48, mark: "leap" }, { t: 0.81, mark: "swing" }, { t: 0.88, mark: "land" }, { t: 0.89, mark: "impact" }, { t: 1.38, mark: "step" }, { t: 1.56, mark: "step" }],
  trail: [0.79, 0.95],
};
/** Slag Plate: the hammer upright before the face, and then its head goes into the ground like a gate. */
const plate: Clip = {
  length: 1.04,
  keys: [
    { t: 0.12, x: -10, y: 26, hip: -2, chest: -4, twist: 0, head: 6, armN: 142, elbowN: 10, handN: -4, armF: 110, elbowF: 40, grip: 1, ...PLANTED }, { t: 0.3, x: -12, y: 16, hip: -3, chest: -7, head: 4, armN: 148, elbowN: 8, handN: -4, armF: 116, elbowF: 36, grip: 1 },
    { t: 0.42, x: 6, y: 106, hip: 16, chest: 20, twist: 0.2, head: 12, armN: 62, elbowN: 16, handN: -58, armF: 60, elbowF: 40, grip: 1, heelN: 30, sharp: true }, { t: 0.68, x: 6, y: 104, hip: 15, chest: 18, head: 6, armN: 62, elbowN: 18, handN: -58, grip: 1, heelN: 30, ...PLANTED },
  ],
  faces: [{ from: 0.06, to: 0.34, face: "focus" }, { from: 0.34, to: 0.66, face: "shout" }], marks: [{ t: 0.42, mark: "release" }],
};

// ───────────── Acolyte ─────────────

/** Muffled Blow: the bell held out at the foe, then drawn in under the cloak and opened in one wide arc. */
export const muffledBlow = blow({
  show: { x: -34, y: 74, hip: 6, chest: 9, twist: 0.9, head: -2, armN: 80, elbowN: 6, handN: 8, armF: -44, elbowF: 26 }, held: { x: -40, y: 80, hip: 6, chest: 11, twist: 1.1, armN: 82, elbowN: 4, handN: 8, armF: -50, elbowF: 22 },
  air: { chest: 12, twist: 1.2, armN: 78, elbowN: 122, handN: 50, armF: -48, elbowF: 26 },
  hit: { x: 56, y: 62, hip: 13, chest: 12, twist: -0.4, head: -2, armN: 108, elbowN: 8, handN: -8, armF: -62, elbowF: 28, heelN: 42 }, after: { x: 54, y: 60, hip: 12, chest: 10, twist: -0.9, armN: 130, elbowN: 16, handN: -24, armF: -58, elbowF: 32, heelN: 42 },
  leap: 0.28, land: 0.5, impact: 0.58, length: 1.06, to: 142,
});
/** Stolen Toll: the bell as high as the arm goes. It swings twice, and nothing is heard. */
const toll: Clip = {
  length: 1.08,
  keys: [
    { t: 0.14, x: -8, y: 12, hip: -2, chest: -8, twist: -0.4, head: -12, armN: 176, elbowN: 8, handN: -84, armF: -14, elbowF: 10, heelN: 10, ...PLANTED }, { t: 0.22, handN: -104 }, { t: 0.31, handN: -76 }, { t: 0.38, x: -12, y: 9, hip: -3, chest: -10, head: -14, armN: 180, elbowN: 9, handN: -102 },
    { t: 0.46, x: 40, y: 56, hip: 14, chest: 18, twist: 0.8, head: 2, armN: 110, elbowN: 8, handN: -6, armF: -50, elbowF: 30, heelN: 40, sharp: true }, { t: 0.7, x: 36, y: 52, hip: 12, chest: 16, armN: 112, elbowN: 12, handN: -12, heelN: 38 },
  ],
  marks: [{ t: 0.46, mark: "release" }],
};
/** Unmaking Chord: both arms open as wide as they go, and then together. */
const chord: Clip = {
  length: 1.3,
  keys: [
    { t: 0.18, x: -14, y: 16, hip: -5, chest: -16, twist: 0, head: -14, armN: -96, elbowN: 8, handN: -70, armF: 112, elbowF: 6, heelN: 4, ...PLANTED }, { t: 0.42, x: -18, y: 10, hip: -7, chest: -21, head: -18, armN: -106, elbowN: 8, handN: -76, armF: 122, elbowF: 6, ...PLANTED },
    { t: 0.48, footF: 104, liftF: 20 }, { t: 0.55, x: 56, y: 72, hip: 18, chest: 24, head: 4, armN: 84, elbowN: 24, handN: -6, armF: 86, elbowF: 22, heelN: 46, footF: 142, liftF: 0, sharp: true },
    { t: 0.86, x: 52, y: 70, hip: 17, chest: 22, armN: 86, elbowN: 28, handN: -8, armF: 88, elbowF: 26, heelN: 44, footF: 142, liftF: 0 }, { t: 1.0, footF: 112, liftF: 16 }, { t: 1.1, footF: 84, liftF: 0 },
  ],
  marks: [{ t: 0.55, mark: "step" }, { t: 0.56, mark: "release" }, { t: 1.1, mark: "step" }],
};
/** Hush: bent forwards, one finger where the mouth should be. Then the open hand. */
const hush: Clip = {
  length: 1,
  keys: [
    { t: 0.13, x: 14, y: 66, hip: 18, chest: 24, twist: 0.5, head: 4, armN: -70, elbowN: 36, handN: -40, armF: 88, elbowF: 128, heelN: 24, ...PLANTED }, { t: 0.32, x: 18, y: 70, hip: 20, chest: 27, head: 8, armN: -76, elbowN: 34, handN: -40, armF: 92, elbowF: 130, heelN: 28 },
    { t: 0.42, x: 36, y: 60, hip: 14, chest: 10, twist: -1.1, head: -4, armN: -80, elbowN: 30, handN: -40, armF: 112, elbowF: 4, heelN: 36, sharp: true }, { t: 0.66, x: 34, y: 58, hip: 13, chest: 9, twist: -1, armF: 110, elbowF: 8, heelN: 34, ...PLANTED },
  ],
  marks: [{ t: 0.42, mark: "release" }],
};
/** Wool and Wax: both arms around the own body, and the head goes down between the shoulders. */
const wool: Clip = {
  length: 1.02,
  keys: [
    { t: 0.16, x: -12, y: 100, hip: 22, chest: 38, twist: 0, head: 26, armN: 22, elbowN: 126, handN: 56, armF: 40, elbowF: 130, heelN: 34, ...PLANTED }, { t: 0.34, x: -12, y: 108, hip: 24, chest: 42, head: 30, armN: 24, elbowN: 130, handN: 60, armF: 42, elbowF: 134 },
    { t: 0.46, x: -8, y: 96, hip: 18, chest: 32, head: 18, breath: 1 }, { t: 0.7, x: -8, y: 70, hip: 10, chest: 16, head: 8, armN: 18, elbowN: 118, handN: 30, armF: 36, elbowF: 124, heelN: 20 },
  ],
  marks: [{ t: 0.42, mark: "release" }],
};

export const THIEF: Partial<Record<OwnClip, Clip>> = { "dirty-cut": dirtyCut, "smoke-pellet": pellet };
export const SMITH: Partial<Record<OwnClip, Clip>> = { "anvil-drop": anvil, "slag-plate": plate };
export const ACOLYTE: Partial<Record<OwnClip, Clip>> = { "stolen-toll": toll, "unmaking-chord": chord, hush, "wool-and-wax": wool };
