import type { Element, Stats } from "@bell/engine";
import type { Appearance } from "./wardrobe.ts";
import { addBonuses, bonusOf, itemById } from "./items.ts";
import type { Slot } from "./items.ts";
import type { Discipline } from "./jutsu.ts";
import { statsOf } from "./progression.ts";
import type { Attributes } from "./progression.ts";

export interface OwnedItem {
  id: string;
  def: string;
  enhancement: number;
}

/** Everything that decides how strong a character is, and how they look. */
export interface Character {
  discipline: Discipline;
  /** One at first, two from level 5. */
  elements: Element[];
  level: number;
  /** Counted from the start of this level. */
  xp: number;
  attributes: Attributes;
  /** Which owned item is worn in each slot. */
  gear: Partial<Record<Slot, string>>;
  appearance: Appearance;
}

export function characterStats(c: Omit<Character, "xp" | "appearance">, items: readonly OwnedItem[]): Stats {
  const worn = Object.values(c.gear).flatMap((id) => {
    const owned = items.find((i) => i.id === id), def = owned && itemById(owned.def);
    return def ? [bonusOf(def, owned.enhancement)] : [];
  });
  return statsOf({ ...c, gear: addBonuses(worn) });
}

/** How fine the weapon in their hand is, from 1 to 3. */
export function weaponTier(gear: Character["gear"], items: readonly OwnedItem[]): number {
  const worn = items.find((i) => i.id === gear.weapon), item = worn && itemById(worn.def);
  return item ? { common: 1, fine: 2, rare: 3 }[item.rarity] : 1;
}
