import type { Tool } from "../../art/rig.ts";
import { compile } from "../pose.ts";
import type { Clip, Compiled, Key, Pose } from "../pose.ts";
import { backhand, bothPalms, chop, cleave, gust, lowHigh, oneAfterOther, roundhouse, scissors, thrust, twoCuts, twoStabs, upswing } from "./blows.ts";
import { ACOLYTE, SMITH, THIEF, hammerSwing, muffledBlow, quickStab } from "./foes.ts";
import { BLOCK, READY, SHARED, STANCE } from "./shared.ts";
import type { BlowClip, ClipName, MirrorClip, OwnClip, RoofClip, SceneClip, SkillClip } from "./shared.ts";
import { SKILL_CLIPS } from "./skills.ts";
import { SCENES } from "./ultimates.ts";

// How people fight with what they hold. A style is a stance, a blow of its own, and a few numbers that fit the shared
// movements to the weapon. Legs and trunk come from shared.ts, so everybody lands and falls by the same rules.

export type StyleName = "sword" | "knife" | "twin" | "fists" | "staff" | "fan" | "palm" | "thief" | "maul" | "bell";
export const STYLE_OF: Record<Tool, StyleName> = {
  edge: "sword", katana: "sword", "short-sword": "knife", kunai: "knife", "twin-blades": "twin", warden: "fists", none: "fists",
  staff: "staff", cane: "staff", veil: "fan", weaver: "palm", dagger: "thief", hammer: "maul", "mute-bell": "bell",
};

type Arms = Pick<Pose, "armN" | "elbowN" | "handN" | "armF" | "elbowF"> & Partial<Pose>;
export interface Style {
  stance: Arms;
  /** How far the foe is when the blow lands, on the drawing grid, from ankle to middle. */
  reach: number;
  /** The weapon points elsewhere than a sword in the same hand: so much is added to every turn of the hand. Null for empty hands, which never turn. */
  turn: number | null;
  /** A blow with a leap in it is shown before it crosses the field, as foes do. All others run up first. */
  strike: Clip;
  /** The next two blows with the same weapon. The third one is followed by the first again. */
  more?: readonly [second: Clip, third: Clip];
  /** For actions that only these foes have. */
  own?: Partial<Record<OwnClip, Clip>>;
  /** Where the hands belong while the guard is up. */
  block?: Partial<Pose>;
  /** Movements during which the near arm stays as it is in the stance, because the weapon is too heavy to swing. */
  steady?: readonly ClipName[];
  /** Changes to the shared movements. */
  change?: Partial<Record<ClipName, (key: Key) => Partial<Pose>>>;
}
const steps = (clip: Clip): Clip => ({ ...clip, keys: [...clip.keys].sort((a, b) => a.t - b.t) });
/** What the legs do in a blow: back on the heel, one long step, and home again. `at` is when the front foot lands. */
const lunge = (at: number, to: number, home: number, x = 62): Key[] => [
  { t: at - 0.12, x: -44, y: 62, heelN: 0, footF: 84, liftF: 0, heelF: 0 }, { t: at - 0.06, footF: 84 + (to - 84) * 0.5, liftF: 22, heelF: -8 }, { t: at, footF: to, liftF: 0, heelF: 0, sharp: true },
  { t: at + 0.04, x, y: 54, heelN: 42 }, { t: home - 0.2, x: x - 4, y: 53, heelN: 42, footF: to, liftF: 0 }, { t: home - 0.08, footF: 84 + (to - 84) * 0.45, liftF: 16 }, { t: home, footF: 84, liftF: 0 },
];

