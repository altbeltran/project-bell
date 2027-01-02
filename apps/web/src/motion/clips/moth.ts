import type { Clip, Key } from "../pose.ts";
import type { ClipName, OwnClip } from "./shared.ts";

// The cinder moth. It never stands: between its movements the wings keep beating. `arm` lifts the wings and `elbow` closes
// them, so every attack has an outline of its own: wings thrown up, spread flat, shut like a cocoon, or one up and one down.

const inOrder = (keys: Key[]): Key[] => keys.sort((a, b) => a.t - b.t);
const wings = (raise: number, fold: number, far = raise, farFold = fold) => ({ armN: raise, elbowN: fold, armF: far, elbowF: farFold });
/** `n` beats from `from` on. Down quickly and wide open, up slowly and half closed, and the body goes the other way. */
const beats = (from: number, n: number, long: number, { up = 26, down = -30, lift = 7, y = 0 } = {}): Key[] => Array.from({ length: n }, (_, i) => from + i * long).flatMap((t): Key[] => [
  { t, ...wings(up, 26), y: y + lift }, { t: t + long * 0.2, ...wings((up + down) / 2, 4) }, { t: t + long * 0.42, ...wings(down, 14), y: y - lift }, { t: t + long * 0.72, ...wings((up + down) / 2 + 4, 46) },
]);

const B = 0.36;
const idle: Clip = {
  length: B * 6, loop: true,
  // Beats of its own height, and slowly up and down and around
  keys: inOrder([...beats(0, 6, B).map((k) => (k.y === undefined ? k : { ...k, y: k.y + Math.sin((k.t / (B * 6)) * Math.PI * 2) * 9 })), { t: 0, x: 0, hip: 0, chest: 0, head: 0, footN: 0 }, { t: B * 1.5, x: 6, hip: 3, chest: 8, head: -3 }, { t: B * 3, x: 0, footN: 8 }, { t: B * 4.5, x: -6, hip: -3, chest: -6, head: 3 }]),
};
const flight = (length: number, speed: number, hip: number, n: number): Clip => ({ length, loop: true, speed, keys: inOrder([...beats(0, n, length / n, { up: 34, down: -24, lift: 10 }), { t: 0, hip, chest: -26, head: hip * 0.5, footN: -34 }, { t: length / 2, hip: hip + 4, chest: -34 }]) });

const dash: Clip = {
  length: 0.36, hold: true,
  keys: [
    { t: 0.08, x: -30, y: -26, hip: -14, chest: 14, ...wings(46, 20) }, { t: 0.12, x: -10, y: -20, hip: 10, ...wings(-20, 6), sharp: true }, { t: 0.22, x: 16, y: 12, hip: 40, chest: -36, head: 20, footN: -30, ...wings(40, 58) },
    { t: 0.34, x: -10, y: -14, hip: -12, chest: 20, head: 0, footN: 30, ...wings(20, 10), sharp: true }, { t: 0.36, x: -14 },
  ],
  marks: [{ t: 0.1, mark: "leap" }, { t: 0.34, mark: "land" }],
};
const jump: Clip = {
  length: 0.62,
  keys: [
    { t: 0.1, x: 10, y: 14, hip: 4, ...wings(34, 20) }, { t: 0.16, y: -10, hip: -18, ...wings(-34, 4), sharp: true }, { t: 0.28, x: -6, y: -46, hip: -22, chest: 30, footN: 40, ...wings(34, 40) }, { t: 0.4, y: -18, hip: -8, chest: 8, footN: 8, ...wings(-26, 6) }, { t: 0.5, y: 4, hip: 0, ...wings(18, 30) },
  ],
  marks: [{ t: 0.14, mark: "leap" }, { t: 0.4, mark: "land" }],
};

