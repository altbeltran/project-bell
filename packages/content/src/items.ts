import type { Stats } from "@bell/engine";
import { NO_GEAR } from "./progression.ts";
import type { GearBonus } from "./progression.ts";
import type { Discipline } from "./jutsu.ts";

export const SLOTS = ["weapon", "head", "body", "hands", "feet", "charm"] as const;
export type Slot = (typeof SLOTS)[number];
export const SLOT_NAMES: Record<Slot, string> = { weapon: "Weapon", head: "Head", body: "Body", hands: "Hands", feet: "Feet", charm: "Charm" };

export const RARITIES = ["common", "fine", "rare"] as const;
export type Rarity = (typeof RARITIES)[number];
export const RARITY_NAMES: Record<Rarity, string> = { common: "Common", fine: "Fine", rare: "Rare" };

export interface ItemDef {
  id: string;
  name: string;
  slot: Slot;
  rarity: Rarity;
  line: string;
  /** Weapons belong to one discipline. Everything else fits everyone. */
  discipline?: Discipline;
  /** Whole percent for attack, health and defence; points for speed and critical chance. */
  bonus: Partial<Stats>;
}

export const MAX_ENHANCEMENT = 10;

const TIERS = [
  { rarity: "common", bonus: { attack: 4 } },
  { rarity: "fine", bonus: { attack: 8, crit: 2 } },
  { rarity: "rare", bonus: { attack: 12, crit: 4, hp: 3 } },
] as const satisfies readonly { rarity: Rarity; bonus: Partial<Stats> }[];

/** One weapon per tier for each discipline: from the academy, from the forge, and from the Kiln Mother. */
const WEAPONS: Record<Discipline, readonly [id: string, name: string, line: string][]> = {
  edge: [
    ["academy-blade", "Academy Tanto", "Dull on purpose. It has been sharpened anyway."],
    ["ashsteel-blade", "Ashsteel Katana", "Folded in Kagaribi, quenched in volcanic ash."],
    ["emberheart-blade", "Emberheart Blade", "The edge still glows when nobody is looking."],
  ],
  weaver: [
    ["academy-seals", "Practice Talismans", "The handwriting improves towards the end."],
    ["cinder-seals", "Cinder-Ink Talismans", "Written in ink that never quite goes out."],
    ["emberheart-seals", "Emberheart Talismans", "The paper curls, but it does not burn."],
  ],
  veil: [
    ["academy-fan", "Training Fan", "One rib is cracked. Nobody will say who did it."],
    ["smoke-fan", "Smoke-Silk Fan", "Every wave leaves a second fan behind."],
    ["emberheart-fan", "Emberheart Fan", "Opens with the sound of a kiln door."],
  ],
  warden: [
    ["academy-wraps", "Canvas Wraps", "Washed often. Still smells of straw."],
    ["slag-gauntlets", "Slag-Iron Gauntlets", "Made from what the forge threw away."],
    ["emberheart-gauntlets", "Emberheart Gauntlets", "Warm to the touch, even in winter."],
  ],
};

export const ITEMS: readonly ItemDef[] = [
  ...Object.entries(WEAPONS).flatMap(([discipline, tiers]) =>
    tiers.map(([id, name, line], i): ItemDef => ({ id, name, line, slot: "weapon", discipline: discipline as Discipline, ...TIERS[i]! }))),
  { id: "wardens-hood", name: "Road Warden's Hood", slot: "head", rarity: "common", line: "The last owner left the road. The hood stayed.", bonus: { hp: 3, defence: 4 } },
  { id: "travel-coat", name: "Glassblower's Coat", slot: "body", rarity: "fine", line: "A gift for a safe delivery. Sparks slide off it.", bonus: { hp: 6, defence: 5 } },
  { id: "forge-wraps", name: "Forge Wraps", slot: "hands", rarity: "fine", line: "Leather that has forgotten how to burn.", bonus: { attack: 3, defence: 5 } },
  { id: "ash-sandals", name: "Ashwalker Sandals", slot: "feet", rarity: "common", line: "They leave no prints on the Ash Road.", bonus: { speed: 3 } },
  { id: "moth-lantern", name: "Moth-Wing Lantern", slot: "charm", rarity: "fine", line: "Shows you where a blow will hurt.", bonus: { crit: 6, attack: 2 } },
  { id: "cracked-bell", name: "Cracked Bell", slot: "charm", rarity: "fine", line: "Taken from a Hushed acolyte. It hums near your heart.", bonus: { hp: 6, speed: 2 } },
];

const byId = new Map(ITEMS.map((i) => [i.id, i]));
export const itemById = (id: string): ItemDef | undefined => byId.get(id);
export const weaponOf = (discipline: Discipline, tier: 1 | 2 | 3): string => WEAPONS[discipline][tier - 1]![0];
export const canWear = (item: ItemDef, discipline: Discipline): boolean => !item.discipline || item.discipline === discipline;

/** Gold to strengthen a piece by one more step. It always succeeds and never destroys the piece. */
export const enhanceCost = (item: ItemDef, enhancement: number): number =>
  Math.round({ common: 50, fine: 80, rare: 120 }[item.rarity] * 1.45 ** enhancement);

/** Every step adds a tenth of the piece's own bonus. In tenths, like GearBonus. */
export function bonusOf(item: ItemDef, enhancement: number): GearBonus {
  const total = { ...NO_GEAR };
  for (const key of Object.keys(item.bonus) as (keyof Stats)[]) total[key] = item.bonus[key]! * (10 + enhancement);
  return total;
}

export function addBonuses(pieces: readonly GearBonus[]): GearBonus {
  const total = { ...NO_GEAR };
  for (const p of pieces) for (const key of Object.keys(total) as (keyof Stats)[]) total[key] += p[key];
  return total;
}
