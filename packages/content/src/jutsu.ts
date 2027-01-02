import type { ActionDef, Effect, Element } from "@bell/engine";

export const DISCIPLINES = ["edge", "weaver", "veil", "warden"] as const;
export type Discipline = (typeof DISCIPLINES)[number];

/** "attuned" jutsu take the user's first element. */
type Template = Omit<ActionDef, "element" | "kind"> & { element: Element | "attuned" };

const status = (id: Extract<Effect, { type: "status" }>["status"], turns: number, amount: number, on: "self" | "target" = "target"): Effect =>
  ({ type: "status", status: id, turns, amount, on });
const RING: Effect = { type: "ring" };
const DETONATE: Effect = { type: "detonate" };

export const STRIKE: ActionDef = { id: "strike", name: "Attack", kind: "strike", element: null, power: 95, chakra: -10, cooldown: 0, time: 100, target: "enemy", effects: [] };
export const GUARD: ActionDef = { id: "guard", name: "Guard", kind: "guard", element: null, power: 0, chakra: -20, cooldown: 1, time: 70, target: "self", effects: [status("guard", 1, 40, "self")] };
/** What the player has instead of Guard: one move to stay alive, and one to gather strength. */
export const DODGE: ActionDef = { id: "dodge", name: "Dodge", kind: "guard", element: null, power: 0, chakra: 0, cooldown: 1, time: 70, target: "self", effects: [status("evade", 1, 50, "self"), status("guard", 1, 30, "self")] };
export const CHARGE: ActionDef = { id: "charge", name: "Charge", kind: "charge", element: null, power: 0, chakra: -35, cooldown: 0, time: 100, target: "self", effects: [] };
export const FINAL_TOLL: ActionDef = { id: "final-toll", name: "Final Toll", kind: "ultimate", element: null, power: 230, chakra: 0, cooldown: 0, time: 120, target: "enemy", effects: [] };

/** Durations count the user's own turn starts, so "turns: 3" on yourself covers your next two turns. */
const DISCIPLINE_JUTSU: Record<Discipline, Template[]> = {
  edge: [
    { id: "quickdraw", name: "Quickdraw", element: "attuned", power: 142, chakra: 15, cooldown: 1, time: 85, target: "enemy", effects: [] },
    { id: "lacerate", name: "Lacerate", element: "attuned", power: 105, chakra: 20, cooldown: 3, time: 100, target: "enemy", effects: [status("bleed", 3, 21)] },
    { id: "crescent-rush", name: "Crescent Rush", element: "attuned", power: 222, chakra: 40, cooldown: 4, time: 120, target: "enemy", effects: [] },
    { id: "read-the-blade", name: "Read the Blade", element: "attuned", power: 0, chakra: 15, cooldown: 5, time: 60, target: "self", effects: [status("might", 3, 20, "self")] },
  ],
  weaver: [
    { id: "first-seal", name: "First Seal", element: "attuned", power: 132, chakra: 15, cooldown: 1, time: 95, target: "enemy", effects: [RING] },
    { id: "second-seal", name: "Second Seal", element: "attuned", power: 194, chakra: 25, cooldown: 2, time: 100, target: "enemy", effects: [DETONATE] },
    { id: "cataclysm", name: "Cataclysm", element: "attuned", power: 280, chakra: 45, cooldown: 4, time: 130, target: "enemy", effects: [DETONATE] },
    { id: "paper-ward", name: "Paper Ward", element: "attuned", power: 0, chakra: 20, cooldown: 4, time: 80, target: "self", effects: [{ type: "shield", percent: 70 }] },
  ],
  veil: [
    { id: "needle-fan", name: "Needle Fan", element: "attuned", power: 92, chakra: 15, cooldown: 2, time: 95, target: "enemy", effects: [status("slow", 2, 15)] },
    { id: "false-step", name: "False Step", element: "attuned", power: 0, chakra: 20, cooldown: 4, time: 70, target: "self", effects: [status("evade", 2, 20, "self")] },
    { id: "mirage-knot", name: "Mirage Knot", element: "attuned", power: 95, chakra: 25, cooldown: 4, time: 100, target: "enemy", effects: [{ type: "delay", amount: 40 }] },
    { id: "thousand-petals", name: "Thousand Petals", element: "attuned", power: 167, chakra: 35, cooldown: 3, time: 115, target: "enemy", effects: [{ type: "exploit", percent: 25 }] },
  ],
  warden: [
    { id: "sunder", name: "Breaking Palm", element: "attuned", power: 132, chakra: 20, cooldown: 3, time: 100, target: "enemy", effects: [status("sunder", 2, 20)] },
    { id: "bulwark", name: "Iron Body", element: "attuned", power: 0, chakra: 25, cooldown: 4, time: 90, target: "self", effects: [{ type: "shield", percent: 146 }] },
    { id: "answering-stance", name: "Answering Stance", element: "attuned", power: 0, chakra: 20, cooldown: 4, time: 80, target: "self", effects: [status("riposte", 1, 24, "self")] },
    { id: "mountain-fall", name: "Mountain Fall", element: "attuned", power: 213, chakra: 40, cooldown: 4, time: 125, target: "enemy", effects: [] },
  ],
};

