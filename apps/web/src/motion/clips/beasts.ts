import type { CreatureId } from "../../art/creatures.ts";
import { KILN_STANCE } from "../beasts.ts";
import { REST, compile } from "../pose.ts";
import type { Clip, Pose } from "../pose.ts";
import { HOUND_GUARD, HOUND_MOVES } from "./hound.ts";
import { KILN_GUARD, KILN_MOVES } from "./kiln.ts";
import { MOTH_GUARD, MOTH_MOVES } from "./moth.ts";
import { SENTINEL_GUARD, SENTINEL_MOVES } from "./sentinel.ts";
import type { Moves } from "./styles.ts";

// Beasts have the same list of movements as people, so a fight can treat them alike and wait for the same marks. How they
// do them is their own, and so is a movement for each of their attacks.

const KINDS: Record<CreatureId, { stance: Pose; guard: Partial<Pose>; moves: Record<string, Clip> }> = {
  hound: { stance: REST, guard: HOUND_GUARD, moves: HOUND_MOVES }, moth: { stance: REST, guard: MOTH_GUARD, moves: MOTH_MOVES },
  sentinel: { stance: REST, guard: SENTINEL_GUARD, moves: SENTINEL_MOVES }, "kiln-mother": { stance: KILN_STANCE, guard: KILN_GUARD, moves: KILN_MOVES },
};
const made = new Map<CreatureId, Moves>();
export function beastMoves(id: CreatureId): Moves {
  const known = made.get(id); if (known) return known;
  const { stance, guard, moves } = KINDS[id], all = Object.fromEntries(Object.entries(moves).map(([name, clip]) => [name, compile(name, clip, name === "brace" || name === "block" ? { ...stance, ...guard } : stance)])) as Moves;
  made.set(id, all);
  return all;
}
export const stanceOfBeast = (id: CreatureId): Pose => KINDS[id].stance;
