import type { ActionDef, BattleSetup, Element, FighterSetup, Stats } from "@bell/engine";
import { DISCIPLINES, GUARD, STRIKE, actionsFor } from "./jutsu.ts";
import type { Discipline } from "./jutsu.ts";

export interface Build {
  discipline: Discipline;
  elements: readonly [Element, Element];
}

/** Every fighter of a discipline has these stats. Levels and gear arrive in milestone 2. */
export const DISCIPLINE_STATS: Record<Discipline, Stats> = {
  edge: { hp: 1400, attack: 280, defence: 113, speed: 104, crit: 18 },
  weaver: { hp: 1570, attack: 316, defence: 80, speed: 100, crit: 10 },
  veil: { hp: 1540, attack: 312, defence: 87, speed: 112, crit: 12 },
  warden: { hp: 1770, attack: 275, defence: 115, speed: 95, crit: 8 },
};

export const DISCIPLINE_INFO: Record<Discipline, { name: string; line: string }> = {
  edge: { name: "Edge", line: "Fast cuts, bleeding wounds, sudden finishes." },
  weaver: { name: "Weaver", line: "Leave a seal, then set it off." },
  veil: { name: "Veil", line: "Slow them, slip past them, steal their turn." },
  warden: { name: "Warden", line: "Hold the line and answer every blow." },
};

export const PLAYER_ID = "you";

export function playerFighter(build: Build, name: string): FighterSetup {
  return {
    id: PLAYER_ID, name, side: 0, controller: "player", elements: build.elements,
    stats: DISCIPLINE_STATS[build.discipline], actions: actionsFor(build.discipline, build.elements),
  };
}

const act = (a: Partial<ActionDef> & Pick<ActionDef, "id" | "name">): ActionDef => ({
  kind: "jutsu", element: null, power: 100, chakra: 0, cooldown: 0, time: 100, target: "enemy", effects: [], ...a,
});
const foe = (f: Omit<FighterSetup, "side" | "controller">): FighterSetup => ({ ...f, side: 1, controller: "ai" });

const slagHound = (id = "hound"): FighterSetup => foe({
  id, name: "Slag Hound", elements: ["ember"],
  stats: { hp: 560, attack: 190, defence: 50, speed: 112, crit: 10 },
  actions: [
    { ...STRIKE, name: "Snap" },
    act({ id: "molten-bite", name: "Molten Bite", element: "ember", power: 110, chakra: 20, cooldown: 3, effects: [{ type: "status", status: "burn", turns: 3, amount: 14, on: "target" }] }),
    act({ id: "pounce", name: "Pounce", power: 150, chakra: 30, cooldown: 3, time: 110 }),
  ],
});

const deserterSmith = (id = "smith"): FighterSetup => foe({
  id, name: "Deserter Smith", elements: ["stone"],
  stats: { hp: 760, attack: 205, defence: 130, speed: 84, crit: 5 },
  actions: [
    { ...STRIKE, name: "Hammer" },
    GUARD,
    act({ id: "anvil-drop", name: "Anvil Drop", element: "stone", power: 185, chakra: 35, cooldown: 3, time: 130, effects: [{ type: "status", status: "sunder", turns: 2, amount: 20, on: "target" }] }),
    act({ id: "slag-plate", name: "Slag Plate", element: "stone", power: 0, chakra: 25, cooldown: 4, time: 80, target: "self", effects: [{ type: "shield", percent: 100 }] }),
  ],
});

const cinderMoth = (id = "moth"): FighterSetup => foe({
  id, name: "Cinder Moth", elements: ["ember"],
  stats: { hp: 480, attack: 185, defence: 45, speed: 108, crit: 10 },
  actions: [
    { ...STRIKE, name: "Wingbeat" },
    act({ id: "ember-dust", name: "Ember Dust", element: "ember", power: 80, chakra: 15, cooldown: 2, time: 90, effects: [{ type: "ring" }] }),
    act({ id: "flashover", name: "Flashover", element: "ember", power: 135, chakra: 30, cooldown: 3, effects: [{ type: "detonate" }] }),
    act({ id: "flutter", name: "Flutter", element: "ember", power: 0, chakra: 20, cooldown: 4, time: 70, target: "self", effects: [{ type: "status", status: "evade", turns: 2, amount: 30, on: "self" }] }),
  ],
});

