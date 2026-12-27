import type { ActionDef, Element, FighterSetup } from "@bell/engine";
import { GUARD, STRIKE, knownActions } from "./jutsu.ts";
import { DISCIPLINE_STATS } from "./progression.ts";

// Foes are written at full strength. foeAt() brings them down to the level of a mission.
// An id such as "hound-2" is the second hound; the part before the number says who it is.

const act = (a: Partial<ActionDef> & Pick<ActionDef, "id" | "name">): ActionDef => ({
  kind: "jutsu", element: null, power: 100, chakra: 0, cooldown: 0, time: 100, target: "enemy", effects: [], ...a,
});
export const foe = (f: Omit<FighterSetup, "side" | "controller">): FighterSetup => ({ ...f, side: 1, controller: "ai" });

/** The same foe with a share of its health and attack. */
export const weakened = (f: FighterSetup, percent: number): FighterSetup =>
  ({ ...f, stats: { ...f.stats, hp: Math.floor((f.stats.hp * percent) / 100), attack: Math.floor((f.stats.attack * percent) / 100) } });

export const strawSentinel = (id = "sentinel"): FighterSetup => foe({
  id, name: "Straw Sentinel", elements: [],
  stats: { hp: 640, attack: 130, defence: 50, speed: 82, crit: 0 },
  actions: [
    { ...STRIKE, name: "Swinging Arm" },
    act({ id: "whirl", name: "Whirl", power: 140, chakra: 25, cooldown: 3, time: 120 }),
  ],
});

export const slagHound = (id = "hound"): FighterSetup => foe({
  id, name: "Slag Hound", elements: ["ember"],
  stats: { hp: 560, attack: 190, defence: 50, speed: 112, crit: 10 },
  actions: [
    { ...STRIKE, name: "Snap" },
    act({ id: "molten-bite", name: "Molten Bite", element: "ember", power: 110, chakra: 20, cooldown: 3, effects: [{ type: "status", status: "burn", turns: 3, amount: 14, on: "target" }] }),
    act({ id: "pounce", name: "Pounce", power: 150, chakra: 30, cooldown: 3, time: 110 }),
  ],
});

export const roadBandit = (id = "bandit"): FighterSetup => foe({
  id, name: "Toll Thief", elements: ["thorn"],
  stats: { hp: 520, attack: 180, defence: 60, speed: 110, crit: 15 },
  actions: [
    { ...STRIKE, name: "Quick Stab" },
    GUARD,
    act({ id: "dirty-cut", name: "Dirty Cut", element: "thorn", power: 105, chakra: 20, cooldown: 3, effects: [{ type: "status", status: "bleed", turns: 3, amount: 12, on: "target" }] }),
    act({ id: "smoke-pellet", name: "Smoke Pellet", power: 0, chakra: 20, cooldown: 5, time: 70, target: "self", effects: [{ type: "status", status: "evade", turns: 2, amount: 30, on: "self" }] }),
  ],
});

export const deserterSmith = (id = "smith"): FighterSetup => foe({
  id, name: "Deserter Smith", elements: ["stone"],
  stats: { hp: 760, attack: 205, defence: 130, speed: 84, crit: 5 },
  actions: [
    { ...STRIKE, name: "Hammer" },
    GUARD,
    act({ id: "anvil-drop", name: "Anvil Drop", element: "stone", power: 185, chakra: 35, cooldown: 3, time: 130, effects: [{ type: "status", status: "sunder", turns: 2, amount: 20, on: "target" }] }),
    act({ id: "slag-plate", name: "Slag Plate", element: "stone", power: 0, chakra: 25, cooldown: 4, time: 80, target: "self", effects: [{ type: "shield", percent: 100 }] }),
  ],
});

export const cinderMoth = (id = "moth"): FighterSetup => foe({
  id, name: "Cinder Moth", elements: ["ember"],
  stats: { hp: 480, attack: 185, defence: 45, speed: 108, crit: 10 },
  actions: [
    { ...STRIKE, name: "Wingbeat" },
    act({ id: "ember-dust", name: "Ember Dust", element: "ember", power: 80, chakra: 15, cooldown: 2, time: 90, effects: [{ type: "ring" }] }),
    act({ id: "flashover", name: "Flashover", element: "ember", power: 135, chakra: 30, cooldown: 3, effects: [{ type: "detonate" }] }),
    act({ id: "flutter", name: "Flutter", element: "ember", power: 0, chakra: 20, cooldown: 4, time: 70, target: "self", effects: [{ type: "status", status: "evade", turns: 2, amount: 30, on: "self" }] }),
  ],
});

export const hushedAcolyte = (id = "acolyte"): FighterSetup => foe({
  id, name: "Hushed Acolyte", elements: ["storm"],
  stats: { hp: 1250, attack: 245, defence: 80, speed: 100, crit: 8 },
  actions: [
    { ...STRIKE, name: "Muffled Blow" },
    act({ id: "stolen-toll", name: "Stolen Toll", element: "storm", power: 95, chakra: 15, cooldown: 2, time: 90, effects: [{ type: "ring" }] }),
    act({ id: "unmaking-chord", name: "Unmaking Chord", element: "storm", power: 165, chakra: 30, cooldown: 3, time: 110, effects: [{ type: "detonate" }] }),
    act({ id: "hush", name: "Hush", element: "storm", power: 60, chakra: 20, cooldown: 4, effects: [{ type: "status", status: "slow", turns: 2, amount: 20, on: "target" }] }),
    act({ id: "wool-and-wax", name: "Wool and Wax", power: 0, chakra: 25, cooldown: 5, time: 80, target: "self", effects: [{ type: "shield", percent: 80 }] }),
  ],
});

export const kilnMother: FighterSetup = foe({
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

/** The rival fights with the same jutsu a player of that level would know. */
export function reiTsuzumi(level: number): FighterSetup {
  const elements: Element[] = ["storm", "thorn"];
  return weakened(foe({ id: "rei", name: "Rei Tsuzumi", elements, stats: DISCIPLINE_STATS.edge, actions: knownActions("edge", elements, level) }), 73);
}
