import { RULES, matchup, matchupPercent, resonanceOf } from "./rules.ts";
import { BUFFS } from "./types.ts";
import type {
  Action, ActionDef, BattleEvent, BattleSetup, BattleState, Effect, FighterSetup, FighterState, Outcome, ResonanceId, Rng, Row, StatusId,
} from "./types.ts";

export class IllegalAction extends Error {
  override name = "IllegalAction";
}

export interface Step {
  state: BattleState;
  events: BattleEvent[];
}

// ───────────── Lookups ─────────────

export function setupOf(setup: BattleSetup, id: string): FighterSetup {
  const f = setup.fighters.find((x) => x.id === id);
  if (!f) throw new IllegalAction(`Unknown fighter ${id}`);
  return f;
}

export function stateOf(state: BattleState, id: string): FighterState {
  const f = state.fighters.find((x) => x.id === id);
  if (!f) throw new IllegalAction(`Unknown fighter ${id}`);
  return f;
}

export function actionOf(fighter: FighterSetup, id: string): ActionDef {
  const a = fighter.actions.find((x) => x.id === id);
  if (!a) throw new IllegalAction(`${fighter.id} has no action ${id}`);
  return a;
}

const statusOf = (f: FighterState, id: StatusId) => f.statuses.find((s) => s.id === id);
const amountOf = (f: FighterState, id: StatusId) => statusOf(f, id)?.amount ?? 0;
const isBuff = (id: StatusId) => (BUFFS as readonly string[]).includes(id);
const effectOf = <T extends Effect["type"]>(a: ActionDef, type: T) =>
  a.effects.find((e): e is Extract<Effect, { type: T }> => e.type === type);
const percent = (value: number, pct: number) => Math.floor((value * pct) / 100);

/** Ticks until the fighter acts again after spending `time`. */
export function turnDelay(fighter: FighterSetup, f: FighterState, time: number): number {
  const speed = Math.max(1, percent(fighter.stats.speed, 100 - amountOf(f, "slow")));
  return Math.max(1, Math.floor((time * 100) / speed));
}

// ───────────── What is allowed ─────────────

export function whyNot(f: FighterState, a: ActionDef): "committed" | "unannounced" | "cooldown" | "chakra" | "gauge" | null {
  if (f.announced) return a.id === f.announced ? null : "committed";
  if (a.kind === "heavy") return "unannounced";
  if ((f.cooldowns[a.id] ?? 0) > 0) return "cooldown";
  if (a.kind === "ultimate" && f.gauge < RULES.gaugeMax) return "gauge";
  if (f.chakra < a.chakra) return "chakra";
  return null;
}

export function legalActions(setup: BattleSetup, state: BattleState): Action[] {
  if (state.active === null) return [];
  const actor = setupOf(setup, state.active);
  const f = stateOf(state, actor.id);
  const enemies = setup.fighters.filter((x) => x.side !== actor.side && stateOf(state, x.id).hp > 0);
  return actor.actions
    .filter((a) => whyNot(f, a) === null)
    .flatMap((a) => (a.target === "self" ? [actor] : enemies).map((t) => ({ actor: actor.id, action: a.id, target: t.id })));
}

function assertLegal(setup: BattleSetup, state: BattleState, { actor, action, target }: Action): void {
  if (state.active === null) throw new IllegalAction("The fight is over");
  if (state.active !== actor) throw new IllegalAction(`It is not ${actor}'s turn`);
  const who = setupOf(setup, actor);
  const def = actionOf(who, action);
  const reason = whyNot(stateOf(state, actor), def);
  if (reason) throw new IllegalAction(`${action} is not available: ${reason}`);
  if (def.target === "self") {
    if (target !== actor) throw new IllegalAction(`${action} can only target its user`);
  } else if (setupOf(setup, target).side === who.side || stateOf(state, target).hp <= 0) {
    throw new IllegalAction(`${target} is not a valid target`);
  }
}

// ───────────── Damage ─────────────

