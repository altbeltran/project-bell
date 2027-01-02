import type { ActionDef, BattleEvent, Element } from "@bell/engine";
import { jutsuSound } from "./jutsu-sounds.ts";
import type { Moment } from "./jutsu-sounds.ts";
import type { Edge, Extra, SoundName } from "./sounds.ts";
import type { CryId } from "./voice.ts";

// Which event of a fight is heard as what. Every event comes from the server, after it has been decided: nothing here is
// guessed, and nothing here can change a result. The stage plays these at the right moment of each movement.

/** What somebody says when something has just turned out well. */
export type ReactionId = "crit" | "evade" | "counter" | "resonance";
type At = "source" | "target";
export type Cue =
  | { readonly kind: "sound"; readonly name: SoundName; readonly with: readonly unknown[]; readonly at: At | null }
  | { readonly kind: "jutsu"; readonly id: string; readonly moment: Moment; readonly element: Element | null; readonly at: At }
  | { readonly kind: "cry"; readonly cry: CryId; readonly at: At; readonly often?: number; readonly delay?: number; readonly gain?: number }
  | { readonly kind: "react"; readonly reaction: ReactionId; readonly at: At; readonly often: number; readonly delay: number };

/** What the stage knows about the moment, beyond the event itself. */
export interface Scene {
  /** What the blow is struck with. */
  readonly edge: Edge;
  /** The action that is being shown, until the next one begins. */
  readonly action: ActionDef | null;
  /** A hard blow, or somebody large who falls. */
  readonly heavy: boolean;
  /** Whether the one who acts, or is acted on, is the player. */
  readonly mine: boolean;
}

const play = <N extends SoundName>(at: At | null, name: N, ...extra: Extra<N>): Cue => ({ kind: "sound", name, with: extra, at });
const cry = (at: At, what: CryId, more: { often?: number; delay?: number; gain?: number } = {}): Cue => ({ kind: "cry", at, cry: what, ...more });
const react = (at: At, reaction: ReactionId, often: number, delay: number): Cue => ({ kind: "react", at, reaction, often, delay });

/** Events that are silent on purpose, and why. */
export const SILENT: Partial<Record<BattleEvent["type"], string>> = {
  turn: "The player's own turn is announced by the screen, once everything before it has been shown",
  action: "Heard in several moments of its movement: see callOf and the moments of each jutsu",
  statusEnd: "Something that stops is missed, and not heard",
  poise: "Happens with every blow. Only the breaking of a stance is heard",
};

/** Everything that is heard for one event, in the order in which it is asked for. */
export function cuesOf(e: BattleEvent, { edge, action, heavy, mine }: Scene): readonly Cue[] {
  switch (e.type) {
    case "turn": case "action": case "statusEnd": case "poise": return [];
    case "hit": {
      // A jutsu with a sound of its own needs only the body beneath it, and not the weapon as well
      const jutsu = (["impact", "finish"] as const).filter((m) => action && jutsuSound(action.id, m)).map((moment): Cue => ({ kind: "jutsu", id: action!.id, moment, element: action!.element, at: "target" }));
      return [
        // A shield that takes the whole blow rings, and nobody is hurt
        ...(e.absorbed > 0 ? [play("target", "block")] : []),
        ...(e.amount > 0 ? [play("target", "hit", jutsu.length ? null : edge, jutsu.length ? null : (action?.element ?? null), heavy, e.crit)] : []),
        ...jutsu,
        e.amount > 0 ? cry("target", heavy ? "agony" : "hurt", { often: heavy ? 1 : 0.7, delay: 0.05 }) : cry("target", "brace", { delay: 0.03 }),
        ...(e.crit ? [react("source", "crit", 0.7, 0.35)] : []),
      ];
    }
    case "miss": return e.reason === "evade" ? [play("target", "miss"), play("target", "dodge"), cry("target", "hop", { delay: 0.05 }), react("target", "evade", 0.5, 0.3)] : [play("target", "miss")];
    case "counter": return [play("target", "counter"), play("target", "hit", edge, null, false, false), cry("target", "hurt", { delay: 0.05 }), react("source", "counter", 0.8, 0.3)];
    case "riposte": return [play("source", "block"), play("target", "hit", "blunt", null, false, false), cry("target", "hurt", { often: 0.6, delay: 0.04 })];
    case "arc": return [play("target", "strike", "storm", false), cry("target", "hurt", { often: 0.6, delay: 0.04 })];
    case "dot": return [play("target", e.status), cry("target", "hurt", { often: 0.5, gain: 0.7 })];
    case "resonance": return [play("target", "resonance", e.from, e.into, e.resonance), react("source", "resonance", 0.6, 0.35)];
    case "ring": return [play(null, "ring", e.element)];
    // Raising a guard is an action, and has been heard already
    case "status": return e.status === "guard" ? [] : [play("target", "condition", e.status)];
    case "shield": return [play("target", "ward")];
    case "shieldBreak": return [play("target", "shatter"), cry("target", "hurt", { delay: 0.05 })];
    case "delay": return [play("target", "delay")];
    case "announce": return [play("source", "warn"), cry("source", "gather", { delay: 0.1 })];
    case "poiseBreak": return [play("target", "poise"), cry("target", "agony", { delay: 0.08 })];
    case "poiseBack": return [play("target", "steady"), cry("target", "brace", { gain: 0.8 })];
    case "recover": return [play("target", "heal")];
    case "rally": return [play("target", "rally"), cry("target", "roar", { delay: 0.28 })];
    case "combo": return e.count > 1 && mine ? [play(null, "combo", e.count)] : [];
    case "heat": return e.heat > 0 ? [play("target", "heat", e.heat)] : [];
    case "defeat": return [play("target", "fall", heavy), cry("target", "fall")];
    // One voice is enough for a victory, and nobody wants to hear the foe laugh. The melody belongs to the screen
    case "end": return mine ? [cry("source", "won", { delay: 0.25 })] : [];
  }
}

/** What somebody calls out as they act, if they have no line of their own for it or have just said it. */
export const callOf = ({ kind, power }: ActionDef, great: number): CryId =>
  kind === "ultimate" ? "gather" : kind === "charge" ? "gather" : kind === "guard" ? "brace" : kind === "strike" ? "strike" : power === 0 ? "brace" : power >= great ? "mighty" : "cast";

/** How important a voice is. The higher one is heard, see the desk. */
export const RANK: Record<CryId | "jutsu" | "great" | "ultimate" | "reaction", number> = {
  hop: 1, brace: 1, hurt: 1, strike: 1, cast: 2, gather: 2, scoff: 3, mighty: 3, agony: 3, reaction: 2, jutsu: 4, fall: 4, great: 5, roar: 5, won: 5, ultimate: 6,
};