/** Straight from the hip to the target, and back before anybody can take hold of the hand. */
const stab: Clip = steps({
  length: 0.74,
  keys: [
    ...lunge(0.27, 164, 0.62, 78),
    { t: 0.15, hip: -2, chest: -4, twist: -1, head: 5, armN: -62, elbowN: 118, handN: -12, armF: 84, elbowF: 34 },
    { t: 0.21, twist: -1.1, armN: -66, elbowN: 122 },
    { t: 0.3, hip: 17, chest: 15, twist: 1.2, head: 0, armN: 118, elbowN: 4, handN: -18, armF: -50, elbowF: 70, sharp: true },
    { t: 0.42, hip: 17, chest: 15, twist: 1.2, armN: 118, elbowN: 5, handN: -18, armF: -52, elbowF: 72 },
    { t: 0.54, armN: 30, elbowN: 92, handN: -4, twist: 0.2 },
  ],
  faces: [{ from: 0.04, to: 0.24, face: "focus" }, { from: 0.24, to: 0.46, face: "shout" }],
  marks: [{ t: 0.24, mark: "swing" }, { t: 0.27, mark: "step" }, { t: 0.3, mark: "impact" }, { t: 0.62, mark: "step" }],
});

/** One, two: the front hand measures the distance, the back hand arrives with the hips behind it. */
const punch = (open: boolean): Clip => steps({
  length: 0.8,
  keys: [
    ...lunge(0.31, 150, 0.68, 70),
    { t: 0.1, twist: 0.1, armF: 34, elbowF: 104 }, { t: 0.17, twist: -0.9, hip: 4, chest: 6, armF: 98, elbowF: 8, armN: -50, elbowN: 118, sharp: true },
    { t: 0.24, twist: -1.2, hip: 1, chest: -2, head: 4, armF: 78, elbowF: 40, armN: -62, elbowN: 120 },
    { t: 0.35, twist: 1.3, hip: 16, chest: 16, head: 0, armF: -30, elbowF: 112, armN: 120, elbowN: 3, sharp: true },
    { t: 0.48, twist: 1.3, hip: 16, chest: 15, armF: -32, elbowF: 112, armN: 119, elbowN: open ? 6 : 4 },
    { t: 0.62, armN: 10, elbowN: 108, armF: 40, elbowF: 84 },
  ],
  faces: [{ from: 0.04, to: 0.28, face: "focus" }, { from: 0.28, to: 0.5, face: "shout" }],
  marks: [{ t: 0.29, mark: "swing" }, { t: 0.31, mark: "step" }, { t: 0.35, mark: "impact" }, { t: 0.68, mark: "step" }],
});

/** Up over the head and down with the whole body. `slow` for whatever has a heavy end. */
const smash = (slow: number, turn: number, grip: number): Clip => {
  const t = (s: number) => s * slow;
  return steps({
    length: t(0.9),
    keys: [
      ...lunge(t(0.33), 146, t(0.78), 60),
      { t: t(0.12), hip: 0, chest: -4, twist: -0.7, head: 2, armN: 92, elbowN: 78, handN: -20 + turn, grip },
      { t: t(0.24), hip: -4, chest: -14, twist: -1, head: -4, armN: 148, elbowN: 62, handN: -28 + turn },
      { t: t(0.38), hip: 17, chest: 26, twist: 0.9, head: 6, armN: 100, elbowN: 12, handN: -50 + turn, sharp: true },
      { t: t(0.43), y: 70, chest: 30, armN: 94, elbowN: 10, handN: -50 + turn }, { t: t(0.56), hip: 16, chest: 27, armN: 92, elbowN: 14, handN: -48 + turn, grip },
      { t: t(0.72), armN: 20, elbowN: 84 },
    ],
    faces: [{ from: t(0.06), to: t(0.28), face: "focus" }, { from: t(0.28), to: t(0.58), face: "shout" }],
    marks: [{ t: t(0.29), mark: "swing" }, { t: t(0.33), mark: "step" }, { t: t(0.38), mark: "impact" }, { t: t(0.78), mark: "step" }],
    trail: [t(0.28), t(0.44)],
  });
};

/** Both knives at once, on two lines that cross. */
const cross: Clip = {
  ...SHARED.strike,
  keys: ([
    ...SHARED.strike.keys.map((k) => Object.fromEntries(Object.entries(k).filter(([c]) => c !== "armF" && c !== "elbowF")) as Key),
    { t: 0.13, armF: 130, elbowF: 60, handF: -40 }, { t: 0.24, armF: 150, elbowF: 66, handF: -46 }, { t: 0.38, armF: 72, elbowF: 8, handF: -64, sharp: true }, { t: 0.55, armF: 58, elbowF: 14, handF: -60 }, { t: 0.72, armF: 48, elbowF: 66, handF: -10 },
  ] as Key[]).sort((a, b) => a.t - b.t),
};

