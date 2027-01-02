import { ELEMENTS } from "@bell/engine";
import type { Element } from "@bell/engine";
import { ELEMENT_NAMES } from "./describe.ts";
import { missionById } from "./missions.ts";
import { APPEARANCE, APPEARANCE_KEYS, pieceOf } from "./wardrobe.ts";
import type { Appearance, AppearanceKey, Unlock } from "./wardrobe.ts";

// The rules about looks: what an old save means today, what somebody may wear and what goes together.

export const DEFAULT_APPEARANCE: Appearance = {
  frame: "lithe", skin: "sand", jaw: "oval", voice: "clear", eyeShape: "calm", eyes: "amber", brows: "level", mouth: "calm", marks: "none", hair: "bell-tails", hairColor: "chestnut",
  outfit: "pathfinder", cloth: "teal", lower: "own", lowerCloth: "own", shoes: "sandals", headwear: "cloth", mask: "none", ears: "none", neck: "scarf", shoulders: "none", arms: "none", waist: "none", legs: "none", back: "none",
  weapon: "own", aura: "none",
};

// ───────────── Reading what was saved ─────────────

/** Eyes, brows and mouth that belong together. The first characters chose one of these as a whole. */
export const TEMPERS = {
  calm: { eyeShape: "calm", brows: "level", mouth: "calm" },
  fierce: { eyeShape: "fierce", brows: "sharp", mouth: "stern" },
  bright: { eyeShape: "bright", brows: "raised", mouth: "grin" },
} as const satisfies Record<string, Partial<Appearance>>;

/** What a saved look is called today. */
function modern(given: Record<string, unknown>): Record<string, unknown> {
  // Boots used to be worn on the legs, in the place of shin guards
  const saved = given.legs === "boots" && !("shoes" in given) ? { ...given, legs: "none", shoes: "boots" } : given;
  // Characters from before the wardrobe had one expression, one headband and one accessory
  if (!("accessory" in saved || "headband" in saved || "face" in saved)) return saved;
  const worn = saved.accessory, temper = TEMPERS[String(saved.face) as keyof typeof TEMPERS] as Partial<Appearance> | undefined;
  return {
    ...temper, headwear: saved.headband, neck: worn === "scarf" ? "scarf" : "none", mask: worn === "half-mask" ? "half-mask" : "none",
    ears: worn === "earrings" ? "bells" : "none", marks: worn === "face-paint" ? "paint" : "none", ...saved,
  };
}

/**
 * Whatever was saved, as complete looks that can be drawn. A piece that no longer exists is taken off, and a
 * place that did not exist yet stays empty, so nobody wakes up in clothes they never chose.
 */
export function completeAppearance(saved: unknown): Appearance {
  const given = modern(typeof saved === "object" && saved !== null ? (saved as Record<string, unknown>) : {});
  return Object.fromEntries(APPEARANCE_KEYS.map((key) => {
    const id = given[key];
    return [key, typeof id === "string" && pieceOf(key, id) ? id : pieceOf(key, "none") ? "none" : DEFAULT_APPEARANCE[key]];
  })) as Appearance;
}

// ───────────── What somebody may wear ─────────────

/** What the server knows about a player. The browser reads the same facts to show locks, but is never asked. */
export interface Progress {
  level: number;
  elements: readonly Element[];
  done: (mission: string) => boolean;
  /** Pieces recorded with the account, by `cosmeticId`. */
  owned: readonly string[];
}
/** Somebody who has seen it all. For trying things on, which is never saved. */
export const EVERYTHING: Progress = { level: Infinity, elements: ELEMENTS, done: () => true, owned: [] };
export const cosmeticId = (key: AppearanceKey, id: string) => `${key}.${id}`;

export function unlocked(key: AppearanceKey, id: string, p: Progress): boolean {
  const piece = pieceOf(key, id), u = piece?.unlock;
  if (!piece) return false;
  if (!u || p.owned.includes(cosmeticId(key, id))) return true;
  return (u.level !== undefined && p.level >= u.level) || (u.mission !== undefined && p.done(u.mission)) || (u.element !== undefined && p.elements.includes(u.element));
}

/** How a piece is earned, for the player to read. */
export function howToEarn({ level, mission, element }: Unlock): string {
  const ways = [element && `practise ${ELEMENT_NAMES[element]}`, mission && `finish “${missionById(mission)?.name ?? mission}”`, level && `reach level ${level}`].filter(Boolean).join(" or ");
  return ways[0]!.toUpperCase() + ways.slice(1);
}

/** Two worn pieces that cannot go together. The first is the one that has to give way. */
export interface Clash { key: AppearanceKey; id: string; other: AppearanceKey; why: string }
export function clashesOf(look: Appearance): Clash[] {
  return APPEARANCE_KEYS.flatMap((key) => {
    const worn = (list: Readonly<Record<string, readonly string[]>>) => (Object.keys(list) as AppearanceKey[]).filter((other) => list[other]!.includes(look[other]));
    return (pieceOf(key, look[key])?.clashes ?? []).filter(({ only = {} }) => worn(only).length === Object.keys(only).length).flatMap((c) => worn(c.with).map((other) => ({ key, id: look[key], other, why: c.why })));
  });
}

/** Why these looks cannot be saved, in words for the player. Null when all is well. */
export function refusal(look: Appearance, p: Progress): string | null {
  const locked = APPEARANCE_KEYS.find((key) => !unlocked(key, look[key], p));
  if (locked) return `You have not earned this yet: ${pieceOf(locked, look[locked])?.name ?? "an unknown piece"}`;
  const clash = clashesOf(look)[0];
  return clash?.why ?? null;
}

/** What to wear in a place where the choice is not possible. */
const plain = (key: AppearanceKey) => (pieceOf(key, "none") ? "none" : APPEARANCE[key].find((id) => !pieceOf(key, id)!.unlock)!);

/** Takes off whatever is locked or gets in the way. `keep` is the place that was just changed, which wins. */
export function settle(look: Appearance, p: Progress, keep?: AppearanceKey): Appearance {
  const next: Record<string, string> = { ...look };
  for (const key of APPEARANCE_KEYS) if (!unlocked(key, next[key]!, p)) next[key] = plain(key);
  // One change can bring the next clash with it. Plain pieces never clash, so this comes to an end
  for (let c = clashesOf(next as Appearance)[0]; c; c = clashesOf(next as Appearance)[0]) { const off = c.key === keep ? c.other : c.key; next[off] = plain(off); }
  return next as Appearance;
}

/** Looks by chance, made only of what this player may wear. `chance(n)` gives a whole number below n. */
export function randomAppearance(p: Progress, chance: (n: number) => number): Appearance {
  const look = Object.fromEntries(APPEARANCE_KEYS.map((key) => {
    const free = APPEARANCE[key].filter((id) => unlocked(key, id, p));
    // Somebody who wears everything at once looks like nobody in particular, and most clothes come as a pair
    const plainly = (free as string[]).find((id) => id === "none" || id === "own"), less = plainly && key !== "headwear" && chance(5) < 3;
    return [key, less || key === "weapon" ? plainly : free[chance(free.length)]!];
  })) as Appearance;
  return settle(look, p);
}