interface Blow {
  damage: number;
  matchup: "strong" | "weak" | null;
  resonance: ResonanceId | null;
}

/** What answers a dodged blow. Nobody chooses it, so it is not on any list. */
const COUNTER: ActionDef = { id: "counter", name: "Counter", kind: "strike", element: null, power: RULES.counterPower, chakra: 0, cooldown: 0, time: 0, target: "enemy", effects: [] };

/** Percent that a combo adds to this attack. Repeating one of the last attacks adds nothing. */
export const comboBonus = (f: FighterState, def: ActionDef): number => (f.trail.includes(def.id) ? 0 : f.combo * RULES.combo.step);

/** What this attack would take from the target's stance if it lands. */
export function poiseDamage(setup: BattleSetup, state: BattleState, def: ActionDef, targetId: string): number {
  const target = setupOf(setup, targetId), it = stateOf(state, targetId), { poise } = RULES;
  if (!target.poise || it.broken > 0 || def.power <= 0) return 0;
  const strong = matchup(def.element, target.elements[0]) === "strong", resonance = effectOf(def, "detonate") && resonanceOf(it.ring, def.element);
  return poise.hit + (def.power >= poise.greatPower ? poise.great : 0) + (strong ? poise.strong : 0) + (resonance ? poise.resonance : 0) + (def.kind === "ultimate" ? poise.ultimate : 0);
}

/** Whether both sides are teams. One against many, as in the story, is not a team fight. */
export const isTeamFight = (setup: BattleSetup): boolean => ([0, 1] as const).every((side) => setup.fighters.filter((f) => f.side === side).length > 1);

/** Percent less damage for this fighter, thanks to those who still stand in front. Zero for everybody else. */
export function coverOf(setup: BattleSetup, state: BattleState, id: string): number {
  const { side, row } = setupOf(setup, id);
  if (row !== "back") return 0;
  const standing = (at: Row) => setup.fighters.filter((f) => f.side === side && f.row === at && stateOf(state, f.id).hp > 0).length;
  const { percent: full, each } = RULES.cover;
  return Math.floor(full * Math.min(1, (each * standing("front")) / Math.max(1, standing("back"))));
}

/** Damage before luck: no critical hit, no variance, no miss. Shared by real hits, the AI and previews. */
export function blow(setup: BattleSetup, state: BattleState, actorId: string, def: ActionDef, targetId: string): Blow {
  const actor = setupOf(setup, actorId), target = setupOf(setup, targetId);
  const a = stateOf(state, actorId), t = stateOf(state, targetId);
  const relation = matchup(def.element, target.elements[0]);
  const resonance = effectOf(def, "detonate") ? resonanceOf(t.ring, def.element) : null;
  if (def.power <= 0) return { damage: 0, matchup: null, resonance: null };

  let damage = percent(percent(actor.stats.attack, 100 + amountOf(a, "might")), def.power);
  damage = Math.floor((damage * 100) / (100 + percent(target.stats.defence, 100 - amountOf(t, "sunder"))));
  damage = percent(damage, matchupPercent(setup.mode, relation));
  if (actor.combo) damage = percent(damage, 100 + comboBonus(a, def));
  if (target.poise) damage = percent(damage, t.broken > 0 ? RULES.poise.broken : RULES.poise.firm);
  if (resonance) damage = percent(damage, resonancePercent(resonance, setup, state, targetId));
  const exploit = effectOf(def, "exploit");
  if (exploit && t.statuses.some((s) => !isBuff(s.id))) damage = percent(damage, 100 + exploit.percent);
  damage = percent(damage, 100 - amountOf(t, "guard"));
  if (target.row) damage = percent(damage, 100 - coverOf(setup, state, targetId));
  if (statusOf(t, "riposte")) damage = percent(damage, 100 - RULES.riposteCut);
  if (actor.boss?.heat) damage = percent(damage, 100 + a.heat * actor.boss.heat.step);
  if (a.turns >= RULES.suddenDeathTurn) damage = percent(damage, 100 + RULES.suddenDeathStep * (a.turns - RULES.suddenDeathTurn + 1));
  return { damage, matchup: relation, resonance };
}

