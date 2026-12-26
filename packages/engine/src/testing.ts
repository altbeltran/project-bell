import { applyAction, createBattle } from "./battle.ts";
import { chooseAction } from "./ai.ts";
import type { BattleSetup, BattleState, Rng } from "./types.ts";

/**
 * Fast, predictable randomness for tests and simulations. Never use it for real fights: anyone who
 * knows the seed can predict every roll. The server has its own generator.
 */
export function seededRng(seed: number): Rng {
  const mix = (n: number) => {
    let h = Math.imul(n ^ (n >>> 16), 0x85ebca6b);
    h = Math.imul(h ^ (h >>> 13), 0xc2b2ae35);
    return (h ^ (h >>> 16)) >>> 0;
  };
  const base = mix(seed + 0x9e3779b9);
  return {
    combat: (i) => mix(mix(base + Math.imul(i + 1, 0x9e3779b1)) ^ 0x5bd1e995),
    ai: (i) => mix(mix(base ^ Math.imul(i + 1, 0x85ebca77)) ^ 0x1b873593),
  };
}

/** Plays a whole fight with the AI on both sides. */
export function autoBattle(setup: BattleSetup, rng: Rng, onAction?: (action: string) => void): BattleState {
  let { state } = createBattle(setup, rng);
  while (state.winner === null) {
    const action = chooseAction(setup, state, rng);
    onAction?.(action.action);
    ({ state } = applyAction(setup, state, action, rng));
  }
  return state;
}
