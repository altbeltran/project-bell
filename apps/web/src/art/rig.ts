import { LAYERS } from "@bell/content";
import type { Appearance, Discipline, Layer } from "@bell/content";
import type { Sword } from "./blades.ts";
import { CLOTH, SKIN } from "./palette.ts";
import { dark, fold, light, mix } from "./pen.ts";
import type { Pen, Point } from "./pen.ts";

// The skeleton that everybody shares: the layers, the joints they turn around, and the points where things are held
// and worn. A drawing that starts from these points fits every body, every pose and every size on the screen.

export { LAYERS };
export type { Layer };
export type Trait = "beard" | "white-beard" | "bald" | "scar" | "hood" | "mouthless" | "bandit-mask" | "apron" | "robe" | "patch" | "old" | "captain";
export type Tool = Discipline | Exclude<Appearance["weapon"], "own"> | "dagger" | "hammer" | "mute-bell" | "cane" | "none";
/** Passing expressions in a fight. Without one, the face is the player's own. */
export type Mood = "hurt" | "shout" | "joy" | "blink" | "focus";

export interface PersonLook extends Appearance {
  tool: Tool;
  /** Fights from a distance, whatever is in the hand. Left out, the tool decides. */
  casts?: boolean;
  /** 1 to 3: from the academy, from the forge, from the Kiln Mother. */
  tier: number;
  colors: readonly [string, string];
  traits?: readonly Trait[];
  mood?: Mood;
  /** Arms held in another way than the tool asks for, as on a painted picture. `turn` tilts the tool in the near hand, `sword` is one made for this picture alone. */
  pose?: Pose & { turn?: number; sword?: Sword };
  /** Arms and legs hang straight down, as the skeleton needs them. It bends them itself. */
  straight?: boolean;
}
export type Has = (t: Trait) => boolean;
export type Layers = Record<Layer, string>;

/**
 * Grown-up proportions: more than half of a person is legs. Everything above the hips is drawn on a grid of its own, where
 * the hips are at `drawn`, and then set on the legs at `hips`. Legs are drawn where they stand.
 */
export const UPPER = { size: 0.88, drawn: [247, 406], hips: [247, 350] } as const;
export const RAISE = `translate(${UPPER.hips.join(" ")}) scale(${UPPER.size}) translate(${UPPER.drawn.map((v) => -v).join(" ")})`;
/** Where a point of the upper body lies on the sheet. */
export const raised = ([x, y]: Point): Point => [UPPER.hips[0] + (x - UPPER.drawn[0]) * UPPER.size, UPPER.hips[1] + (y - UPPER.drawn[1]) * UPPER.size];

/** Where each layer turns. */
export const PIVOT: Record<Layer, Point> = { aura: [248, 690], back: raised([240, 236]), farArm: raised([294, 256]), farLeg: [270, 352], nearLeg: [225, 354], torso: raised([246, 420]), head: raised([248, 222]), arm: raised([202, 258]), float: [250, 320] };

/** Men and women differ in shoulders, waist and hips. Half widths, measured from the middle of the body. */
interface Build { shoulder: number; waist: number; hip: number; arm: number; leg: number }
export const BUILD: Record<Appearance["frame"], Build> = { lithe: { shoulder: 53, waist: 32, hip: 45, arm: 0.92, leg: 0.95 }, broad: { shoulder: 70, waist: 46, hip: 49, arm: 1.16, leg: 1.1 } };
export const MID = 247;

/** How somebody stands says how they fight: low and wide, light on their feet, or simply upright. Knee and ankle. */
const WIDE = { far: [[330, 506], [322, 640]], near: [[182, 522], [140, 648]] } as const, UPRIGHT = { far: [[300, 510], [292, 642]], near: [[208, 526], [182, 650]] } as const;
export const STANCES: Record<Tool, { far: readonly [Point, Point]; near: readonly [Point, Point] }> = {
  edge: WIDE, dagger: { far: [[326, 500], [338, 640]], near: [[190, 516], [158, 648]] }, hammer: { far: [[326, 512], [330, 642]], near: [[178, 526], [146, 648]] },
  weaver: { far: [[304, 508], [300, 642]], near: [[202, 526], [170, 650]] }, veil: { far: [[318, 500], [330, 640]], near: [[212, 526], [196, 650]] },
  kunai: { far: [[326, 500], [338, 640]], near: [[190, 516], [158, 648]] }, "short-sword": { far: [[322, 502], [332, 640]], near: [[192, 518], [160, 648]] }, katana: WIDE,
  staff: { far: [[322, 506], [326, 642]], near: [[190, 524], [158, 650]] }, "twin-blades": { far: [[334, 502], [334, 640]], near: [[176, 518], [134, 648]] },
  warden: { far: [[340, 502], [338, 640]], near: [[170, 516], [128, 648]] }, "mute-bell": UPRIGHT, cane: UPRIGHT, none: UPRIGHT,
};