function resonancePercent(r: ResonanceId, setup: BattleSetup, state: BattleState, targetId: string): number {
  const { overtone, pair, fallback } = RULES.resonance;
  if (r === "overtone") return overtone;
  if (r === "shatter") return stateOf(state, targetId).shield > 0 ? pair : fallback;
  if (r === "conduction") return companions(setup, state, targetId).length > 0 ? pair : fallback;
  return pair;
}

/** Living fighters on the same side as `id`, excluding it. */
const companions = (setup: BattleSetup, state: BattleState, id: string) => {
  const side = setupOf(setup, id).side;
  return setup.fighters.filter((x) => x.side === side && x.id !== id && stateOf(state, x.id).hp > 0).map((x) => stateOf(state, x.id));
};

// ───────────── Starting a fight ─────────────

export function createBattle(setup: BattleSetup, rng: Rng): Step {
  const ids = new Set(setup.fighters.map((f) => f.id));
  if (ids.size !== setup.fighters.length) throw new Error("Fighter ids must be unique");
  if (![0, 1].every((s) => setup.fighters.some((f) => f.side === s))) throw new Error("Both sides need a fighter");
  for (const side of [0, 1]) {
    const rows = setup.fighters.filter((f) => f.side === side).map((f) => f.row);
    if (rows.some((r) => r) && !(rows.every((r) => r) && rows.includes("front"))) throw new Error("In a team with rows everybody needs one, and somebody has to stand in front");
  }

  const state: BattleState = { seq: 0, rolls: 0, clock: 0, active: null, winner: null, fighters: [] };
  for (const f of setup.fighters) {
    state.fighters.push({
      id: f.id, hp: f.stats.hp, chakra: RULES.chakraStart, gauge: 0, shield: 0,
      readyAt: rng.combat(state.rolls++) % RULES.openingSpread,
      turns: 0, cooldowns: {}, statuses: [], ring: null, poise: f.poise ?? 0, broken: 0, rallied: false, combo: 0, trail: [], heat: 0, announced: null,
    });
  }
  const first = setupOf(setup, nextUp(state).id).side;
  const waiting = state.fighters.filter((f) => setupOf(setup, f.id).side !== first);
  // In a team fight it goes to whoever waits longest. All of them together would get far more than acting first is worth
  const gift = isTeamFight(setup) ? [waiting.reduce((last, f) => (f.readyAt > last.readyAt ? f : last))] : waiting;
  for (const f of gift) f.chakra += RULES.secondMoverChakra;

  const events: BattleEvent[] = [];
  advance(setup, state, events);
  return { state, events };
}

const nextUp = (state: BattleState): FighterState =>
  state.fighters.filter((f) => f.hp > 0).reduce((best, f) => (f.readyAt < best.readyAt ? f : best));

// ───────────── Playing a turn ─────────────

export function applyAction(setup: BattleSetup, previous: BattleState, action: Action, rng: Rng): Step {
  assertLegal(setup, previous, action);
  const state = copy(previous);
  const events: BattleEvent[] = [{ type: "action", ...action }];
  const roll = (n: number) => rng.combat(state.rolls++) % n;

  const actor = setupOf(setup, action.actor);
  const def = actionOf(actor, action.action);
  const me = stateOf(state, actor.id);

  me.chakra = Math.min(RULES.chakraMax, me.chakra - def.chakra);
  me.gauge = def.kind === "ultimate" ? 0 : Math.min(RULES.gaugeMax, me.gauge + RULES.gaugePerAction);
  if (def.cooldown > 0) me.cooldowns[def.id] = def.cooldown + 1;
  if (def.kind === "heavy") me.announced = null;

  if (def.target === "enemy") strike(setup, state, actor, def, action.target, roll, events);
  applySelfEffects(actor, me, def.effects, events);

  me.readyAt += turnDelay(actor, me, def.time);
  state.seq++;
  advance(setup, state, events);
  return { state, events };
}

