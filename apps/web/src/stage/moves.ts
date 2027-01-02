import type { ActionDef, BattleEvent } from "@bell/engine";
import type { Body } from "../art/cast.ts";
import { castsFromAfar } from "../art/person.ts";
import { clamp, lerp } from "../motion/bend.ts";
import { SHARED, beastMoves, movesFor } from "../motion/clips.ts";
import type { ClipName, Move, Moves } from "../motion/clips.ts";
import type { Mark } from "../motion/pose.ts";

// Which movement shows what. The fight says what happened, this table says how it looks, and the stage plays it. It
// knows no pictures, so that tests can go through every action and every event of the game.

/** How somebody carries out an action: where they are when it lands, and the movement that brings it there. */
export type Way =
  /** Runs up, strikes, and leaps back. */
  | { kind: "dash"; clip: "strike" }
  /** One movement from the first pose to the blow, with the way across in the middle of it: a great leap, or any attack of a foe. */
  | { kind: "leap"; clip: Move }
  /** Sent off from where they stand. */
  | { kind: "send"; clip: Move }
  /** Nobody else is touched. A stance is kept for as long as its status lasts. */
  | { kind: "self"; clip: Move };

export const ease = {
  out: (t: number) => 1 - (1 - t) ** 3,
  in: (t: number) => t ** 3,
  inOut: (t: number) => (t < 0.5 ? 4 * t ** 3 : 1 - (-2 * t + 2) ** 3 / 2),
  /** Gets going and comes to rest within a few pictures, and is fast in between. */
  glide: (t: number) => lerp(t, t * t * (3 - 2 * t), 0.72),
};
/** How far `t` has come between two moments, so that one long movement can be made of several that overlap. */
export const part = (t: number, from: number, to = 1) => clamp((t - from) / (to - from), 0, 1);

/** So much power, in percent of attack, that the whole body goes into it. */
export const GREAT = 180;

const movesOfBody = (body: Body): Moves => ("person" in body ? movesFor(body.person.tool) : beastMoves(body.creature));
const has = (moves: Moves, clip: Move, mark: Mark): boolean => moves[clip]?.marks?.some((m) => m.mark === mark) ?? false;

export function wayOf(def: ActionDef, body: Body): Way {
  const moves = movesOfBody(body), own = def.id as Move;
  if (def.kind === "charge" || def.kind === "windup") return { kind: "self", clip: "charge" };
  // Dodging is a guard by its rules, but nobody stands still for it
  if (def.id === "dodge") return { kind: "self", clip: "dodge" };
  if (def.kind === "guard") return { kind: "self", clip: "block" };
  // Foes have a movement for each of their attacks, with the name of the attack
  if (own in moves && !(own in SHARED)) return { kind: has(moves, own, "impact") ? "leap" : def.target === "self" ? "self" : "send", clip: own } as Way;
  if (def.target === "self") return { kind: "self", clip: "seal" };
  if (def.kind === "ultimate") return { kind: "leap", clip: "special" };
  // Seals are cast from where you stand. So is everything that belongs to paper, fans, dust and fire
  const caster = "person" in body && castsFromAfar(body.person) && def.kind !== "strike", great = def.power >= GREAT;
  if (caster || def.effects.some((e) => e.type === "ring" || e.type === "detonate")) return { kind: "send", clip: great ? "cast-heavy" : "cast" };
  return great ? { kind: "leap", clip: "special" } : has(moves, "strike", "leap") ? { kind: "leap", clip: "strike" } : { kind: "dash", clip: "strike" };
}

/** What the one concerned does when something happens to them. Null where words and lights say enough, and why. */
export const REPLIES: { [K in BattleEvent["type"]]: ((e: Extract<BattleEvent, { type: K }>, at: { heavy: boolean; guarding: boolean }) => ClipName) | null } = {
  hit: (e, { heavy, guarding }) => (guarding || e.absorbed > e.amount ? "brace" : heavy ? "hit-heavy" : "hit"),
  miss: () => "dodge",
  dot: () => "hit",
  riposte: () => "hit",
  arc: () => "hit",
  counter: () => "hit",
  shieldBreak: () => "brace",
  poiseBreak: () => "hit-heavy",
  announce: () => "charge",
  rally: () => "charge",
  defeat: () => "defeat",
  end: () => "victory",
  // Shown by whoever acts, in wayOf
  action: null,
  // A guard changes the stance, see stanceOf. All others come with a blow that has been shown already
  status: null, statusEnd: null, delay: null, ring: null,
  // These light up around somebody who has just made a seal, or is about to be struck
  shield: null, resonance: null, heat: null,
  // The bar under the feet, the counter beside the portrait and a few lights say enough
  poise: null, poiseBack: null, recover: null, combo: null,
  // Everybody is back in their place and gets ready
  turn: null,
};

/** What somebody does while nothing happens to them. */
export const stanceOf = (a: { charging: boolean; bracing: boolean }): "charge" | "block" | "idle" => (a.charging ? "charge" : a.bracing ? "block" : "idle");

/** How an action ends for the one it is meant for. */
export type Fate = "hit" | "evade" | "miss";
/** What `events`, which tell the rest of an action, will do to `target`. Whoever gets out of the way already moves while the blow is coming. */
export function fateOf(events: readonly BattleEvent[], target: string): Fate {
  for (const e of events) {
    if (e.type === "action" || e.type === "turn") break;
    if ((e.type === "hit" || e.type === "miss") && e.target === target) return e.type === "hit" ? "hit" : e.reason === "evade" ? "evade" : "miss";
  }
  return "hit";
}
export const evades = (events: readonly BattleEvent[], target: string): boolean => fateOf(events, target) === "evade";
