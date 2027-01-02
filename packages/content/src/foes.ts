import type { ActionDef, Element, FighterSetup } from "@bell/engine";
import { GUARD, STRIKE, knownActions } from "./jutsu.ts";
import { DISCIPLINE_STATS } from "./progression.ts";

// Foes are written at full strength. foeAt() brings them down to the level of a mission.
// Each has a stance to break and a second wind of its own at half health. The strong ones announce a great attack.
// An id such as "hound-2" is the second hound; the part before the number says who it is.

const act = (a: Partial<ActionDef> & Pick<ActionDef, "id" | "name">): ActionDef => ({
  kind: "jutsu", element: null, power: 100, chakra: 0, cooldown: 0, time: 100, target: "enemy", effects: [], ...a,
});
export const foe = (f: Omit<FighterSetup, "side" | "controller">): FighterSetup => ({ ...f, side: 1, controller: "ai" });

/** The same foe with a share of its health and attack. */
export const weakened = (f: FighterSetup, percent: number): FighterSetup =>
  ({ ...f, stats: { ...f.stats, hp: Math.floor((f.stats.hp * percent) / 100), attack: Math.floor((f.stats.attack * percent) / 100) } });
/** Whoever stands there alone has nobody to share the blows with, and holds out for longer. */
export const alone = (f: FighterSetup): FighterSetup => ({ ...f, stats: { ...f.stats, hp: Math.round(f.stats.hp * 1.4) } });

export const strawSentinel = (id = "sentinel"): FighterSetup => foe({
  id, name: "Straw Sentinel", elements: [],
  stats: { hp: 1400, attack: 140, defence: 50, speed: 82, crit: 0 },
  poise: 22, heavy: { windup: "wind-up", attack: "whirl", every: 3 }, rally: { name: "Loose Straw", effects: [{ type: "status", status: "might", turns: 3, amount: 20, on: "self" }] },
  actions: [
    { ...STRIKE, name: "Swinging Arm" },
    act({ id: "wind-up", name: "Wind Up", kind: "windup", power: 0, time: 80, target: "self", effects: [{ type: "announce", action: "whirl" }] }),
    act({ id: "whirl", name: "Whirl", kind: "heavy", power: 210, time: 120 }),
  ],
});

export const slagHound = (id = "hound"): FighterSetup => foe({
  id, name: "Slag Hound", elements: ["ember"],
  stats: { hp: 1350, attack: 178, defence: 50, speed: 112, crit: 10 },
  poise: 30, rally: { name: "Boiling Blood", effects: [{ type: "status", status: "might", turns: 4, amount: 20, on: "self" }] },
  actions: [
    { ...STRIKE, name: "Snap" },
    act({ id: "molten-bite", name: "Molten Bite", element: "ember", power: 110, chakra: 20, cooldown: 3, effects: [{ type: "status", status: "burn", turns: 3, amount: 14, on: "target" }] }),
    act({ id: "pounce", name: "Pounce", power: 150, chakra: 30, cooldown: 3, time: 110 }),
  ],
});

export const roadBandit = (id = "bandit"): FighterSetup => foe({
  id, name: "Toll Thief", elements: ["thorn"],
  stats: { hp: 1200, attack: 168, defence: 60, speed: 110, crit: 15 },
  poise: 30, rally: { name: "Smoke and Knives", effects: [{ type: "status", status: "evade", turns: 3, amount: 35, on: "self" }] },
  actions: [
    { ...STRIKE, name: "Quick Stab" },
    GUARD,
    act({ id: "dirty-cut", name: "Dirty Cut", element: "thorn", power: 105, chakra: 20, cooldown: 3, effects: [{ type: "status", status: "bleed", turns: 3, amount: 12, on: "target" }] }),
    act({ id: "smoke-pellet", name: "Smoke Pellet", power: 0, chakra: 20, cooldown: 5, time: 70, target: "self", effects: [{ type: "status", status: "evade", turns: 2, amount: 30, on: "self" }] }),
  ],
});

export const deserterSmith = (id = "smith"): FighterSetup => foe({
  id, name: "Deserter Smith", elements: ["stone"],
  stats: { hp: 1300, attack: 245, defence: 105, speed: 84, crit: 5 },
  poise: 50, heavy: { windup: "raise-the-hammer", attack: "anvil-drop", every: 4 }, rally: { name: "Red Iron", effects: [{ type: "shield", percent: 130 }] },
  actions: [
    { ...STRIKE, name: "Hammer" },
    GUARD,
    act({ id: "raise-the-hammer", name: "Raise the Hammer", kind: "windup", element: "stone", power: 0, time: 80, target: "self", effects: [{ type: "announce", action: "anvil-drop" }] }),
    act({ id: "anvil-drop", name: "Anvil Drop", kind: "heavy", element: "stone", power: 220, time: 130, effects: [{ type: "status", status: "sunder", turns: 2, amount: 20, on: "target" }] }),
    act({ id: "slag-plate", name: "Slag Plate", element: "stone", power: 0, chakra: 25, cooldown: 4, time: 80, target: "self", effects: [{ type: "shield", percent: 100 }] }),
  ],
});

export const cinderMoth = (id = "moth"): FighterSetup => foe({
  id, name: "Cinder Moth", elements: ["ember"],
  stats: { hp: 900, attack: 170, defence: 45, speed: 108, crit: 10 },
  poise: 22, rally: { name: "Shed Dust", effects: [{ type: "status", status: "evade", turns: 3, amount: 35, on: "self" }] },
  actions: [
    { ...STRIKE, name: "Wingbeat" },
    act({ id: "ember-dust", name: "Ember Dust", element: "ember", power: 80, chakra: 15, cooldown: 2, time: 90, effects: [{ type: "ring" }] }),
    act({ id: "flashover", name: "Flashover", element: "ember", power: 135, chakra: 30, cooldown: 3, effects: [{ type: "detonate" }] }),
    act({ id: "flutter", name: "Flutter", element: "ember", power: 0, chakra: 20, cooldown: 4, time: 70, target: "self", effects: [{ type: "status", status: "evade", turns: 2, amount: 30, on: "self" }] }),
  ],
});

export const hushedAcolyte = (id = "acolyte"): FighterSetup => foe({
  id, name: "Hushed Acolyte", elements: ["storm"],
  stats: { hp: 2800, attack: 318, defence: 80, speed: 100, crit: 8 },
  poise: 50, rally: { name: "Vow of Silence", effects: [{ type: "shield", percent: 110 }, { type: "status", status: "might", turns: 4, amount: 15, on: "self" }] },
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
  stats: { hp: 5200, attack: 240, defence: 95, speed: 92, crit: 5 },
  poise: 80, heavy: { windup: "draw-breath", attack: "open-the-kiln", every: 4 }, boss: { heat: { step: 6, max: 5, cooledBy: "tide", coolBy: 2 } },
  // The door of the kiln is already moving, and everybody has one turn to do something about it
  rally: { name: "White Heat", effects: [{ type: "shield", percent: 100 }, { type: "announce", action: "open-the-kiln" }] },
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
  return weakened(foe({
    id: "rei", name: "Rei Tsuzumi", elements, stats: DISCIPLINE_STATS.edge, actions: knownActions("edge", elements, level), combo: true,
    poise: 40, rally: { name: "No More Courtesy", effects: [{ type: "status", status: "might", turns: 4, amount: 25, on: "self" }] },
  }), 80);
}