function strike(
  setup: BattleSetup, state: BattleState, actor: FighterSetup, def: ActionDef, targetId: string,
  roll: (n: number) => number, events: BattleEvent[],
): void {
  const me = stateOf(state, actor.id), it = stateOf(state, targetId);

  // Every attack uses the same four rolls, so the sequence never depends on what happened
  const blind = amountOf(me, "blind"), evade = amountOf(it, "evade");
  const guarded = statusOf(it, "guard") !== undefined;
  const blindRoll = roll(100), evadeRoll = roll(100), critRoll = roll(100), variance = RULES.varianceMin + roll(RULES.varianceSpan);
  if (blindRoll < blind || evadeRoll < evade) {
    const evaded = blindRoll >= blind;
    events.push({ type: "miss", source: actor.id, target: targetId, reason: evaded ? "evade" : "blind" });
    chain(actor, me, null, events);
    if (evaded) answer(setup, state, targetId, actor.id, events);
    if (guarded) vent(me, def, events);
    return;
  }

  const { damage: base, matchup: relation, resonance } = blow(setup, state, actor.id, def, targetId), pressure = poiseDamage(setup, state, def, targetId);
  if (resonance && it.ring && def.element) {
    events.push({ type: "resonance", target: targetId, resonance, from: it.ring, into: def.element });
    it.ring = null;
    if (resonance === "shatter" && it.shield > 0) {
      it.shield = 0;
      events.push({ type: "shieldBreak", target: targetId });
    }
  }

  const crit = critRoll < actor.stats.crit;
  let damage = crit ? percent(base, RULES.critPercent) : base;
  damage = Math.max(1, percent(damage, variance));
  const absorbed = wound(it, damage);
  events.push({ type: "hit", source: actor.id, target: targetId, amount: damage - absorbed, absorbed, crit, matchup: relation, hp: it.hp, shield: it.shield });
  chain(actor, me, def, events);

  if (resonance) resonate(setup, state, actor, targetId, resonance, damage, events);
  if (it.hp > 0) applyTargetEffects(actor, it, def, events);
  cool(setupOf(setup, targetId), it, def, events);
  press(setup, state, actor.id, targetId, pressure, events);
  if (guarded) vent(me, def, events);

  const reflect = amountOf(it, "riposte");
  if (reflect > 0 && it.hp > 0) {
    const amount = Math.max(1, percent(damage, reflect));
    me.hp = Math.max(0, me.hp - amount);
    events.push({ type: "riposte", source: targetId, target: actor.id, amount, hp: me.hp });
  }
}

/** An attack that landed carries the combo on, or starts it anew if it was among the last ones. A miss ends it. */
function chain(actor: FighterSetup, me: FighterState, def: ActionDef | null, events: BattleEvent[]): void {
  if (!actor.combo) return;
  const count = !def ? 0 : me.trail.includes(def.id) ? 1 : Math.min(RULES.combo.most, me.combo + 1);
  if (def) me.trail = [def.id, ...me.trail].slice(0, RULES.combo.memory);
  if (count === me.combo) return;
  me.combo = count;
  events.push({ type: "combo", actor: me.id, count });
}

/** Whoever slipped out of the way strikes back at once. */
function answer(setup: BattleSetup, state: BattleState, id: string, attackerId: string, events: BattleEvent[]): void {
  const it = stateOf(state, attackerId), amount = Math.max(1, blow(setup, state, id, COUNTER, attackerId).damage);
  wound(it, amount);
  events.push({ type: "counter", source: id, target: attackerId, amount, hp: it.hp, shield: it.shield });
  if (setupOf(setup, attackerId).poise && it.broken === 0) press(setup, state, id, attackerId, RULES.poise.counter, events);
}

