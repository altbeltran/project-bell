import { ENCOUNTERS, STATUS_NAMES } from "@bell/content";
import { RULES, actionOf, setupOf } from "@bell/engine";
import type { BattleEvent, BattleSetup, FighterSetup, FighterState } from "@bell/engine";
import type { StartBattle } from "@bell/contracts";
import type { Look } from "./stage/figures.ts";

/** Fighters before anything has happened, so the enemy's opening moves can be shown one by one. */
export const untouched = (setup: BattleSetup): FighterState[] =>
  setup.fighters.map((f) => ({
    id: f.id, hp: f.stats.hp, chakra: RULES.chakraStart, gauge: 0, shield: 0, readyAt: 0, turns: 0, cooldowns: {},
    statuses: [], ring: null, poise: f.boss?.poise ?? 0, heat: 0, announced: null,
  }));

/**
 * Moves the displayed numbers forward by one event, so that a health bar drops when the blow lands.
 * The server's own state replaces the result once every event has been shown.
 */
export function showEvent(fighters: readonly FighterState[], e: BattleEvent): FighterState[] {
  const change = (id: string, f: (x: FighterState) => Partial<FighterState>) => fighters.map((x) => (x.id === id ? { ...x, ...f(x) } : x));
  switch (e.type) {
    case "turn": return change(e.fighter, () => ({ chakra: e.chakra }));
    case "hit": case "arc": return change(e.target, () => ({ hp: e.hp, shield: e.shield }));
    case "dot": case "riposte": return change(e.target, () => ({ hp: e.hp }));
    case "shield": return change(e.target, () => ({ shield: e.shield }));
    case "shieldBreak": return change(e.target, () => ({ shield: 0 }));
    case "ring": return change(e.target, () => ({ ring: e.element }));
    case "resonance": return change(e.target, () => ({ ring: null }));
    case "status": return change(e.target, (x) => ({ statuses: [...x.statuses.filter((s) => s.id !== e.status), { id: e.status, turns: e.turns, amount: 0 }] }));
    case "statusEnd": return change(e.target, (x) => ({ statuses: x.statuses.filter((s) => s.id !== e.status) }));
    case "announce": return change(e.actor, () => ({ announced: e.action }));
    case "poiseBreak": return change(e.target, () => ({ announced: null }));
    case "heat": return change(e.target, () => ({ heat: e.heat }));
    case "defeat": return change(e.target, () => ({ hp: 0, ring: null, shield: 0, statuses: [], announced: null }));
    case "action": return change(e.actor, (x) => (e.action === x.announced ? { announced: null } : {}));
    case "miss": case "delay": case "end": return [...fighters];
  }
}

/** Names as shown on screen. Fighters that share a name are numbered. */
export function displayNames(setup: BattleSetup): Record<string, string> {
  const names: Record<string, string> = {};
  for (const f of setup.fighters) {
    const same = setup.fighters.filter((x) => x.name === f.name);
    names[f.id] = f.side === 0 ? "You" : same.length > 1 ? `${f.name} ${same.indexOf(f) + 1}` : f.name;
  }
  return names;
}

/** Two or three characters that stand for a fighter in the turn order, such as "C2". */
export const badge = (name: string) => (name === "You" ? name : name.replace(/^The /, "")[0] + (/\d+$/.exec(name)?.[0] ?? ""));

/** One sentence per event for screen readers. Events that add nothing return null. */
export function sentence(setup: BattleSetup, names: Record<string, string>, e: BattleEvent): string | null {
  const who = (id: string) => names[id] ?? id;
  switch (e.type) {
    case "action": return `${who(e.actor)}: ${actionOf(setupOf(setup, e.actor), e.action).name}.`;
    case "hit": return `${who(e.target)} took ${e.amount} damage${e.crit ? ", critical" : ""}${e.absorbed ? `, ${e.absorbed} blocked` : ""}. ${e.hp} health left.`;
    case "miss": return `Missed ${who(e.target)}.`;
    case "dot": case "riposte": case "arc": return `${who(e.target)} took ${e.amount} damage.`;
    case "status": return `${who(e.target)}: ${STATUS_NAMES[e.status]}.`;
    case "announce": return `${who(e.actor)} prepares ${actionOf(setupOf(setup, e.actor), e.action).name}.`;
    case "poiseBreak": return `${who(e.target)}: poise broken.`;
    case "defeat": return `${who(e.target)} fell.`;
    case "turn": return e.fighter === setup.fighters.find((f) => f.controller === "player")?.id ? "Your turn." : null;
    default: return null;
  }
}

const SIGNATURE = { quickdraw: "edge", "first-seal": "weaver", "needle-fan": "veil", sunder: "warden" } as const;

/** Players and rivals are recognised by the first jutsu of their discipline. */
export const disciplineOf = (f: FighterSetup): StartBattle["discipline"] | null => {
  for (const [jutsu, discipline] of Object.entries(SIGNATURE)) if (f.actions.some((a) => a.id === jutsu)) return discipline;
  return null;
};

export function lookOf(f: FighterSetup): Look {
  const kind = f.id.replace(/-\d+$/, "");
  return disciplineOf(f) ?? (kind === "hound" || kind === "smith" || kind === "moth" || kind === "kiln-mother" ? kind : "hound");
}

/** The request that would start the same fight again. */
export function sameAgain(encounter: string, setup: BattleSetup): StartBattle {
  const you = setup.fighters.find((f) => f.controller === "player")!;
  const [first = "ember", second = "tide"] = you.elements;
  return { encounter: ENCOUNTERS.some((e) => e.id === encounter) ? encounter : ENCOUNTERS[0]!.id, discipline: disciplineOf(you) ?? "edge", elements: [first, second] };
}
