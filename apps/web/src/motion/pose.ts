import { clamp } from "./bend.ts";

// A pose is a list of numbers, and a clip is a list of poses with a time. Nothing here knows how anybody looks.

/**
 * Places are measured on the drawing grid, where a person is 610 units tall: x forwards, y down. Angles are in degrees.
 * Leaning forwards is positive. An arm that hangs straight down has 0, one that points forwards 90, one straight up 180.
 */
export const REST = {
  /** Where the hips are, seen from their place in a straight stance. A crouch has a positive y. */
  x: 0, y: 0,
  hip: 0, chest: 0,
  /** Shoulders turned: 1 brings the near shoulder forwards, -1 takes it back. */
  twist: 0,
  /** The head keeps this angle, whatever the body does. */
  head: 0,
  breath: 0,
  /** Near arm: from the shoulder, in the elbow, and the hand with its weapon. */
  armN: 0, elbowN: 0, handN: 0,
  armF: 0, elbowF: 0, handF: 0,
  /** Feet: where the ankle is when the foot is flat, how high it is lifted, and the heel up (positive) or the toes up. */
  footN: 0, liftN: 0, heelN: 0,
  footF: 0, liftF: 0, heelF: 0,
  /** Whether the far hand holds on to a weapon for two hands: before the near hand, or behind it if negative. 0 lets go. */
  grip: 1,
  // What only beasts have. beasts.ts says what each of them makes of it
  /** Front paws, like the feet above. */
  pawN: 0, riseN: 0, bendN: 0,
  pawF: 0, riseF: 0, bendF: 0,
  /** A neck that turns, and how much longer it is than at rest. */
  neck: 0, stretch: 0,
  /** Jaws and tongs: how far they are open, in degrees. */
  jaw: 0,
  /** Whoever draws a deep breath gets larger. */
  swell: 0,
  /** The grate before a fire: 0 is shut, 1 is up. */
  open: 0,
};
export type Channel = keyof typeof REST;
export type Pose = Record<Channel, number>;
export const CHANNELS = Object.keys(REST) as Channel[];

export type Face = "hurt" | "shout" | "joy" | "blink" | "focus";
/** What the rest of the game may want to know about: a sound, a hit, dust under a foot. A `graze` is a blow before the one that counts. */
export type Mark = "step" | "swing" | "graze" | "impact" | "release" | "leap" | "land";
/** Channels that a key leaves out go on as if it were not there. `sharp` keys may be reached and left at full speed, like a blow. */
export type Key = Partial<Pose> & { t: number; sharp?: true };
export interface Clip {
  length: number;
  loop?: true;
  /** Stays in its last pose instead of going back to the stance. */
  hold?: true;
  /** For steps: how fast the ground goes by, in units a second. */
  speed?: number;
  keys: readonly Key[];
  faces?: readonly { from: number; to: number; face: Face }[];
  marks?: readonly { t: number; mark: Mark }[];
  /** While the weapon draws a line in the air. */
  trail?: readonly [from: number, to: number];
}

interface Track { t: number[]; v: number[]; into: number[]; out: number[] }
export interface Compiled extends Clip { name: string; tracks: Record<Channel, Track> }

/**
 * Curves through all keys. They pass moving keys without stopping, rest at the turning points and never go beyond a key,
 * so what is written in a clip is what is seen.
 */
export function compile(name: string, clip: Clip, stance: Pose): Compiled {
  const tracks = {} as Record<Channel, Track>;
  for (const c of CHANNELS) {
    const keys = clip.keys.filter((k) => k[c] !== undefined).map((k) => ({ t: k.t, v: k[c]!, sharp: !!k.sharp }));
    // Whatever is not a circle begins and ends in the stance
    if (!clip.loop) { if (keys[0]?.t !== 0) keys.unshift({ t: 0, v: stance[c], sharp: false }); if (keys.at(-1)!.t < clip.length) keys.push({ t: clip.length, v: clip.hold ? keys.at(-1)!.v : stance[c], sharp: false }); }
    else { if (!keys.length) keys.push({ t: 0, v: stance[c], sharp: false }); if (keys.at(-1)!.t < clip.length) keys.push({ ...keys[0]!, t: clip.length }); }
    const n = keys.length, slope = (i: number) => (keys[i + 1]!.v - keys[i]!.v) / (keys[i + 1]!.t - keys[i]!.t || 1), into: number[] = [], out: number[] = [];
    for (let i = 0; i < n; i++) {
      const first = i === 0, last = i === n - 1, a = first ? (clip.loop && n > 1 ? slope(n - 2) : 0) : slope(i - 1), b = last ? (clip.loop && n > 1 ? slope(0) : 0) : slope(i);
      const even = a * b <= 0 ? 0 : (2 * a * b) / (a + b);
      into.push(keys[i]!.sharp ? a : even); out.push(keys[i]!.sharp ? b : even);
    }
    tracks[c] = { t: keys.map((k) => k.t), v: keys.map((k) => k.v), into, out };
  }
  return { ...clip, name, tracks };
}

export const timeIn = (clip: Clip, t: number) => (clip.loop ? ((t % clip.length) + clip.length) % clip.length : clamp(t, 0, clip.length));
export function sample(clip: Compiled, time: number, into: Pose = { ...REST }): Pose {
  const now = timeIn(clip, time);
  for (const c of CHANNELS) {
    const { t, v, into: a, out } = clip.tracks[c];
    let i = 0;
    while (i < t.length - 2 && now >= t[i + 1]!) i++;
    if (t.length < 2) { into[c] = v[0]!; continue; }
    const h = t[i + 1]! - t[i]! || 1, s = clamp((now - t[i]!) / h, 0, 1), s2 = s * s, s3 = s2 * s;
    into[c] = (2 * s3 - 3 * s2 + 1) * v[i]! + (s3 - 2 * s2 + s) * h * out[i]! + (3 * s2 - 2 * s3) * v[i + 1]! + (s3 - s2) * h * a[i + 1]!;
  }
  return into;
}
export const faceAt = (clip: Clip, time: number): Face | null => { const t = timeIn(clip, time); return clip.faces?.find((f) => t >= f.from && t < f.to)?.face ?? null; };