/** A heavy attack that was expected leaves its user cold, whether it landed or not. */
function vent(me: FighterState, def: ActionDef, events: BattleEvent[]): void {
  if (def.kind !== "heavy" || me.heat === 0) return;
  me.heat = 0;
  events.push({ type: "heat", target: me.id, heat: 0 });
}

function applyTargetEffects(actor: FighterSetup, it: FighterState, def: ActionDef, events: BattleEvent[]): void {
  for (const e of def.effects) {
    if (e.type === "status" && e.on === "target") {
      const overTime = e.status === "bleed" || e.status === "burn";
      afflict(it, e.status, e.turns, overTime ? percent(actor.stats.attack, e.amount) : e.amount, events);
    } else if (e.type === "ring" && def.element) {
      it.ring = def.element;
      events.push({ type: "ring", target: it.id, element: def.element });
    } else if (e.type === "delay") {
      it.readyAt += e.amount;
      events.push({ type: "delay", target: it.id, amount: e.amount });
    }
  }
}

function applySelfEffects(actor: FighterSetup, me: FighterState, effects: readonly Effect[], events: BattleEvent[]): void {
  for (const e of effects) {
    if (e.type === "status" && e.on === "self") afflict(me, e.status, e.turns, e.amount, events);
    else if (e.type === "shield") {
      me.shield = Math.max(me.shield, percent(actor.stats.attack, e.percent));
      events.push({ type: "shield", target: me.id, shield: me.shield });
    } else if (e.type === "announce") {
      me.announced = e.action;
      events.push({ type: "announce", actor: me.id, action: e.action });
    }
  }
}

function resonate(
  setup: BattleSetup, state: BattleState, actor: FighterSetup, targetId: string, r: ResonanceId, damage: number, events: BattleEvent[],
): void {
  const it = stateOf(state, targetId);
  const others = companions(setup, state, targetId);
  const { wildfire, rootbreak, steam, conductionArc } = RULES.resonance;
  if (r === "wildfire") {
    for (const f of [it, others[0]]) if (f && f.hp > 0) afflict(f, "burn", wildfire.turns, percent(actor.stats.attack, wildfire.amount), events);
  } else if (r === "rootbreak") {
    if (it.hp > 0) afflict(it, "sunder", rootbreak.turns, rootbreak.amount, events);
  } else if (r === "steam") {
    if (it.hp > 0) afflict(it, "blind", steam.turns, steam.amount, events);
  } else if (r === "conduction") {
    for (const f of others) {
      const amount = Math.max(1, percent(percent(damage, conductionArc), 100 - coverOf(setup, state, f.id)));
      wound(f, amount);
      events.push({ type: "arc", source: targetId, target: f.id, amount, hp: f.hp, shield: f.shield });
    }
  }
}

/** The right element takes the heat out of a boss. */
function cool(boss: FighterSetup, it: FighterState, def: ActionDef, events: BattleEvent[]): void {
  const heat = boss.boss?.heat;
  if (!heat || def.element !== heat.cooledBy || it.heat === 0 || it.hp <= 0) return;
  it.heat = Math.max(0, it.heat - heat.coolBy);
  events.push({ type: "heat", target: it.id, heat: it.heat });
}

/** Wears down a stance. When it gives way, an announced attack is off, and whoever broke it gets their breath back. */
function press(setup: BattleSetup, state: BattleState, byId: string, targetId: string, amount: number, events: BattleEvent[]): void {
  const it = stateOf(state, targetId), { poise } = RULES;
  if (amount <= 0 || it.hp <= 0) return;
  it.poise = Math.max(0, it.poise - amount);
  if (it.poise > 0) { events.push({ type: "poise", target: it.id, poise: it.poise }); return; }
  it.broken = poise.brokenTurns;
  it.readyAt += poise.brokenDelay;
  events.push({ type: "poiseBreak", target: it.id, cancelled: it.announced });
  it.announced = null;
  const by = stateOf(state, byId), most = setupOf(setup, byId).stats.hp, before = by.hp;
  if (by.hp <= 0) return;
  by.hp = Math.min(most, by.hp + percent(most, poise.recover.hp));
  by.chakra = Math.min(RULES.chakraMax, by.chakra + poise.recover.chakra);
  events.push({ type: "recover", target: by.id, amount: by.hp - before, hp: by.hp, chakra: by.chakra });
}

