/** Each element beats the next one in the list; the last beats the first. */
export const ELEMENTS = ["ember", "thorn", "stone", "storm", "tide"] as const;
export type Element = (typeof ELEMENTS)[number];

export type Side = 0 | 1;

export const BUFFS = ["guard", "might", "evade", "riposte"] as const;
export const DEBUFFS = ["bleed", "burn", "slow", "sunder", "blind"] as const;
export type StatusId = (typeof BUFFS)[number] | (typeof DEBUFFS)[number];

export type ResonanceId = "wildfire" | "rootbreak" | "shatter" | "conduction" | "steam" | "overtone";

/** Percentages are whole numbers: 25 means 25%. */
export type Effect =
  /** For bleed and burn, `amount` is percent of the attacker's attack, dealt each turn. */
  | { type: "status"; status: StatusId; turns: number; amount: number; on: "self" | "target" }
  /** Absorbs damage equal to this percent of the user's attack. */
  | { type: "shield"; percent: number }
  /** Leaves the target ringing with this action's element. */
  | { type: "ring" }
  /** Sets off a resonance if the target rings with a matching element. */
  | { type: "detonate" }
  /** Pushes the target's next turn back on the timeline. */
  | { type: "delay"; amount: number }
  /** Extra damage against a target with any debuff. */
  | { type: "exploit"; percent: number }
  /** Commits the user to a named action on its next turn, visible to everyone. */
  | { type: "announce"; action: string };

export interface ActionDef {
  id: string;
  name: string;
  kind: "strike" | "guard" | "jutsu" | "ultimate" | "windup" | "heavy";
  element: Element | null;
  /** Percent of attack. Zero for actions that deal no direct damage. */
  power: number;
  /** Chakra spent. Negative values restore it. */
  chakra: number;
  /** Own turns before it can be used again. */
  cooldown: number;
  /** Timeline cost: 100 is standard, lower acts again sooner. */
  time: number;
  target: "enemy" | "self";
  effects: readonly Effect[];
}

export interface Stats {
  hp: number;
  attack: number;
  defence: number;
  speed: number;
  /** Percent chance. */
  crit: number;
}

export interface BossSetup {
  poise: number;
  /** Announces `heavy` with `windup` on every nth own turn. */
  windup: string;
  heavy: string;
  every: number;
  /** Damage climbs each turn until cooled by an element, or by a guarded heavy. */
  heat?: { step: number; max: number; cooledBy: Element; coolBy: number };
}

export interface FighterSetup {
  id: string;
  name: string;
  side: Side;
  controller: "player" | "ai";
  /** The first element also sets which attacks hurt this fighter more. */
  elements: readonly Element[];
  stats: Stats;
  actions: readonly ActionDef[];
  boss?: BossSetup;
}

/** Everything fixed for the whole fight. Saved once, so later content changes cannot alter it. */
export interface BattleSetup {
  mode: "pve" | "ranked";
  fighters: readonly FighterSetup[];
}

export interface Status {
  id: StatusId;
  /** Counts down at the start of the owner's turn. */
  turns: number;
  /** Percent, except bleed and burn, which store damage per turn. */
  amount: number;
}

export interface FighterState {
  id: string;
  hp: number;
  chakra: number;
  gauge: number;
  shield: number;
  /** Timeline position of the next turn. */
  readyAt: number;
  turns: number;
  cooldowns: Record<string, number>;
  statuses: Status[];
  ring: Element | null;
  poise: number;
  heat: number;
  announced: string | null;
}

/** Everything that changes during a fight. */
export interface BattleState {
  /** Number of actions applied so far. */
  seq: number;
  /** Number of combat rolls used so far. */
  rolls: number;
  clock: number;
  /** Whose turn it is; null once the fight is over. */
  active: string | null;
  winner: Side | null;
  fighters: FighterState[];
}

export interface Action {
  actor: string;
  action: string;
  target: string;
}

/**
 * Source of randomness, supplied by the caller. Each method must return the same unsigned 32-bit
 * integer for the same index, which is what makes replays exact.
 */
export interface Rng {
  combat(index: number): number;
  ai(index: number): number;
}

export type BattleEvent =
  | { type: "turn"; fighter: string; chakra: number }
  | { type: "action"; actor: string; action: string; target: string }
  | { type: "hit"; source: string; target: string; amount: number; absorbed: number; crit: boolean; matchup: "strong" | "weak" | null; hp: number; shield: number }
  | { type: "miss"; source: string; target: string; reason: "evade" | "blind" }
  | { type: "dot"; target: string; status: "bleed" | "burn"; amount: number; hp: number }
  | { type: "riposte"; source: string; target: string; amount: number; hp: number }
  | { type: "arc"; source: string; target: string; amount: number; hp: number; shield: number }
  | { type: "status"; target: string; status: StatusId; turns: number }
  | { type: "statusEnd"; target: string; status: StatusId }
  | { type: "shield"; target: string; shield: number }
  | { type: "shieldBreak"; target: string }
  | { type: "ring"; target: string; element: Element }
  | { type: "resonance"; target: string; resonance: ResonanceId; from: Element; into: Element }
  | { type: "delay"; target: string; amount: number }
  | { type: "announce"; actor: string; action: string }
  | { type: "poiseBreak"; target: string; cancelled: string | null }
  | { type: "heat"; target: string; heat: number }
  | { type: "defeat"; target: string }
  | { type: "end"; winner: Side };
