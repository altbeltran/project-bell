import { actionOf, blow, coverOf, isTeamFight, legalActions, poiseDamage, setupOf, stateOf, turnDelay } from "./battle.ts";
import { resonanceOf } from "./rules.ts";
import type { Action, ActionDef, BattleSetup, BattleState, Effect, FighterSetup, FighterState, Rng, StatusId } from "./types.ts";

/** AI rolls reserved per turn. Must exceed the number of legal actions any fighter can have. */
const ROLLS_PER_TURN = 128;
/** How much a team prefers the foe who is easiest to bring down, in attacks. High enough that nobody goes their own way for a small gain. */
const TEAM_FOCUS = 3;

/**
 * Picks an action by looking one move ahead: what is it worth, per unit of time? A little noise
 * keeps opponents from being readable. Works only from information both players can see.
 */
export function chooseAction(setup: BattleSetup, state: BattleState, rng: Rng): Action {
  const options = legalActions(setup, state);
  const [first] = options;
  if (!first) throw new Error("Nobody can act");
  const actor = setupOf(setup, first.actor);
  const me = stateOf(state, actor.id);

  // Nobody draws back for a great attack while they are off balance
  if (actor.heavy && me.broken === 0 && me.turns % actor.heavy.every === 0) {
    const windup = options.find((o) => o.action === actor.heavy?.windup);
    if (windup) return windup;
  }

  // Everybody on a side sees the same fight and comes to the same answer. So a team strikes together without a word
  const foes = isTeamFight(setup) ? setup.fighters.filter((f) => f.side !== actor.side && stateOf(state, f.id).hp > 0).map((f) => [f.id, toughness(setup, state, f)] as const) : null;
  const effort = new Map(foes), least = Math.min(...effort.values());

  let best = first, bestValue = -Infinity;
  options.forEach((option, i) => {
    const def = actionOf(actor, option.action);
    if (def.kind === "windup") return;
    // In a team the noise belongs to the action, not to the target, or it would scatter the blows again
    const noise = 85 + (rng.ai(state.seq * ROLLS_PER_TURN + (foes ? actor.actions.indexOf(def) : i)) % 31), needed = effort.get(option.target);
    const astray = needed ? TEAM_FOCUS * actor.stats.attack * (1 - least / needed) : 0;
    const value = ((worth(setup, state, actor, me, def, option.target) - astray) * noise) / def.time;
    if (value > bestValue) [best, bestValue] = [option, value];
  });
  return best;
}

function worth(setup: BattleSetup, state: BattleState, actor: FighterSetup, me: FighterState, def: ActionDef, targetId: string): number {
  const attack = actor.stats.attack;
  const foes = setup.fighters.filter((f) => f.side !== actor.side && stateOf(state, f.id).hp > 0);
  /** A typical hit from the strongest living enemy. */
  const threat = Math.max(...foes.map((f) => (f.stats.attack * 150) / (100 + actor.stats.defence)));
  let value = 0;

  if (def.target === "enemy") {
    const it = stateOf(state, targetId);
    const { damage, resonance } = blow(setup, state, actor.id, def, targetId);
    const chance = ((100 - amount(it, "evade")) * (100 - amount(me, "blind"))) / 10_000;
    const expected = damage * (1 + actor.stats.crit / 200) * chance;
    value += expected;
    if (expected >= it.hp + it.shield) value += attack;
    value += 0.1 * attack * (1 - it.hp / setupOf(setup, targetId).stats.hp);

    if (resonance === "wildfire") value += 0.4 * attack;
    if (resonance === "rootbreak") value += 0.3 * attack;
    if (resonance === "steam") value += 0.5 * threat;
    if (resonance === "conduction") value += 0.4 * expected * (foes.length - 1);
    for (const e of def.effects) value += offence(e, actor, me, it, def, threat);

    const pressure = poiseDamage(setup, state, def, targetId);
    if (pressure > 0) value += 0.35 * attack * Math.min(1, pressure / it.poise);
    if (pressure > 0 && pressure >= it.poise) value += it.announced ? 2 * attack : 0.6 * attack;
  }
  for (const e of def.effects) value += defence(e, attack, me, threat);

  // Chakra is worth a turn only to someone who has nearly run out of it
  if (def.kind === "charge") value += me.chakra < 25 ? 0.6 * attack : 0.05 * attack;
  if (def.kind === "guard" && heavyIncoming(setup, state, actor, me, def)) value += attack;
  return value;
}

function offence(e: Effect, actor: FighterSetup, me: FighterState, it: FighterState, def: ActionDef, threat: number): number {
  const attack = actor.stats.attack;
  if (e.type === "delay") return e.amount * 1.5;
  if (e.type === "ring") {
    const useful = (el: ActionDef["element"]) =>
      actor.actions.some((a) => a.effects.some((x) => x.type === "detonate") && (me.cooldowns[a.id] ?? 0) <= 1 && resonanceOf(el, a.element));
    return useful(def.element) && !useful(it.ring) ? 0.2 * attack : 0;
  }
  if (e.type !== "status" || e.on !== "target" || it.statuses.some((s) => s.id === e.status)) return 0;
  if (e.status === "bleed" || e.status === "burn") return (attack * e.amount * e.turns) / 110;
  if (e.status === "slow") return attack * e.amount * 0.01;
  if (e.status === "sunder") return attack * e.amount * 0.01;
  if (e.status === "blind") return (threat * e.amount * e.turns) / 100;
  return 0;
}

function defence(e: Effect, attack: number, me: FighterState, threat: number): number {
  if (e.type === "shield") return me.shield > 0 ? 0 : (attack * e.percent) / 130;
  if (e.type !== "status" || e.on !== "self" || amount(me, e.status) > 0) return 0;
  if (e.status === "might") return me.chakra >= 45 ? attack * e.amount * 0.03 : 0;
  // Dodging for one turn only puts off the fight. It pays when a heavy attack is coming, which is counted above
  if (e.status === "evade" && e.turns === 1) return (threat * e.amount) / 1000;
  if (e.status === "evade") return (threat * e.turns * e.amount) / 100 + 0.2 * attack;
  if (e.status === "riposte") return threat;
  if (e.status === "guard") return me.chakra < 25 ? 0.3 * attack : 0.07 * attack;
  return 0;
}

function heavyIncoming(setup: BattleSetup, state: BattleState, actor: FighterSetup, me: FighterState, def: ActionDef): boolean {
  const back = me.readyAt + turnDelay(actor, me, def.time);
  return setup.fighters.some((f) => f.side !== actor.side && stateOf(state, f.id).announced !== null && stateOf(state, f.id).readyAt <= back);
}

/** The damage it takes to bring somebody down, for an attacker with no special advantage. */
function toughness(setup: BattleSetup, state: BattleState, f: FighterSetup): number {
  const { hp, shield } = stateOf(state, f.id);
  return ((hp + shield) * (100 + f.stats.defence)) / (100 - coverOf(setup, state, f.id));
}

const amount = (f: FighterState, id: StatusId) => f.statuses.find((s) => s.id === id)?.amount ?? 0;