/** Wingbeat: high up with all wings thrown back over the body, then down on the foe, and the wings come down like two hands. */
const strike: Clip = {
  length: 1.06,
  keys: [
    { t: 0.06, y: 12, ...wings(-26, 8) }, { t: 0.17, x: -34, y: -58, hip: -26, chest: 26, head: -8, footN: 44, ...wings(66, 34) }, { t: 0.29, x: -40, y: -66, hip: -30, chest: 32, head: -10, footN: 50, ...wings(74, 38) },
    { t: 0.37, x: 0, y: -20, hip: 26, chest: -20, head: 14, footN: 10, ...wings(64, 60) }, { t: 0.5, x: 6, y: 20, hip: 6, chest: -10, head: 8, footN: 62, ...wings(72, 24), sharp: true },
    { t: 0.57, x: 40, y: 34, hip: 16, chest: 26, head: 12, footN: 76, ...wings(-46, 2), sharp: true }, { t: 0.68, x: 38, y: 26, hip: 14, ...wings(-52, 12), footN: 70 },
    { t: 0.78, x: 30, y: 10, hip: 4, ...wings(24, 44), footN: 30 }, { t: 0.9, y: -4, ...wings(-22, 6) },
  ],
  faces: [{ from: 0.62, to: 0.72, face: "blink" }], marks: [{ t: 0.33, mark: "leap" }, { t: 0.5, mark: "land" }, { t: 0.51, mark: "swing" }, { t: 0.57, mark: "impact" }],
};
/** Ember Dust: upright, both pairs spread flat like a banner, and the dust is shaken out of them. */
const dust: Clip = {
  length: 1.2,
  keys: [
    { t: 0.07, y: 8, ...wings(22, 30) }, { t: 0.18, x: -12, y: -44, hip: -4, chest: -20, head: -6, footN: -16, ...wings(-46, 0, -54, 0) }, { t: 0.36, x: -14, y: -50, hip: -5, chest: -24, head: -8, footN: -18, ...wings(-50, 0, -58, 0) },
    // It trembles so quickly that it cannot be counted
    ...Array.from({ length: 9 }, (_, i): Key => ({ t: 0.42 + i * 0.045, ...wings(i % 2 ? -54 : -38, i % 2 ? 4 : 34, i % 2 ? -62 : -46, i % 2 ? 4 : 34), x: i % 2 ? 14 : 8 })),
    { t: 0.5, hip: -4, chest: 10, head: 10 }, { t: 0.78, y: -30, hip: -6, chest: 6 }, { t: 0.92, y: 6, x: 0, ...wings(18, 30) }, { t: 1.06, ...wings(-18, 8) },
  ],
  marks: [{ t: 0.5, mark: "release" }],
};
/** Flashover: shut like a cocoon until it glows through, and then everything opens at once. */
const flash: Clip = {
  length: 1.34,
  keys: [
    { t: 0.06, y: -8, ...wings(-22, 0) }, { t: 0.2, y: 26, hip: 8, chest: 30, head: 30, footN: 46, ...wings(-122, 40) }, { t: 0.32, x: -3, y: 30, hip: 9, chest: 34, head: 34, footN: 50, ...wings(-130, 46) },
    ...Array.from({ length: 6 }, (_, i): Key => ({ t: 0.36 + i * 0.03, x: i % 2 ? 4 : -4 })), { t: 0.52, x: 0, y: 34, chest: 36, head: 36, ...wings(-133, 50) },
    { t: 0.59, x: 10, y: -30, hip: -14, chest: -34, head: -16, footN: -30, ...wings(-30, 0), sharp: true }, { t: 0.78, x: 8, y: -36, hip: -16, chest: -30, head: -14, footN: -26, ...wings(-36, 4) },
    { t: 0.92, y: -10, hip: -4, chest: 0, head: 0, footN: 0, ...wings(24, 40) }, { t: 1.08, ...wings(-22, 6), y: -14 }, { t: 1.22, ...wings(12, 26) },
  ],
  faces: [{ from: 0.18, to: 0.58, face: "blink" }], marks: [{ t: 0.59, mark: "release" }],
};
/** Flutter: tipped on its side, one pair up and one pair down, and nobody can say where it will be next. */
const flutter: Clip = {
  length: 1.1,
  keys: [
    { t: 0.12, x: -14, y: 8, hip: 40, chest: 16, head: 22, ...wings(60, 10, -52, 10) }, { t: 0.27, x: -18, y: 12, hip: 46, head: 26, ...wings(66, 12, -58, 12) },
    { t: 0.38, x: -86, y: -52, hip: -30, head: -14, ...wings(-40, 8, 48, 20) }, { t: 0.5, x: -20, y: -74, hip: 18, head: 8, ...wings(44, 40, 30, 50) }, { t: 0.62, x: 52, y: -30, hip: 36, head: 18, ...wings(-34, 6, -20, 6) },
    { t: 0.74, x: 14, y: 18, hip: -16, head: -8, ...wings(40, 46) }, { t: 0.88, x: -10, y: -10, hip: 4, ...wings(-26, 6) }, { t: 1, ...wings(14, 28) },
  ],
  marks: [{ t: 0.32, mark: "release" }],
};

