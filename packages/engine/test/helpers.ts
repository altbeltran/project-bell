import type { Action, ActionDef, BattleSetup, BattleState, FighterSetup, Rng, Stats } from "../src/index.ts";
import { applyAction, createBattle } from "../src/index.ts";

export const stats = (s: Partial<Stats> = {}): Stats => ({ hp: 1000, attack: 100, defence: 0, speed: 100, crit: 0, ...s });

export const move = (a: Partial<ActionDef> & { id: string }): ActionDef => ({
  name: a.id, kind: "jutsu", element: null, power: 0, chakra: 0, cooldown: 0, time: 100, target: "enemy", effects: [], ...a,
});
export const HIT = move({ id: "hit", kind: "strike", power: 100 });
export const WAIT = move({ id: "wait", target: "self" });

export const fighter = (f: Partial<FighterSetup> & { id: string; side: 0 | 1 }): FighterSetup => ({
  name: f.id, controller: "player", elements: ["ember"], stats: stats(), actions: [HIT, WAIT], ...f,
});

/** No critical hits, no misses, exactly 100% damage. `a` always acts first. */
export const plain: Rng = { combat: (i) => (i === 0 ? 0 : i === 1 ? 1 : i % 4 === 1 ? 4 : 99), ai: () => 0 };

export const duel = (a: Partial<FighterSetup>, b: Partial<FighterSetup> = {}, mode: BattleSetup["mode"] = "pve"): BattleSetup => ({
  mode, fighters: [fighter({ ...a, id: "a", side: 0 }), fighter({ ...b, id: "b", side: 1 })],
});

export class Bout {
  setup: BattleSetup;
  state: BattleState;
  rng: Rng;
  constructor(setup: BattleSetup, rng: Rng = plain) {
    this.setup = setup;
    this.rng = rng;
    this.state = createBattle(setup, rng).state;
  }
  do(actor: string, action: string, target = actor === "a" ? "b" : "a") {
    const def = this.setup.fighters.find((f) => f.id === actor)?.actions.find((x) => x.id === action);
    const step = applyAction(this.setup, this.state, { actor, action, target: def?.target === "self" ? actor : target } satisfies Action, this.rng);
    this.state = step.state;
    return step.events;
  }
  of(id: string) {
    return this.state.fighters.find((f) => f.id === id)!;
  }
}