/** Everybody who has a second wind, and has just lost half of their health, gets it now. */
function rally(setup: BattleSetup, state: BattleState, events: BattleEvent[]): void {
  for (const f of state.fighters) {
    const who = setupOf(setup, f.id);
    if (!who.rally || f.rallied || f.hp <= 0 || f.hp * 100 > who.stats.hp * RULES.rallyAt) continue;
    f.rallied = true;
    // Whoever is off balance stays so: an opening that somebody has fought for is not taken away again
    if (f.broken === 0) f.poise = who.poise ?? 0;
    events.push({ type: "rally", target: f.id, name: who.rally.name, poise: f.poise });
    applySelfEffects(who, f, who.rally.effects, events);
    // An attack that is announced leaves everybody on the other side one turn to answer it
    if (f.announced) f.readyAt = Math.max(f.readyAt, ...state.fighters.filter((x) => x.hp > 0 && setupOf(setup, x.id).side !== who.side).map((x) => x.readyAt + 1));
  }
}

/** Applies damage through any shield. Returns how much the shield took. */
function wound(f: FighterState, damage: number): number {
  const absorbed = Math.min(f.shield, damage);
  f.shield -= absorbed;
  f.hp = Math.max(0, f.hp - (damage - absorbed));
  return absorbed;
}

/** Adds or refreshes a status. Past the limit, the one closest to ending makes room. */
function afflict(f: FighterState, id: StatusId, turns: number, amount: number, events: BattleEvent[]): void {
  const existing = statusOf(f, id);
  if (existing) {
    existing.turns = Math.max(existing.turns, turns);
    existing.amount = Math.max(existing.amount, amount);
  } else {
    const same = f.statuses.filter((s) => isBuff(s.id) === isBuff(id));
    if (same.length >= (isBuff(id) ? RULES.maxBuffs : RULES.maxDebuffs)) {
      const out = same.reduce((a, b) => (b.turns < a.turns ? b : a));
      f.statuses = f.statuses.filter((s) => s !== out);
      events.push({ type: "statusEnd", target: f.id, status: out.id });
    }
    f.statuses.push({ id, turns, amount });
  }
  events.push({ type: "status", target: f.id, status: id, turns });
}

// ───────────── Moving to the next turn ─────────────

function advance(setup: BattleSetup, state: BattleState, events: BattleEvent[]): void {
  for (;;) {
    if (finish(setup, state, events)) return;
    rally(setup, state, events);
    const f = nextUp(state);
    state.clock = Math.max(state.clock, f.readyAt);
    beginTurn(setupOf(setup, f.id), f, events);
    if (f.hp > 0) {
      state.active = f.id;
      return;
    }
  }
}

function beginTurn(fighter: FighterSetup, f: FighterState, events: BattleEvent[]): void {
  f.turns++;
  for (const id of Object.keys(f.cooldowns)) {
    const left = (f.cooldowns[id] ?? 0) - 1;
    if (left > 0) f.cooldowns[id] = left;
    else delete f.cooldowns[id];
  }
  for (const s of f.statuses) {
    if ((s.id === "bleed" || s.id === "burn") && f.hp > 0) {
      f.hp = Math.max(0, f.hp - s.amount);
      events.push({ type: "dot", target: f.id, status: s.id, amount: s.amount, hp: f.hp });
    }
    s.turns--;
  }
  for (const s of f.statuses) if (s.turns <= 0) events.push({ type: "statusEnd", target: f.id, status: s.id });
  f.statuses = f.statuses.filter((s) => s.turns > 0);
  if (f.hp <= 0) return;
  f.chakra = Math.min(RULES.chakraMax, f.chakra + RULES.chakraPerTurn);
  if (f.broken > 0 && --f.broken === 0) {
    f.poise = fighter.poise ?? 0;
    events.push({ type: "poiseBack", target: f.id, poise: f.poise });
  }
  const heat = fighter.boss?.heat;
  if (heat && f.heat < heat.max) {
    f.heat++;
    events.push({ type: "heat", target: f.id, heat: f.heat });
  }
  events.push({ type: "turn", fighter: f.id, chakra: f.chakra });
}