const hit: Clip = { length: 0.56, keys: [{ t: 0.06, x: -44, y: -8, hip: -34, chest: 40, head: -28, footN: 60, ...wings(-50, 30, 40, 30), sharp: true }, { t: 0.18, x: -58, y: 14, hip: -10, ...wings(36, 50) }, { t: 0.32, x: -26, y: 6, hip: 8, head: 6, ...wings(-28, 6) }, { t: 0.44, ...wings(16, 30) }], faces: [{ from: 0, to: 0.3, face: "hurt" }] };
const heavy: Clip = {
  length: 0.94,
  keys: [
    { t: 0.06, x: -60, y: -20, hip: -60, chest: 60, head: -40, footN: 70, ...wings(-60, 40, 60, 40), sharp: true }, { t: 0.2, x: -140, y: 30, hip: -130, ...wings(30, 66, -30, 66) }, { t: 0.36, x: -160, y: 92, hip: -40, chest: 20, head: 10, ...wings(-40, 10) },
    { t: 0.5, x: -140, y: 70, hip: 6, footN: 20, ...wings(44, 44) }, { t: 0.62, x: -90, y: 20, ...wings(-36, 4) }, { t: 0.76, x: -30, y: 4, ...wings(30, 40) }, { t: 0.86, x: 0, ...wings(-16, 10) },
  ],
  faces: [{ from: 0, to: 0.44, face: "hurt" }],
};
/** Wings shut before the body, like two shields. */
export const MOTH_GUARD = { x: -16, y: 10, hip: -8, chest: 34, head: 14, footN: 30, ...wings(42, 62) } as const;
const block: Clip = { length: 1.6, loop: true, keys: [{ t: 0, ...MOTH_GUARD }, { t: 0.8, y: 0, elbowN: 56, elbowF: 56 }] };
const brace: Clip = { length: 0.36, keys: [{ t: 0.05, x: -46, y: 16, hip: -20, ...wings(50, 72), sharp: true }, { t: 0.14, x: -50 }], faces: [{ from: 0, to: 0.2, face: "hurt" }] };
const charge: Clip = { length: 0.36, loop: true, keys: [{ t: 0, x: 0, y: -14, hip: -14, chest: 36, head: 10, footN: 30, ...wings(40, 40) }, { t: 0.09, ...wings(28, 20) }, { t: 0.18, y: -17, ...wings(42, 44) }, { t: 0.27, ...wings(26, 18) }] };
const dodge: Clip = {
  length: 0.86,
  keys: [{ t: 0.08, y: 16, ...wings(40, 30) }, { t: 0.15, x: -50, y: -30, hip: -28, ...wings(-44, 0), sharp: true }, { t: 0.3, x: -170, y: -80, hip: -16, chest: 30, footN: 30, ...wings(44, 46) }, { t: 0.44, x: -186, y: -70, hip: 4, ...wings(-30, 4) }, { t: 0.58, x: -120, y: -30, hip: 16, ...wings(34, 40) }, { t: 0.72, x: -30, y: -4, hip: 4, ...wings(-24, 6) }],
  marks: [{ t: 0.14, mark: "leap" }, { t: 0.4, mark: "land" }],
};
const cast = (slow: number): Clip => ({ length: slow, keys: [{ t: 0.24 * slow, x: -20, y: -24, hip: -20, chest: 30, ...wings(56, 30) }, { t: 0.36 * slow, x: -24, ...wings(60, 34) }, { t: 0.44 * slow, x: 20, y: 8, hip: 10, chest: -10, ...wings(-40, 0), sharp: true }, { t: 0.7 * slow, x: 14, ...wings(-34, 10) }], marks: [{ t: 0.44 * slow, mark: "release" }] });
const victory: Clip = { length: 0.98, hold: true, keys: [{ t: 0.12, y: 14, ...wings(40, 30) }, { t: 0.26, y: -40, x: 40, hip: 20, ...wings(-40, 0) }, { t: 0.44, y: -96, x: 0, hip: -30, ...wings(48, 40) }, { t: 0.62, y: -70, x: -40, hip: -6, ...wings(-36, 0) }, { t: 0.8, y: -50, x: 0, hip: -10, ...wings(30, 30) }, { t: 0.98, y: -56, ...wings(-18, 0) }] };
/** The wings fold, and it falls like a leaf. */
const defeat: Clip = {
  length: 0.9, hold: true,
  keys: [
    { t: 0.07, x: -40, y: -30, hip: -40, chest: 50, head: -30, footN: 60, ...wings(-56, 40, 56, 40), sharp: true }, { t: 0.24, x: -80, y: 6, hip: -52, ...wings(40, 60, -20, 50) }, { t: 0.4, x: -30, y: 60, hip: 24, chest: 10, head: 20, ...wings(-20, 40, 34, 50) },
    { t: 0.56, x: -44, y: 122, hip: 6, chest: -30, head: 40, footN: 60, ...wings(-40, 10, -48, 10), sharp: true }, { t: 0.66, y: 114, head: 34, ...wings(-58, 16, -64, 16) }, { t: 0.8, y: 122, hip: 8, head: 58, ...wings(-76, 8, -84, 8) }, { t: 0.9, y: 122 },
  ],
  faces: [{ from: 0, to: 99, face: "hurt" }], marks: [{ t: 0.56, mark: "land" }],
};

export const MOTH_MOVES: Record<ClipName, Clip> & Partial<Record<OwnClip, Clip>> = {
  idle, walk: flight(0.88, 260, 10, 2), run: flight(0.56, 900, 26, 2), dash, jump, strike, special: { ...strike }, cast: cast(1), "cast-heavy": cast(1.5), seal: cast(0.9), dodge, hit, "hit-heavy": heavy, block, brace, charge, victory, defeat, "ember-dust": dust, flashover: flash, flutter,
};
