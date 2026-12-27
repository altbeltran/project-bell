import type { FighterSetup, Stats } from "@bell/engine";
import type { Discipline } from "./jutsu.ts";

export const LEVEL_CAP = 40;
export const POINTS_PER_LEVEL = 3;
/** The most points one attribute can hold, so that no build rests on a single number. */
export const POINT_LIMIT = 30;

/** Experience needed to leave this level. Zero at the cap. */
export const xpToNext = (level: number): number => (level >= LEVEL_CAP ? 0 : Math.round(95 * level ** 1.55));

/** Adds experience and moves up as many levels as it pays for. `xp` counts from the start of the level. */
export function gainXp(at: { level: number; xp: number }, amount: number): { level: number; xp: number } {
  let { level, xp } = at;
  xp += amount;
  while (level < LEVEL_CAP && xp >= xpToNext(level)) { xp -= xpToNext(level); level++; }
  return { level, xp: level >= LEVEL_CAP ? 0 : xp };
}

export const ATTRIBUTES = ["strength", "vitality", "resolve", "swiftness", "precision"] as const;
export type Attribute = (typeof ATTRIBUTES)[number];
export type Attributes = Record<Attribute, number>;
export const NO_POINTS: Attributes = { strength: 0, vitality: 0, resolve: 0, swiftness: 0, precision: 0 };

export const ATTRIBUTE_INFO: Record<Attribute, { name: string; line: string }> = {
  strength: { name: "Strength", line: "+1% attack for each point." },
  vitality: { name: "Vitality", line: "+1% health for each point." },
  resolve: { name: "Resolve", line: "+2% defence for each point." },
  swiftness: { name: "Swiftness", line: "+1 speed for each point. Your turns come sooner." },
  precision: { name: "Precision", line: "+2% critical chance for each point." },
};

export const pointsAt = (level: number): number => (level - 1) * POINTS_PER_LEVEL;
export const spent = (a: Attributes): number => ATTRIBUTES.reduce((n, k) => n + a[k], 0);

/** Fully grown fighters. Also used at the Training Yard, where everybody is equal. */
export const DISCIPLINE_STATS: Record<Discipline, Stats> = {
  edge: { hp: 1400, attack: 280, defence: 113, speed: 104, crit: 18 },
  weaver: { hp: 1570, attack: 316, defence: 80, speed: 100, crit: 10 },
  veil: { hp: 1540, attack: 312, defence: 87, speed: 112, crit: 12 },
  warden: { hp: 1770, attack: 275, defence: 115, speed: 95, crit: 8 },
};

/** Share of full health and attack at a level, in thousandths: 40% at level 1, all of it at the cap. */
const growth = (level: number): number => 400 + Math.round((600 * (level - 1)) / (LEVEL_CAP - 1));

/** What gear adds, in tenths: 45 means 4.5% attack, health or defence, or 4.5 speed or critical chance. */
export type GearBonus = Stats;
export const NO_GEAR: GearBonus = { hp: 0, attack: 0, defence: 0, speed: 0, crit: 0 };

/** A character's stats in a fight. The server uses this to decide, the browser to preview a change. */
export function statsOf(c: { discipline: Discipline; level: number; attributes: Attributes; gear: GearBonus }): Stats {
  const base = DISCIPLINE_STATS[c.discipline], { attributes: a, gear } = c, grown = growth(c.level);
  return {
    hp: Math.floor((base.hp * grown * (1000 + a.vitality * 10 + gear.hp)) / 1_000_000),
    attack: Math.floor((base.attack * grown * (1000 + a.strength * 10 + gear.attack)) / 1_000_000),
    // Defence, speed and critical chance do not grow by level: they compare fighters rather than measure them
    defence: Math.floor((base.defence * (1000 + a.resolve * 20 + gear.defence)) / 1000),
    speed: base.speed + a.swiftness + Math.floor(gear.speed / 10),
    crit: base.crit + a.precision * 2 + Math.floor(gear.crit / 10),
  };
}

/**
 * The same foe at another level. Foes are written at full strength, before points and gear. Characters
 * gain both, so foes gain an allowance for them on top of their level.
 */
export function foeAt(foe: FighterSetup, level: number): FighterSetup {
  const grown = growth(level), { stats } = foe;
  const raise = (value: number, allowance: number) => Math.floor((value * grown * (1000 + allowance)) / 1_000_000);
  return { ...foe, stats: { ...stats, hp: raise(stats.hp, 350 + 30 * level), attack: raise(stats.attack, 150 + 15 * level) } };
}

const RANKS = [[40, "Realm Guardian"], [30, "Master"], [20, "Veteran"], [10, "Adept"], [5, "Shinobi"], [1, "Initiate"]] as const;
export const rankOf = (level: number): string => RANKS.find(([from]) => level >= from)![1];
export const nextRank = (level: number): { level: number; name: string } | null => {
  const next = RANKS.findLast(([from]) => from > level);
  return next ? { level: next[0], name: next[1] } : null;
};