/** Drawn back behind the far shoulder and opened in one wide arc. */
const sweep: Clip = steps({
  length: 0.86,
  keys: [
    ...lunge(0.32, 142, 0.74, 54),
    { t: 0.14, hip: 2, chest: 4, twist: 0.8, head: 2, armN: 62, elbowN: 118, handN: 40, armF: -34, elbowF: 40 },
    { t: 0.24, twist: 1, armN: 66, elbowN: 124, handN: 46 },
    { t: 0.36, hip: 12, chest: 10, twist: -0.4, head: -2, armN: 112, elbowN: 10, handN: -8, armF: -62, elbowF: 28, sharp: true },
    { t: 0.44, twist: -0.9, armN: 132, elbowN: 14, handN: -26 }, { t: 0.56, twist: -0.8, armN: 130, elbowN: 20, handN: -22, armF: -58, elbowF: 32 },
  ],
  faces: [{ from: 0.06, to: 0.28, face: "focus" }, { from: 0.28, to: 0.54, face: "shout" }],
  marks: [{ t: 0.28, mark: "swing" }, { t: 0.32, mark: "step" }, { t: 0.36, mark: "impact" }, { t: 0.74, mark: "step" }],
});

/** The near hand leads: the far one keeps the balance. For fans, seals and bells. */
const nearHand = (key: Key): Partial<Pose> => {
  const { armN, elbowN, armF, elbowF, twist } = key;
  return { ...(armF !== undefined && { armN: armF }), ...(elbowF !== undefined && { elbowN: elbowF, handN: 0 }), ...(armN !== undefined && { armF: armN * 0.7 }), ...(elbowN !== undefined && { elbowF: elbowN + 14 }), ...(twist !== undefined && { twist: -twist }) };
};
/** A shaft comes down with both hands near its end. */
const behind = (key: Key): Partial<Pose> => (key.t > 0.4 && key.t < 1.25 && key.armF !== undefined ? { grip: -1 } : {});
/** The far knife trails behind as well. */
const trailing = (hand: number) => (key: Key): Partial<Pose> => (key.armF === undefined ? {} : { handF: hand });

export const STYLES: Record<StyleName, Style> = {
  sword: { stance: { armN: -34, elbowN: 88, handN: 6, armF: 26, elbowF: 92 }, reach: 440, turn: 0, strike: SHARED.strike, more: [cleave, twoCuts] },
  knife: { stance: { armN: -14, elbowN: 92, handN: 8, armF: 42, elbowF: 88 }, reach: 390, turn: 34, strike: stab, more: [backhand, twoStabs] },
  twin: { stance: { armN: -36, elbowN: 84, handN: 4, armF: 46, elbowF: 70, handF: -8 }, reach: 390, turn: 0, strike: cross, more: [scissors, oneAfterOther], change: { run: trailing(-70), walk: trailing(-40), dash: trailing(-60), jump: trailing(-30), charge: trailing(-120), victory: trailing(-30), defeat: trailing(20), dodge: trailing(20), "hit-heavy": trailing(4), cast: trailing(-40), "cast-heavy": trailing(-30) } },
  fists: { stance: { armN: -22, elbowN: 124, handN: 0, armF: 48, elbowF: 88 }, reach: 330, turn: null, strike: punch(false), more: [roundhouse, lowHigh], block: { armN: 50, elbowN: 118, armF: 62, elbowF: 104 } },
  staff: { stance: { armN: -34, elbowN: 84, handN: -10, armF: 40, elbowF: 70 }, reach: 430, turn: -8, strike: smash(1, -8, -1), more: [upswing, thrust], block: { armN: 26, elbowN: 88, handN: 20 }, steady: ["walk"], change: { special: behind } },
  fan: { stance: { armN: -8, elbowN: 98, handN: 2, armF: 4, elbowF: 40 }, reach: 370, turn: 30, strike: sweep, more: [chop, gust], block: { armN: 48, elbowN: 72, handN: 0 }, change: { cast: nearHand, "cast-heavy": (k) => (k.handN === undefined ? {} : { handN: 0 }) } },
  palm: { stance: { armN: -12, elbowN: 104, handN: 0, armF: 46, elbowF: 74 }, reach: 330, turn: null, strike: punch(true), more: [bothPalms, roundhouse], block: { armN: 66, elbowN: 60, armF: 78, elbowF: 40 }, change: { cast: nearHand } },
  // Only foes fight like this
  thief: { stance: { y: 48, hip: 9, chest: 10, head: 1, armN: 30, elbowN: 66, handN: 4, armF: -24, elbowF: 96 }, reach: 390, turn: 34, strike: quickStab, own: THIEF, block: { armN: 40, elbowN: 98, handN: 30, armF: 54, elbowF: 84 } },
  maul: { stance: { armN: -30, elbowN: 118, handN: 76, armF: 30, elbowF: 84 }, reach: 400, turn: 26, strike: hammerSwing, own: SMITH, block: { armN: 30, elbowN: 96, handN: 26 }, steady: ["walk", "run", "dash", "jump", "dodge"] },
  bell: { stance: { chest: 10, head: 10, armN: 6, elbowN: 96, handN: -10, armF: 36, elbowF: 112 }, reach: 370, turn: 30, strike: muffledBlow, own: ACOLYTE, block: { armN: 48, elbowN: 72, handN: 0 }, change: { cast: nearHand, "cast-heavy": (k) => (k.handN === undefined ? {} : { handN: 0 }) } },
};

