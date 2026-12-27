import type { BattleSetup, Element, FighterSetup, Stats } from "@bell/engine";
import { cinderMoth, deserterSmith, foe, kilnMother, slagHound } from "./foes.ts";
import { DISCIPLINES, actionsFor, knownActions } from "./jutsu.ts";
import type { Discipline } from "./jutsu.ts";
import { missionById } from "./missions.ts";
import { DISCIPLINE_STATS } from "./progression.ts";
import { DISCIPLINE_INFO } from "./world.ts";
import type { Place } from "./world.ts";

export interface Build {
  discipline: Discipline;
  elements: readonly [Element, Element];
}

export const PLAYER_ID = "you";

/** A fighter at full strength with every jutsu, for the Training Yard. */
export function playerFighter(build: Build, name: string): FighterSetup {
  return {
    id: PLAYER_ID, name, side: 0, controller: "player", elements: build.elements,
    stats: DISCIPLINE_STATS[build.discipline], actions: actionsFor(build.discipline, build.elements),
  };
}

/** A character as they are: their own stats, and only the jutsu they have learned. */
export function characterFighter(c: { name: string; discipline: Discipline; elements: readonly Element[]; level: number; stats: Stats }): FighterSetup {
  return { id: PLAYER_ID, name: c.name, side: 0, controller: "player", elements: c.elements, stats: c.stats, actions: knownActions(c.discipline, c.elements, c.level) };
}

/** A practice fight. It needs nothing, costs nothing and pays nothing. */
export interface Encounter {
  id: string;
  name: string;
  brief: string;
  place: Place;
  mode: BattleSetup["mode"];
  enemies: (build: Build, pick: (n: number) => number) => FighterSetup[];
}

export const ENCOUNTERS: readonly Encounter[] = [
  { id: "ash-road", name: "Ash Road", brief: "One hungry hound. Learn how your jutsu feel.", place: "ash-road", mode: "pve", enemies: () => [slagHound()] },
  { id: "broken-forge", name: "Broken Forge", brief: "A deserter hides behind his plate. His hound does not.", place: "forge", mode: "pve", enemies: () => [deserterSmith(), slagHound()] },
  { id: "moth-lanterns", name: "Moth Lanterns", brief: "Three moths circle the light. They set off each other's dust.", place: "lantern-valley", mode: "pve", enemies: () => [cinderMoth("moth-1"), cinderMoth("moth-2"), cinderMoth("moth-3")] },
  { id: "kiln-mother", name: "The Kiln Mother", brief: "She grows hotter every turn. Cool her with Water, guard her breath, or break her poise.", place: "kiln-heart", mode: "pve", enemies: () => [kilnMother] },
  {
    id: "mirror-dojo", name: "Mirror Dojo", brief: "A shinobi with a style of their own. Ranked rules.", place: "training-yard", mode: "ranked",
    enemies: (_build, pick) => {
      const discipline = DISCIPLINES[pick(DISCIPLINES.length)]!;
      const all: Element[] = ["ember", "thorn", "stone", "storm", "tide"];
      const [one] = all.splice(pick(all.length), 1), two = all[pick(all.length)];
      const elements = [one!, two!] as const;
      return [foe({ id: "rival", name: `${DISCIPLINE_INFO[discipline].name} Rival`, elements, stats: DISCIPLINE_STATS[discipline], actions: actionsFor(discipline, elements) })];
    },
  },
];

export const encounterById = (id: string): Encounter | undefined => ENCOUNTERS.find((e) => e.id === id);

/** Where a stored fight happens. It is either a practice fight, or "mission/stage". */
export function placeOf(encounter: string): Place {
  const [mission = "", stage] = encounter.split("/");
  return missionById(mission)?.stages[Number(stage)]?.place ?? encounterById(encounter)?.place ?? "ash-road";
}

/** `pick(n)` returns a whole number from 0 to n - 1; the caller decides where it comes from. */
export function setupEncounter(encounter: Encounter, build: Build, name: string, pick: (n: number) => number): BattleSetup {
  return { mode: encounter.mode, fighters: [playerFighter(build, name), ...encounter.enemies(build, pick)] };
}
