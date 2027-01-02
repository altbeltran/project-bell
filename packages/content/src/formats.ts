import { ELEMENTS } from "@bell/engine";
import type { BattleSetup, Element, FighterSetup, Row, Side } from "@bell/engine";
import { playerFighter } from "./encounters.ts";
import { DISCIPLINES } from "./jutsu.ts";
import type { Discipline } from "./jutsu.ts";
import { DISCIPLINE_STATS } from "./progression.ts";

/** The five sizes of ranked and friendly fights. */
export const FORMATS = [
  { id: "1v1", name: "Solo Duel", size: 1 },
  { id: "2v2", name: "Duo Battle", size: 2 },
  { id: "3v3", name: "Squad Battle", size: 3 },
  { id: "4v4", name: "Tactical Battle", size: 4 },
  { id: "5v5", name: "Team Battle", size: 5 },
] as const;
export type Format = (typeof FORMATS)[number];
export type FormatId = Format["id"];
export const formatById = (id: string): Format | undefined => FORMATS.find((f) => f.id === id);

export interface Member {
  name: string;
  controller: FighterSetup["controller"];
  discipline: Discipline;
  elements: readonly [Element, Element];
  /** Without a duel, somebody has to stand in front. Left out, everybody takes their suggested place. */
  row?: Row;
}

/**
 * The villagers who fill the places of a practice fight. They are always played by the AI, and every screen says so.
 * Their names are short, because up to ten stand side by side on a phone.
 */
export const PARTNERS = ["Aoi", "Benji", "Daigo", "Emi", "Fuyu", "Genta", "Hisa", "Isamu", "Kaede", "Mako", "Nagi", "Suzu", "Toma", "Yori"] as const;
export type Partner = (typeof PARTNERS)[number];

/** Names a place in a fight: a1 to a5 on one side, b1 to b5 on the other. */
export const seat = (side: Side, index: number): string => `${side === 0 ? "a" : "b"}${index + 1}`;

const sturdy = (d: Discipline) => DISCIPLINE_STATS[d].hp * (100 + DISCIPLINE_STATS[d].defence);

/**
 * A sound formation for these disciplines, in the same order. Everybody who can take a beating stands in
 * front, but never more than half of the team. Without such a fighter the sturdiest go: one, or two in a big team.
 */
export function suggestRows(team: readonly Discipline[]): Row[] {
  const shields = team.filter((d) => d === "warden").length, front = Math.min(Math.ceil(team.length / 2), shields || (team.length > 3 ? 2 : 1));
  const order = team.map((_, i) => i).sort((x, y) => sturdy(team[y]!) - sturdy(team[x]!) || x - y);
  return team.map((_, i) => (order.indexOf(i) < front ? "front" : "back"));
}

/** A fight by ranked rules between two teams of the same size. Everybody is at full strength, so only choices count. */
export function teamFight(sides: readonly [readonly Member[], readonly Member[]]): BattleSetup {
  const [{ length }, other] = sides;
  if (!FORMATS.some((f) => f.size === length) || other.length !== length) throw new Error(`No format for ${length} against ${other.length}`);
  const fighters = sides.flatMap((team, side) => {
    const rows = suggestRows(team.map((m) => m.discipline));
    return team.map((m, i): FighterSetup => ({
      ...playerFighter(m, m.name), id: seat(side as Side, i), side: side as Side, controller: m.controller,
      ...(length > 1 && { row: m.row ?? rows[i]! }),
    }));
  });
  return { mode: "ranked", fighters };
}

/**
 * Rivals for a practice fight. They bring as many Taijutsu fighters as the other team, because one more or less often
 * decides a fight. Everything else is left to chance. `pick(n)` returns a whole number from 0 to n - 1.
 */
export function sparringTeam(team: readonly Pick<Member, "name" | "discipline">[], pick: (n: number) => number): Member[] {
  const shuffled = <T>(list: readonly T[]) => { const rest = [...list]; return list.map(() => rest.splice(pick(rest.length), 1)[0]!); };
  const names = shuffled(PARTNERS.filter((p) => !team.some((m) => m.name === p))), others = DISCIPLINES.filter((d) => d !== "warden");
  return shuffled(team.map((m) => (m.discipline === "warden" ? m.discipline : others[pick(others.length)]!))).map((discipline, i) => {
    const [first, second] = shuffled(ELEMENTS);
    return { name: names[i]!, controller: "ai", discipline, elements: [first!, second!] };
  });
}