const NEAR = ["armN", "elbowN", "handN"] as const;
/** One of the shared movements, as this style does it. */
function fitted(name: ClipName, style: Style): Clip {
  if (name === "strike") return style.strike;
  const clip: Clip = SHARED[name], change = style.change?.[name], steady = style.steady?.includes(name);
  return {
    ...clip,
    keys: clip.keys.map((key) => {
      const k: Key = { ...key };
      if (steady) for (const c of NEAR) delete k[c];
      if (k.handN !== undefined) k.handN = style.turn === null ? 0 : k.handN + style.turn;
      if (name === "idle") for (const c of Object.keys(style.stance) as (keyof Pose)[]) if (k[c] !== undefined) k[c] = style.stance[c]! + (k[c]! - (style.turn && c === "handN" ? style.turn : 0) - STANCE[c]);
      if (name === "block" && k.t === 0) Object.assign(k, style.turn === null ? { handN: 0 } : {}, style.block);
      return Object.assign(k, change?.(key));
    }),
  };
}
export type Moves = Record<ClipName, Compiled> & Partial<Record<OwnClip | RoofClip | MirrorClip | SceneClip | SkillClip | BlowClip | "ready", Compiled>>;
const made = new Map<StyleName, Moves>();
export function movesOf(name: StyleName): Moves {
  const known = made.get(name); if (known) return known;
  const style = STYLES[name], stance: Pose = { ...STANCE, ...style.stance }, guard: Pose = { ...BLOCK, ...(style.turn === null ? { handN: 0 } : { handN: BLOCK.handN + style.turn }), ...style.block };
  const moves = Object.fromEntries((Object.keys(SHARED) as ClipName[]).map((clip) => [clip, compile(clip, fitted(clip, style), clip === "brace" || clip === "block" ? guard : stance)])) as Moves;
  moves.ready = compile("ready", READY, stance);
  // These are written for a sword as well, and so the hand turns as far as it does in the shared movements
  for (const [clip, scene] of Object.entries({ ...SCENES, ...SKILL_CLIPS })) moves[clip as SceneClip | SkillClip] = compile(clip, { ...scene, keys: scene.keys.map((k) => (k.handN === undefined ? k : { ...k, handN: style.turn === null ? 0 : k.handN + style.turn })) }, stance);
  for (const [i, blow] of (style.more ?? []).entries()) { const clip = (["second", "third"] as const)[i]!; moves[clip] = compile(clip, blow, stance); }
  for (const [clip, own] of Object.entries(style.own ?? {})) moves[clip as OwnClip] = compile(clip, own, stance);
  made.set(name, moves);
  return moves;
}