const kilnMother: FighterSetup = foe({
  id: "kiln-mother", name: "The Kiln Mother", elements: ["ember"],
  stats: { hp: 2800, attack: 235, defence: 95, speed: 92, crit: 5 },
  boss: { poise: 100, windup: "draw-breath", heavy: "open-the-kiln", every: 4, heat: { step: 6, max: 5, cooledBy: "tide", coolBy: 2 } },
  actions: [
    { ...STRIKE, name: "Tongs" },
    act({ id: "raking-coals", name: "Raking Coals", element: "ember", power: 115, chakra: 20, cooldown: 2, effects: [{ type: "status", status: "burn", turns: 3, amount: 12, on: "target" }] }),
    act({ id: "glaze", name: "Glaze", element: "ember", power: 0, chakra: 25, cooldown: 5, time: 80, target: "self", effects: [{ type: "shield", percent: 110 }] }),
    act({ id: "draw-breath", name: "Draw Breath", kind: "windup", element: "ember", power: 0, time: 90, target: "self", effects: [{ type: "announce", action: "open-the-kiln" }] }),
    act({ id: "open-the-kiln", name: "Open the Kiln", kind: "heavy", element: "ember", power: 260, time: 120 }),
  ],
});

export interface Encounter {
  id: string;
  name: string;
  brief: string;
  mode: BattleSetup["mode"];
  /** Mon paid for a win. */
  reward: number;
  enemies: (build: Build, pick: (n: number) => number) => FighterSetup[];
}

export const ENCOUNTERS: readonly Encounter[] = [
  { id: "ash-road", name: "Ash Road", brief: "One hungry hound. Learn how your jutsu feel.", mode: "pve", reward: 36, enemies: () => [slagHound()] },
  { id: "broken-forge", name: "Broken Forge", brief: "A deserter hides behind his plate. His hound does not.", mode: "pve", reward: 48, enemies: () => [deserterSmith(), slagHound()] },
  { id: "moth-lanterns", name: "Moth Lanterns", brief: "Three moths circle the light. They set off each other's dust.", mode: "pve", reward: 60, enemies: () => [cinderMoth("moth-1"), cinderMoth("moth-2"), cinderMoth("moth-3")] },
  { id: "kiln-mother", name: "The Kiln Mother", brief: "She grows hotter every turn. Cool her with Tide, guard her breath, or break her poise.", mode: "pve", reward: 120, enemies: () => [kilnMother] },
  {
    id: "mirror-dojo", name: "Mirror Dojo", brief: "A shinobi with a style of their own. Ranked rules.", mode: "ranked", reward: 48,
    enemies: (_build, pick) => {
      const discipline = DISCIPLINES[pick(DISCIPLINES.length)]!;
      const all: Element[] = ["ember", "thorn", "stone", "storm", "tide"];
      const [one] = all.splice(pick(all.length), 1), two = all[pick(all.length)];
      const elements = [one!, two!] as const;
      return [foe({ id: "rival", name: `Rival ${DISCIPLINE_INFO[discipline].name}`, elements, stats: DISCIPLINE_STATS[discipline], actions: actionsFor(discipline, elements) })];
    },
  },
];

export const encounterById = (id: string): Encounter | undefined => ENCOUNTERS.find((e) => e.id === id);

/** `pick(n)` returns a whole number from 0 to n - 1; the caller decides where it comes from. */
export function setupEncounter(encounter: Encounter, build: Build, name: string, pick: (n: number) => number): BattleSetup {
  return { mode: encounter.mode, fighters: [playerFighter(build, name), ...encounter.enemies(build, pick)] };
}
