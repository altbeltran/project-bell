// A character as a player would typically have it when a mission is recommended. Used by the balance and fuzz scripts.
import { ATTRIBUTES, NO_POINTS, SECOND_ELEMENT_LEVEL, STORY, addBonuses, bonusOf, characterFighter, itemById, missionFight, pointsAt, rewardItem, statsOf, weaponOf } from "@bell/content";
import type { Attributes, Discipline, MissionDef } from "@bell/content";
import type { BattleSetup, Element } from "@bell/engine";

export type Spread = "even" | "strength" | "vitality" | "swiftness";

export function points(level: number, spread: Spread): Attributes {
  const a = { ...NO_POINTS };
  for (let i = 0; i < pointsAt(level); i++) a[spread === "even" ? ATTRIBUTES[i % ATTRIBUTES.length]! : i % 2 ? spread : "vitality"]++;
  return a;
}

/** Gear from the story missions before this one, never strengthened. */
export function gearBefore(m: MissionDef, discipline: Discipline): string[] {
  const worn: Record<string, string> = { weapon: weaponOf(discipline, 1) };
  for (const s of STORY) {
    if (s === m || s.level > m.level) break;
    const id = rewardItem(s, discipline);
    if (id) worn[itemById(id)!.slot] = id;
  }
  return Object.values(worn);
}

export function missionSetup(m: MissionDef, stage: number, discipline: Discipline, elements: readonly [Element, Element], level = m.level, spread: Spread = "even"): BattleSetup {
  const gear = addBonuses(gearBefore(m, discipline).map((id) => bonusOf(itemById(id)!, 0)));
  const known = level >= SECOND_ELEMENT_LEVEL ? elements : elements.slice(0, 1);
  return missionFight(m, stage, characterFighter({ name: "Typical", discipline, elements: known, level, stats: statsOf({ discipline, level, attributes: points(level, spread), gear }) }));
}
