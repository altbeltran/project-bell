import { ELEMENTS } from "./types.ts";
import type { BattleSetup, Element, ResonanceId } from "./types.ts";

/** Saved with every fight. Change it whenever the same inputs could give a different result. */
export const ENGINE_VERSION = "4";

export const RULES = {
  chakraMax: 100,
  chakraStart: 40,
  chakraPerTurn: 10,
  /** Offsets the advantage of acting first. Between two teams only one fighter gets it. */
  secondMoverChakra: 10,
  gaugeMax: 100,
  gaugePerAction: 15,
  critPercent: 150,
  /** Damage varies from 96% to 104%. */
  varianceMin: 96,
  varianceSpan: 9,
  /** From this own turn onward, damage climbs so that every fight ends. */
  suddenDeathTurn: 30,
  suddenDeathStep: 10,
  /** Hard stop. The side with more health left, by percentage, wins. If both have the same, a ranked fight is a draw. */
  actionLimit: 400,
  maxBuffs: 3,
  maxDebuffs: 3,
  riposteCut: 20,
  openingSpread: 40,
  resonance: {
    overtone: 125,
    /** Added to the triggering hit by every two-element resonance. */
    pair: 110,
    /** Conduction and Shatter fall back to this when there is nobody to jump to, or no shield to break. */
    fallback: 125,
    conductionArc: 40,
    wildfire: { turns: 3, amount: 16 },
    rootbreak: { turns: 3, amount: 30 },
    steam: { turns: 2, amount: 25 },
  },
  poise: {
    /** What a blow that lands takes from the stance, and what comes on top of it. */
    hit: 6, great: 6, strong: 8, resonance: 24, ultimate: 30, counter: 10,
    /** So much power, in percent of attack, makes a blow great. */
    greatPower: 180,
    /** Percent of the damage that gets through to somebody who stands firm, and to somebody off balance. */
    firm: 80, broken: 140,
    brokenTurns: 3, brokenDelay: 40,
    /** What whoever breaks a stance gets back, in percent of their health, and in chakra. */
    recover: { hp: 8, chakra: 20 },
  },
  /** Each step makes the next new attack so much stronger, in percent. An attack is new if it was not among the last `memory`. */
  combo: { most: 5, step: 6, memory: 2 },
  /** Percent less damage in the back row. Whoever stands in front covers so many behind in full; with more behind, the cover gets thinner. */
  cover: { percent: 22, each: 2 },
  /** Percent of attack that answers a dodged blow. */
  counterPower: 50,
  /** Percent of health at which the second wind comes. */
  rallyAt: 50,
} as const;

/** Percent multipliers for an attack with, and against, the elemental cycle. */
const MATCHUP: Record<BattleSetup["mode"], { strong: number; weak: number }> = {
  pve: { strong: 125, weak: 85 },
  ranked: { strong: 105, weak: 97 },
};

export function matchup(attack: Element | null, defender: Element | undefined): "strong" | "weak" | null {
  if (!attack || !defender) return null;
  const step = (ELEMENTS.indexOf(defender) - ELEMENTS.indexOf(attack) + ELEMENTS.length) % ELEMENTS.length;
  return step === 1 ? "strong" : step === ELEMENTS.length - 1 ? "weak" : null;
}

export const matchupPercent = (mode: BattleSetup["mode"], m: "strong" | "weak" | null): number => (m ? MATCHUP[mode][m] : 100);

const PAIRS: Record<string, ResonanceId> = {
  "ember+thorn": "wildfire",
  "thorn+stone": "rootbreak",
  "stone+storm": "shatter",
  "storm+tide": "conduction",
  "tide+ember": "steam",
};

/** The resonance set off when `into` strikes a target ringing with `from`, in either order. */
export function resonanceOf(from: Element | null, into: Element | null): ResonanceId | null {
  if (!from || !into) return null;
  if (from === into) return "overtone";
  return PAIRS[`${from}+${into}`] ?? PAIRS[`${into}+${from}`] ?? null;
}
