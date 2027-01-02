import { KILN_STANCE } from "../beasts.ts";
import type { Clip, Key } from "../pose.ts";
import type { ClipName, OwnClip } from "./shared.ts";

// The Kiln Mother. She is slow, and everything she does is announced: tongs high and open, the ladle in her own fire, the
// ladle over her head, a deep breath, and both arms thrown wide before the grate goes up.

const HOME = KILN_STANCE, tremble = (from: number, n: number, by: number, x = 0): Key[] => Array.from({ length: n }, (_, i) => ({ t: from + i * 0.034, x: x + (i % 2 ? by : -by) }));
const inOrder = (keys: Key[]): Key[] => keys.sort((a, b) => a.t - b.t);

const idle: Clip = {
  length: 3.6, loop: true,
  keys: [
    { t: 0, swell: -0.1, chest: -1, head: 1, armN: HOME.armN, elbowN: HOME.elbowN, handN: HOME.handN, armF: HOME.armF, elbowF: HOME.elbowF, handF: HOME.handF, jaw: HOME.jaw, open: 0 }, { t: 0.7, jaw: 22 }, { t: 0.9, jaw: 6, armF: -17, elbowF: 82 }, { t: 1.1, jaw: 16 },
    { t: 1.8, swell: 0.28, chest: 1.6, head: -2, armN: -24, elbowN: 101, handN: 38, open: 0.1 }, { t: 2.7, armF: -22, elbowF: 88, handF: -56 },
  ],
};
/** She rocks from one side to the other to get anywhere. */
const waddle = (length: number, by: number): Clip => ({ length, loop: true, keys: [{ t: 0, y: 0, chest: -by, head: by }, { t: length * 0.25, y: -8 }, { t: length * 0.5, y: 0, chest: by, head: -by }, { t: length * 0.75, y: -8 }], marks: [{ t: 0.02, mark: "step" }, { t: length / 2, mark: "step" }] });
const dash: Clip = { length: 0.44, hold: true, keys: [{ t: 0.12, y: 54, chest: -5 }, { t: 0.18, y: 0, chest: 8, sharp: true }, { t: 0.29, y: -54, chest: 6 }, { t: 0.4, y: 40, chest: -3, sharp: true }, { t: 0.44, y: 46 }], marks: [{ t: 0.18, mark: "leap" }, { t: 0.4, mark: "land" }] };
const jump: Clip = { length: 0.78, keys: [{ t: 0.14, y: 50, chest: 5 }, { t: 0.2, y: 0, chest: -5, sharp: true }, { t: 0.33, y: -56, chest: -6 }, { t: 0.48, y: 52, chest: 4, sharp: true }, { t: 0.6, y: 10, chest: -2 }], marks: [{ t: 0.2, mark: "leap" }, { t: 0.48, mark: "land" }] };

