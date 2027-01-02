import type { Appearance, SeenKey } from "@bell/content";
import { detailOf } from "./cast.ts";
import type { Layer, PersonLook } from "./rig.ts";

// How a piece is shown on its own button: on the player's own ninja, close enough to see the difference.

/** The layers that can be seen when only the head is shown. */
const UP: readonly Layer[] = ["back", "farArm", "torso", "head", "arm"], NEAR: readonly Layer[] = ["back", "torso", "head"];
const HEAD = "149 30 188 188", FACE = "205 99 99 99", CHEST = "133 160 229 229", WHOLE = "0 0 480 720";
/** What would hide the piece, taken off for the picture. */
const BARE = { headwear: "none", mask: "none", neck: "none" } as const, FREE: Partial<PersonLook> = { tool: "none" };
const SHOWN: Record<SeenKey, { view: string; without?: Partial<PersonLook>; layers?: readonly Layer[] }> = {
  frame: { view: "26 138 430 430", without: FREE }, skin: { layers: UP, view: HEAD }, jaw: { layers: NEAR, view: "188 82 124 124", without: { ...BARE, marks: "none" } },
  eyeShape: { layers: NEAR, view: FACE, without: { headwear: "none", mask: "none" } }, eyes: { layers: NEAR, view: FACE }, brows: { layers: NEAR, view: FACE, without: { headwear: "none", mask: "none" } }, mouth: { layers: NEAR, view: "216 112 86 86", without: { mask: "none", neck: "none" } }, marks: { layers: NEAR, view: FACE, without: { headwear: "none", mask: "none" } },
  hair: { layers: UP, view: "129 18 231 231", without: { ...BARE, ears: "none", back: "none" } }, hairColor: { layers: UP, view: HEAD },
  outfit: { view: "66 150 362 362", without: { ...FREE, neck: "none", shoulders: "none", arms: "none", waist: "none", back: "none" } }, cloth: { view: CHEST },
  lower: { view: "66 312 362 362", without: { ...FREE, legs: "none", waist: "none", back: "none" } }, lowerCloth: { view: "66 312 362 362" }, shoes: { view: "150 512 210 210", without: { ...FREE, legs: "none" } },
  headwear: { layers: UP, view: "136 15 206 206", without: { mask: "none", neck: "none" } }, mask: { layers: NEAR, view: "188 82 124 124", without: { headwear: "none", neck: "none" } }, ears: { layers: NEAR, view: "182 112 96 96", without: BARE },
  neck: { view: "109 142 229 229", without: { ...FREE, back: "none" } }, shoulders: { view: "118 160 246 246", without: { ...FREE, neck: "none" } }, arms: { view: "126 230 185 185", without: FREE }, waist: { view: "155 283 185 185", without: FREE },
  legs: { view: "80 440 280 280", without: FREE }, back: { view: "44 60 410 410", without: { ...FREE, neck: "none" } }, weapon: { view: "109 72 343 343", without: { aura: "none" } }, aura: { view: WHOLE },
};

/** The picture on the button of one piece. */
export const pictureOf = <K extends SeenKey>(look: PersonLook, key: K, id: Appearance[K], tool: PersonLook["tool"] = look.tool): string => {
  const { view, without, layers } = SHOWN[key];
  return detailOf({ ...look, aura: "none", ...without, [key]: id, ...(key === "weapon" && { tool }) }, view, layers);
};