export type Joints = readonly [Point, Point, Point];
export interface Pose { near: readonly [elbow: Point, hand: Point]; far: readonly [elbow: Point, hand: Point] }
export const POSES: Record<Tool, Pose> = {
  edge: { near: [[196, 340], [280, 372]], far: [[344, 334], [350, 410]] },
  weaver: { near: [[190, 334], [280, 300]], far: [[340, 332], [294, 310]] },
  veil: { near: [[194, 336], [296, 326]], far: [[340, 330], [366, 402]] },
  warden: { near: [[180, 338], [282, 330]], far: [[356, 324], [364, 244]] },
  dagger: { near: [[194, 340], [292, 340]], far: [[344, 326], [350, 400]] },
  hammer: { near: [[186, 338], [276, 366]], far: [[348, 330], [324, 394]] },
  "mute-bell": { near: [[194, 336], [292, 316]], far: [[340, 328], [312, 384]] },
  cane: { near: [[194, 340], [292, 380]], far: [[336, 332], [308, 390]] },
  none: { near: [[180, 346], [198, 430]], far: [[334, 344], [328, 426]] },
  kunai: { near: [[194, 340], [292, 340]], far: [[344, 326], [350, 400]] },
  "short-sword": { near: [[192, 340], [290, 350]], far: [[344, 328], [352, 404]] },
  katana: { near: [[196, 340], [280, 372]], far: [[344, 334], [350, 410]] },
  staff: { near: [[186, 344], [262, 384]], far: [[350, 322], [332, 300]] },
  "twin-blades": { near: [[188, 340], [284, 362]], far: [[352, 318], [380, 300]] },
};
export const poseOf = (look: PersonLook): Pose => look.pose ?? POSES[look.tool];
/** The bones of the arm as they are drawn. */
const ARM = { upper: 84, fore: 92 } as const;
/** How long the bones are. Everybody has the same, so that one movement fits all. */
export const BONES = { upperArm: ARM.upper * UPPER.size, forearm: ARM.fore * UPPER.size, thigh: 168, shin: 131, sole: 50 } as const;
export const HIPS = { near: [225, 350], far: [269, 348] } as const satisfies Record<string, Point>;
const hanging = ([x, y]: Point, a: number, b: number): Joints => [[x, y], [x, y + a], [x, y + a + b]];

/** Shoulder, elbow and hand, on the grid of the upper body. */
export const jointsOf = (look: PersonLook, side: "near" | "far"): Joints => {
  const { shoulder } = BUILD[look.frame], [elbow, hand] = poseOf(look)[side], out = shoulder - 62, top: Point = side === "near" ? [MID - shoulder + 14, 262] : [MID + shoulder - 16, 260];
  if (look.straight) return hanging(top, ARM.upper, ARM.fore);
  return side === "near" ? [top, [elbow[0] - out, elbow[1]], hand] : [top, [elbow[0] + out, elbow[1]], hand];
};
/** Hip, knee and ankle. */
export const legOf = (look: PersonLook, side: "near" | "far"): Joints => (look.straight ? hanging(HIPS[side], BONES.thigh, BONES.shin) : [HIPS[side], ...STANCES[look.tool][side]]);
/** The near foot points a little towards us. */
export const tiltOf = (look: PersonLook, side: "near" | "far") => (side === "far" || look.straight ? 0 : 9);
export const between = (a: Point, b: Point, t: number): Point => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];

/** What a drawing of clothes needs to know about the body that wears them. */
export interface Fit {
  look: PersonLook;
  /** The middle, both shoulders, and half the waist and the hips. */
  c: number; L: number; R: number; w: number; h: number;
  cloth: string; deep: string; pale: string; skin: string;
  main: string; second: string;
  /** The shaded side and the lit side of the trunk, to be cut to any shape on it. */
  side: string; glow: string;
  /** Where cloth is pulled together: under the arms and above the belt. */
  folds: string;
}
const shades = (cloth: string) => ({ cloth, deep: mix(dark(cloth, 0.42), "#2a1a5a", 0.1), pale: light(cloth, 0.32) });
export const dyed = (f: Fit, cloth: string): Fit => ({ ...f, ...shades(cloth) });
export function fitOf(look: PersonLook): Fit {
  const { shoulder: s, waist: w, hip: h } = BUILD[look.frame], c = MID, L = c - s, R = c + s, [main, second] = look.colors;
  return {
    look, c, L, R, w, h, main, second, ...shades(CLOTH[look.cloth]), skin: SKIN[look.skin],
    side: `M${L - 10} 226H${c - 16}C${c - 30} 290 ${c - 14} 350 ${c - 20} 422H${L - 10}Z`, folds: fold([L + 8, 292], [c - 12, 316], 11, 0.16) + fold([c - w - 2, 374], [c - 12, 326], 12, -0.14) + fold([c + w, 372], [c + 14, 322], 10, 0.16) + fold([R - 8, 288], [c + 18, 308], 9, -0.16) + fold([c + 2, 382], [c + 2, 342], 8, 0.06),
    glow: `M${R + 6} 236L${R - 18} 246C${R - 22} 300 ${c + w - 12} 330 ${c + w - 14} 372L${c + h + 6} 418L${R + 10} 300Z`,
  };
}
export type Draw = (p: Pen, f: Fit) => void;
/** What one piece adds to each layer it is part of. Trousers cover what is worn on a leg, but not what is worn on the knee. */
export type Kit = Partial<Record<Layer | "nearKnee" | "farKnee", Draw>>;
/** One leg, for whatever is worn on it. */
export interface Leg {
  side: "near" | "far"; far: boolean;
  /** How strong the legs of this build are. */
  k: number;
  hip: Point; knee: Point; ankle: Point;
  /** The colour of the linen around the calf. */
  linen: string;
}