/** Two per element: one that leaves the target ringing, one that sets the ring off. */
const ELEMENT_JUTSU: Record<Element, Template[]> = {
  ember: [
    { id: "cinder-kiss", name: "Cinder Kiss", element: "ember", power: 100, chakra: 15, cooldown: 2, time: 95, target: "enemy", effects: [RING, status("burn", 2, 8)] },
    { id: "kiln-breath", name: "Kiln Breath", element: "ember", power: 165, chakra: 30, cooldown: 3, time: 110, target: "enemy", effects: [DETONATE] },
  ],
  thorn: [
    { id: "briar-seal", name: "Whisper Cut", element: "thorn", power: 95, chakra: 15, cooldown: 2, time: 95, target: "enemy", effects: [RING, status("slow", 2, 10)] },
    { id: "splitting-root", name: "Razor Gale", element: "thorn", power: 150, chakra: 30, cooldown: 3, time: 110, target: "enemy", effects: [DETONATE, status("bleed", 2, 10)] },
  ],
  stone: [
    { id: "pebble-omen", name: "Pebble Omen", element: "stone", power: 95, chakra: 15, cooldown: 2, time: 100, target: "enemy", effects: [RING, { type: "shield", percent: 20 }] },
    { id: "falling-gate", name: "Falling Gate", element: "stone", power: 180, chakra: 30, cooldown: 3, time: 120, target: "enemy", effects: [DETONATE] },
  ],
  storm: [
    { id: "static-thread", name: "Static Thread", element: "storm", power: 90, chakra: 15, cooldown: 2, time: 80, target: "enemy", effects: [RING] },
    { id: "skybreak", name: "Skybreak", element: "storm", power: 150, chakra: 30, cooldown: 3, time: 105, target: "enemy", effects: [DETONATE, { type: "delay", amount: 15 }] },
  ],
  tide: [
    { id: "undertow", name: "Undertow", element: "tide", power: 95, chakra: 15, cooldown: 2, time: 95, target: "enemy", effects: [RING, { type: "delay", amount: 12 }] },
    { id: "drowned-moon", name: "Drowned Moon", element: "tide", power: 155, chakra: 30, cooldown: 3, time: 110, target: "enemy", effects: [DETONATE, { type: "exploit", percent: 15 }] },
  ],
};

const forge = (t: Template, attuned: Element): ActionDef => ({ ...t, kind: "jutsu", element: t.element === "attuned" ? attuned : t.element });

/** Whether a jutsu is an art of a discipline, and not the gift of an element. */
export const isArt = (id: string): boolean => Object.values(DISCIPLINE_JUTSU).some((list) => list.some((t) => t.id === id));

/** The level at which each jutsu is learned, in the order they are listed above. */
const LEARNED = { discipline: [1, 2, 4, 7], first: [1, 3], second: [5, 8], ultimate: 6 } as const;
export const SECOND_ELEMENT_LEVEL = LEARNED.second[0];

export interface Step {
  level: number;
  action: ActionDef;
}

/** Everything a character of this discipline learns, in the order it is shown. */
export function jutsuPath(discipline: Discipline, elements: readonly Element[]): Step[] {
  const [attuned = "ember", other] = elements;
  const steps = (list: readonly Template[], levels: readonly number[], element: Element) => list.map((t, i): Step => ({ level: levels[i]!, action: forge(t, element) }));
  return [
    { level: 1, action: STRIKE },
    { level: 1, action: DODGE },
    { level: 1, action: CHARGE },
    ...steps(DISCIPLINE_JUTSU[discipline], LEARNED.discipline, attuned),
    ...steps(ELEMENT_JUTSU[attuned], LEARNED.first, attuned),
    ...(other ? steps(ELEMENT_JUTSU[other], LEARNED.second, other) : []),
    { level: LEARNED.ultimate, action: { ...FINAL_TOLL, element: attuned } },
  ];
}

export const knownActions = (discipline: Discipline, elements: readonly Element[], level: number): ActionDef[] =>
  jutsuPath(discipline, elements).filter((s) => s.level <= level).map((s) => s.action);

/** The full set of actions for a build: basics, four discipline jutsu, two for each element, one ultimate. */
export const actionsFor = (discipline: Discipline, elements: readonly [Element, Element]): ActionDef[] =>
  jutsuPath(discipline, elements).map((s) => s.action);
