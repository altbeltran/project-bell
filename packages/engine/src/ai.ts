import { actionOf, blow, legalActions, setupOf, stateOf, turnDelay } from "./battle.ts";
import { RULES, resonanceOf } from "./rules.ts";
import type { Action, ActionDef, BattleSetup, BattleState, Effect, FighterSetup, FighterState, Rng, StatusId } from "./types.ts";

/** AI rolls reserved per turn. Must exceed the number of legal actions any fighter can have. */
const ROLLS_PER_TURN = 128;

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

  if (actor.boss && me.turns % actor.boss.every === 0) {
    const windup = options.find((o) => o.action === actor.boss?.windup);
    if (windup) return windup;
  }

  let best = first, bestValue = -Infinity;
  options.forEach((option, i) => {
    const def = actionOf(actor, option.action);
    if (def.kind === "windup") return;
    const noise = 85 + (rng.ai(state.seq * ROLLS_PER_TURN + i) % 31);
    const value = (worth(setup, state, actor, me, def, option.target) * noise) / def.time;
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

    if (it.announced && resonance && it.poise <= RULES.poise.resonance + RULES.poise.hit) value += 2 * attack;
  }
  for (const e of def.effects) value += defence(e, attack, me, threat);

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
  if (e.status === "evade") return (threat * e.turns * e.amount) / 100 + 0.2 * attack;
  if (e.status === "riposte") return threat;
  if (e.status === "guard") return me.chakra < 25 ? 0.3 * attack : 0.07 * attack;
  return 0;
}

function heavyIncoming(setup: BattleSetup, state: BattleState, actor: FighterSetup, me: FighterState, def: ActionDef): boolean {
  const back = me.readyAt + turnDelay(actor, me, def.time);
  return setup.fighters.some((f) => f.side !== actor.side && stateOf(state, f.id).announced !== null && stateOf(state, f.id).readyAt <= back);
}

const amount = (f: FighterState, id: StatusId) => f.statuses.find((s) => s.id === id)?.amount ?? 0;