/** Tongs: high over her shoulder and wide open. They shut on whatever they reach. */
const strike: Clip = {
  length: 1.5,
  keys: [
    { t: 0.12, y: 26, chest: 4, jaw: 6 }, { t: 0.3, x: -14, y: 8, chest: -11, swell: 0.3, head: -8, armN: 176, elbowN: 34, handN: -22, jaw: 74, armF: -40, elbowF: 60 }, { t: 0.46, x: -16, y: 20, chest: -13, head: -9, armN: 184, elbowN: 38, handN: -18, jaw: 84, armF: -44 },
    { t: 0.52, y: 0, chest: 2, sharp: true }, { t: 0.61, y: -62, chest: 6, armN: 176, elbowN: 30, handN: -20, jaw: 80 }, { t: 0.71, x: 0, y: 34, chest: 2, armN: 158, elbowN: 24, handN: -26, sharp: true },
    { t: 0.78, x: 14, y: 50, chest: 17, swell: -0.2, head: 12, armN: 92, elbowN: 4, handN: -14, jaw: 2, armF: -50, sharp: true }, { t: 0.92, x: 14, y: 40, chest: 16, armN: 88, elbowN: 8, handN: -10, jaw: 4 }, { t: 1.06, x: 6, y: 16, chest: 6, armN: 60, elbowN: 60, handN: 10 },
  ],
  faces: [{ from: 0.3, to: 0.5, face: "focus" }, { from: 0.6, to: 1, face: "shout" }], marks: [{ t: 0.52, mark: "leap" }, { t: 0.71, mark: "land" }, { t: 0.73, mark: "swing" }, { t: 0.78, mark: "impact" }],
};
/** Raking Coals: the ladle goes deep into her own fire, and comes out full. */
const coals: Clip = {
  length: 1.5,
  keys: [
    { t: 0.12, armF: 46, elbowF: 56, handF: -20, open: 0.3 }, { t: 0.2, armF: -4, elbowF: 58, handF: -8 }, { t: 0.28, x: -4, y: 30, chest: 11, head: 20, armF: -40, elbowF: 28, handF: 14, open: 1, armN: -50, elbowN: 78, handN: 78, swell: 0.1, jaw: 6 }, { t: 0.44, x: -6, y: 36, chest: 13, head: 23, armF: -46, elbowF: 30, handF: 8, open: 1, armN: -58 },
    { t: 0.52, y: 10, chest: 0, head: 6, armF: 4, elbowF: 30, handF: 0, sharp: true }, { t: 0.6, x: 10, y: 4, chest: -6, head: -6, armF: 86, elbowF: 18, handF: 16, open: 0.6, swell: -0.2, sharp: true }, { t: 0.72, x: 10, chest: -8, armF: 120, elbowF: 26, handF: 26 }, { t: 0.9, x: 6, y: 6, chest: -5, armF: 112, elbowF: 30, handF: 20, open: 0.2 }, { t: 1.14, armF: 20, elbowF: 70, handF: -40, open: 0, armN: -30 },
  ],
  faces: [{ from: 0.5, to: 0.86, face: "shout" }], marks: [{ t: 0.56, mark: "release" }],
};
/** Glaze: the ladle over her bowed head. What runs down from it hardens before the next blow. */
const glaze: Clip = {
  length: 1.5,
  keys: [
    { t: 0.1, y: 20, armF: 30, elbowF: 40, handF: -10 }, { t: 0.3, y: 0, chest: -2, head: 14, armF: 158, elbowF: 12, handF: 72, armN: 16, elbowN: 112, handN: -32, jaw: 4 }, { t: 0.42, chest: -2, head: 17, armF: 160, elbowF: 13, handF: 80, armN: 18, elbowN: 114, handN: -34 },
    { t: 0.56, y: 16, head: 20, armF: 162, elbowF: 15, handF: 97, swell: 0.2 }, { t: 0.92, y: 20, chest: 0, head: 18, armF: 161, elbowF: 16, handF: 103, swell: 0.3, armN: 18, elbowN: 114, handN: -34 }, { t: 1.16, y: 0, swell: 0.5, chest: -3, head: -4, armF: 60, elbowF: 70, handF: -10 },
  ],
  faces: [{ from: 0.26, to: 1, face: "blink" }], marks: [{ t: 0.5, mark: "release" }],
};
/** Draw Breath: everything goes in. It lasts until she opens the kiln, or until somebody stops her. */
const INHALE = { chest: -8, swell: 1, head: -16, armN: -66, elbowN: 30, handN: -20, armF: 52, elbowF: 54, handF: -20, jaw: 40, open: 0 } as const;
const charge: Clip = { length: 0.44, loop: true, keys: [{ t: 0, x: -5, y: 0, ...INHALE }, { t: 0.11, x: -1, swell: 1.08 }, { t: 0.22, x: -6, swell: 1, jaw: 48, armN: -69, armF: 55 }, { t: 0.33, x: -2, swell: 1.08 }] };
/** Open the Kiln: both arms thrown up and wide, one moment of silence, and the grate goes up. */
const open: Clip = {
  length: 2.1,
  keys: inOrder([
    { t: 0.2, x: -14, y: 0, chest: -14, swell: 1.3, head: -26, armN: -150, elbowN: 26, handN: 10, armF: 142, elbowF: 18, handF: 16, jaw: 60, open: 0 }, ...tremble(0.26, 9, 4, -16), { t: 0.6, x: -18, y: 0, chest: -16, swell: 1.4, head: -28, armN: -157, elbowN: 28, handN: 10, armF: 148, elbowF: 20, handF: 16, jaw: 64, open: 0 },
    { t: 0.7, x: 16, y: 46, chest: 15, swell: -0.7, head: 12, armN: -72, elbowN: 10, handN: 10, armF: 58, elbowF: 10, handF: 10, jaw: 40, open: 1, sharp: true }, ...tremble(0.76, 12, 4, 16), { t: 1.3, x: 14, y: 44, chest: 14, swell: -0.8, head: 10, armN: -66, elbowN: 14, handN: 6, armF: 52, elbowF: 14, open: 1, jaw: 30 }, { t: 1.48, armN: -44, elbowN: 70, handN: 60 },
    { t: 1.66, x: 0, y: 26, chest: 6, swell: -0.5, head: 14, armN: -14, elbowN: 70, handN: 44, armF: 10, elbowF: 60, handF: 20, open: 0.4, jaw: 14 },
  ]),
  faces: [{ from: 0.66, to: 1.4, face: "shout" }], marks: [{ t: 0.7, mark: "release" }],
};