/** Announces defeats and ends the fight when a side has fallen or the action limit is reached. */
function finish(setup: BattleSetup, state: BattleState, events: BattleEvent[]): boolean {
  for (const f of state.fighters) {
    if (f.hp <= 0 && f.readyAt !== DEFEATED) {
      f.readyAt = DEFEATED;
      f.ring = null;
      f.announced = null;
      f.statuses = [];
      f.broken = 0;
      f.shield = 0;
      events.push({ type: "defeat", target: f.id });
    }
  }
  const health = ([0, 1] as const).map((side) => {
    const team = setup.fighters.filter((x) => x.side === side);
    const hp = team.reduce((n, x) => n + stateOf(state, x.id).hp, 0);
    return Math.ceil((hp * 10_000) / team.reduce((n, x) => n + x.stats.hp, 0));
  });
  const [ours = 0, theirs = 0] = health;
  let winner: Outcome | null = null;
  if (ours === 0) winner = 1;
  else if (theirs === 0) winner = 0;
  else if (state.seq >= RULES.actionLimit) winner = ours > theirs ? 0 : ours < theirs || setup.mode === "pve" ? 1 : "draw";
  if (winner === null) return false;
  state.winner = winner;
  state.active = null;
  events.push({ type: "end", winner });
  return true;
}

/** Timeline position of a fallen fighter. A plain number so that state survives JSON. */
const DEFEATED = Number.MAX_SAFE_INTEGER;

const copy = (s: BattleState): BattleState => ({
  ...s,
  fighters: s.fighters.map((f) => ({ ...f, cooldowns: { ...f.cooldowns }, trail: [...f.trail], statuses: f.statuses.map((x) => ({ ...x })) })),
});

// ───────────── Looking ahead ─────────────

export interface TimelineEntry {
  fighter: string;
  at: number;
  /** False once the order depends on choices nobody has made yet. */
  certain: boolean;
}

/**
 * Upcoming turns, assuming standard-time actions. Pass `choice` to see where the active fighter
 * lands after a particular action.
 */
export function timeline(setup: BattleSetup, state: BattleState, count: number, choice?: Action): TimelineEntry[] {
  if (state.active === null) return [];
  const queue = state.fighters
    .filter((f) => f.hp > 0)
    .map((f) => ({ f, setup: setupOf(setup, f.id), at: f.readyAt, seen: 0 }));
  const out: TimelineEntry[] = [];
  const active = queue.find((q) => q.f.id === state.active)!;
  out.push({ fighter: active.f.id, at: state.clock, certain: true });
  const chosen = choice ? actionOf(active.setup, choice.action) : undefined;
  active.at += turnDelay(active.setup, active.f, chosen?.time ?? 100);
  active.seen = chosen ? 0 : 1;
  const delay = chosen?.effects.find((e) => e.type === "delay");
  if (chosen && choice) for (const q of queue) if (q.f.id === choice.target && q !== active) {
    const pressure = poiseDamage(setup, state, chosen, q.f.id);
    q.at += (delay?.amount ?? 0) + (pressure > 0 && pressure >= q.f.poise ? RULES.poise.brokenDelay : 0);
  }
  while (out.length < count) {
    const q = queue.reduce((best, x) => (x.at < best.at ? x : best));
    out.push({ fighter: q.f.id, at: q.at, certain: q.seen === 0 });
    q.at += turnDelay(q.setup, q.f, 100);
    q.seen++;
  }
  return out;
}
