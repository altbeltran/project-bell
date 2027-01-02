import { ENCOUNTERS, PARTNERS, PLAYER_ID, STATUS_NAMES, formatById } from "@bell/content";
import type { Partner } from "@bell/content";
import { RULES, actionOf, setupOf } from "@bell/engine";
import type { BattleEvent, BattleSetup, FighterSetup, FighterState } from "@bell/engine";
import type { StartBattle, StartTeamBattle } from "@bell/contracts";

/** Fighters before anything has happened, so the enemy's opening moves can be shown one by one. */
export const untouched = (setup: BattleSetup): FighterState[] =>
  setup.fighters.map((f) => ({
    id: f.id, hp: f.stats.hp, chakra: RULES.chakraStart, gauge: 0, shield: 0, readyAt: 0, turns: 0, cooldowns: {},
    statuses: [], ring: null, poise: f.poise ?? 0, broken: 0, rallied: false, combo: 0, trail: [], heat: 0, announced: null,
  }));

/**
 * Moves the displayed numbers forward by one event, so that a health bar drops when the blow lands.
 * The server's own state replaces the result once every event has been shown.
 */
export function showEvent(fighters: readonly FighterState[], e: BattleEvent): FighterState[] {
  const change = (id: string, f: (x: FighterState) => Partial<FighterState>) => fighters.map((x) => (x.id === id ? { ...x, ...f(x) } : x));
  switch (e.type) {
    case "turn": return change(e.fighter, () => ({ chakra: e.chakra }));
    case "hit": case "arc": case "counter": return change(e.target, () => ({ hp: e.hp, shield: e.shield }));
    case "dot": case "riposte": return change(e.target, () => ({ hp: e.hp }));
    case "shield": return change(e.target, () => ({ shield: e.shield }));
    case "shieldBreak": return change(e.target, () => ({ shield: 0 }));
    case "ring": return change(e.target, () => ({ ring: e.element }));
    case "resonance": return change(e.target, () => ({ ring: null }));
    case "status": return change(e.target, (x) => ({ statuses: [...x.statuses.filter((s) => s.id !== e.status), { id: e.status, turns: e.turns, amount: 0 }] }));
    case "statusEnd": return change(e.target, (x) => ({ statuses: x.statuses.filter((s) => s.id !== e.status) }));
    case "announce": return change(e.actor, () => ({ announced: e.action }));
    case "poise": return change(e.target, () => ({ poise: e.poise }));
    case "poiseBreak": return change(e.target, () => ({ announced: null, poise: 0, broken: RULES.poise.brokenTurns }));
    case "poiseBack": return change(e.target, () => ({ poise: e.poise, broken: 0 }));
    case "recover": return change(e.target, () => ({ hp: e.hp, chakra: e.chakra }));
    case "rally": return change(e.target, () => ({ poise: e.poise, rallied: true }));
    case "combo": return change(e.actor, () => ({ combo: e.count }));
    case "heat": return change(e.target, () => ({ heat: e.heat }));
    case "defeat": return change(e.target, () => ({ hp: 0, ring: null, shield: 0, statuses: [], announced: null, broken: 0 }));
    case "action": return change(e.actor, (x) => (e.action === x.announced ? { announced: null } : {}));
    case "miss": case "delay": case "end": return [...fighters];
  }
}

/** Names as shown on screen. `seat` is the fighter of whoever is looking. Others that share a name are numbered. */
export function displayNames(setup: BattleSetup, seat: string = PLAYER_ID): Record<string, string> {
  const names: Record<string, string> = {};
  for (const f of setup.fighters) {
    const same = setup.fighters.filter((x) => x.name === f.name && x.id !== seat);
    names[f.id] = f.id === seat ? "You" : same.length > 1 ? `${f.name} ${same.indexOf(f) + 1}` : f.name;
  }
  return names;
}

/** The number that tells apart two foes of the same kind, if there is one. */
export const numberIn = (name: string): string | null => / (\d+)$/.exec(name)?.[1] ?? null;

/** One sentence per event for screen readers. Events that add nothing return null. */
export function sentence(setup: BattleSetup, names: Record<string, string>, e: BattleEvent, seat: string = PLAYER_ID): string | null {
  const who = (id: string) => names[id] ?? id;
  switch (e.type) {
    case "action": return `${who(e.actor)}: ${actionOf(setupOf(setup, e.actor), e.action).name}.`;
    case "hit": return `${who(e.target)} took ${e.amount} damage${e.crit ? ", critical" : ""}${e.absorbed ? `, ${e.absorbed} blocked` : ""}. ${e.hp} health left.`;
    case "miss": return `Missed ${who(e.target)}.`;
    case "dot": case "riposte": case "arc": return `${who(e.target)} took ${e.amount} damage.`;
    case "status": return `${who(e.target)}: ${STATUS_NAMES[e.status]}.`;
    case "announce": return `${who(e.actor)} prepares ${actionOf(setupOf(setup, e.actor), e.action).name}.`;
    case "counter": return `${who(e.source)} struck back: ${who(e.target)} took ${e.amount} damage.`;
    case "poiseBreak": return `${who(e.target)}: poise broken${e.cancelled ? `, ${actionOf(setupOf(setup, e.target), e.cancelled).name} stopped` : ""}.`;
    case "poiseBack": return `${who(e.target)}: firm again.`;
    case "recover": return `${who(e.target)} recovered ${e.amount} health and ${RULES.poise.recover.chakra} chakra.`;
    case "rally": return `${who(e.target)}, second wind: ${e.name}.`;
    case "combo": return e.count > 1 ? `Combo ${e.count}.` : null;
    case "defeat": return `${who(e.target)} fell.`;
    case "turn": return e.fighter === seat ? "Your turn." : null;
    default: return null;
  }
}

const SIGNATURE = { quickdraw: "edge", "first-seal": "weaver", "needle-fan": "veil", sunder: "warden" } as const;

/** Players and rivals are recognised by the first jutsu of their discipline. */
export const disciplineOf = (f: FighterSetup): StartBattle["discipline"] | null => {
  for (const [jutsu, discipline] of Object.entries(SIGNATURE)) if (f.actions.some((a) => a.id === jutsu)) return discipline;
  return null;
};

/** The request that would start the same fight again. */
export function sameAgain(encounter: string, setup: BattleSetup): StartBattle {
  return { encounter: ENCOUNTERS.some((e) => e.id === encounter) ? encounter : ENCOUNTERS[0]!.id, ...styleOf(setup.fighters.find((f) => f.controller === "player")!) };
}
const styleOf = (f: FighterSetup): Pick<StartBattle, "discipline" | "elements"> => ({ discipline: disciplineOf(f) ?? "edge", elements: [f.elements[0] ?? "ember", f.elements[1] ?? "tide"] });

/** The same team once more, or null if this was no team practice. The server finds new rivals. */
export function sameTeam(encounter: string, setup: BattleSetup, seat: string): StartTeamBattle | null {
  const format = formatById(encounter), you = setup.fighters.find((f) => f.id === seat);
  if (!format || !you) return null;
  const allies = setup.fighters.filter((f) => f.side === you.side && f !== you && (PARTNERS as readonly string[]).includes(f.name));
  return { format: format.id, ...styleOf(you), row: you.row ?? "front", allies: allies.map((f) => ({ partner: f.name as Partner, ...styleOf(f), row: f.row ?? "front" })) };
}