const hit: Clip = { length: 0.56, keys: [{ t: 0.06, x: -10, y: 14, chest: -9, head: -14, swell: -0.2, armN: -40, armF: 10, open: 0.3, sharp: true }, { t: 0.2, x: 0, y: 6, chest: 4, head: 6 }, { t: 0.36, chest: -1.5, open: 0 }], faces: [{ from: 0, to: 0.26, face: "hurt" }] };
const heavy: Clip = {
  length: 1.1,
  keys: inOrder([{ t: 0.07, x: -30, y: 0, chest: -19, head: -30, swell: -0.5, armN: 60, elbowN: 40, handN: 0, armF: 90, elbowF: 20, handF: 0, jaw: 60, open: 0.8, sharp: true }, { t: 0.24, y: -14, x: -44, chest: -15 }, { t: 0.36, x: -44, y: 60, chest: 10, head: 18, armN: -10, elbowN: 80, handN: 30, armF: 0, elbowF: 70, handF: 10, sharp: true }, { t: 0.56, y: 30, x: -40, chest: 5, head: 14, open: 0.2 }, { t: 0.8, x: -10, y: 8, chest: -2, head: 0 }]),
  faces: [{ from: 0, to: 0.5, face: "hurt" }], marks: [{ t: 0.36, mark: "land" }],
};
/** Both arms before the fire. */
export const KILN_GUARD = { y: 14, chest: 5, head: 8, armN: 8, elbowN: 84, handN: 30, armF: -34, elbowF: 74, handF: 30, jaw: 4 } as const;
const block: Clip = { length: 2, loop: true, keys: [{ t: 0, ...KILN_GUARD, swell: 0 }, { t: 1, swell: 0.3, y: 10 }] };
const cast = (slow: number): Clip => ({ ...coals, length: coals.length * slow, keys: coals.keys.map((k) => ({ ...k, t: k.t * slow })), faces: [], marks: [{ t: 0.56 * slow, mark: "release" }] });
const victory: Clip = { length: 1.1, hold: true, keys: [{ t: 0.2, y: 40, chest: 6 }, { t: 0.5, y: 0, chest: -7, swell: 0.7, head: -16, armN: 168, elbowN: 16, handN: -10, armF: 158, elbowF: 14, handF: -8, jaw: 50, open: 0.8 }, { t: 1.1, chest: -5, swell: 0.5, head: -12, jaw: 20, open: 0.5 }], faces: [{ from: 0.4, to: 99, face: "shout" }] };
/** Clay that breaks: she shakes, tips back, and comes down on herself. The grate stays open, and the fire goes out. */
const defeat: Clip = {
  length: 1.5, hold: true,
  keys: inOrder([
    { t: 0.08, x: -16, chest: -10, head: -22, armN: 70, elbowN: 30, armF: 96, elbowF: 20, jaw: 60, open: 0.6, sharp: true }, ...tremble(0.12, 16, 6, -10), { t: 0.6, y: 0, chest: -13, head: -26, armN: 84, armF: 104, x: -10 },
    { t: 0.86, x: 0, y: 166, chest: 9, swell: -0.5, head: 40, armN: -8, elbowN: 24, handN: 70, armF: 8, elbowF: 18, handF: 62, jaw: 8, open: 0.7, sharp: true }, { t: 0.98, y: 150, head: 34 }, { t: 1.1, y: 176, head: 42, open: 0 }, { t: 1.5, y: 182, open: -0.9 },
  ]),
  faces: [{ from: 0, to: 99, face: "hurt" }], marks: [{ t: 0.86, mark: "land" }],
};

export const KILN_MOVES: Record<ClipName, Clip> & Partial<Record<OwnClip, Clip>> = {
  idle, walk: waddle(1.4, 3), run: waddle(0.8, 5), dash, jump, strike, special: strike, cast: cast(1), "cast-heavy": cast(1.4), seal: { ...glaze }, dodge: { length: 0.9, keys: [{ t: 0.12, y: 44 }, { t: 0.3, x: -90, y: -40, chest: -6 }, { t: 0.46, x: -150, y: 44, chest: 4, sharp: true }, { t: 0.6, x: -120, y: -10 }, { t: 0.76, x: 0, y: 30, sharp: true }], marks: [{ t: 0.14, mark: "leap" }, { t: 0.46, mark: "land" }] },
  hit, "hit-heavy": heavy, block, brace: { length: 0.4, keys: [{ t: 0.05, x: -12, y: 26, chest: -2, head: 12, sharp: true }, { t: 0.18, x: -8, y: 20 }], faces: [{ from: 0, to: 0.2, face: "blink" }] }, charge, victory, defeat, "raking-coals": coals, glaze, "open-the-kiln": open,
};
