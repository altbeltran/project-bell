import type { ResonanceId, StatusId } from "@bell/engine";
import type { Edge, Extra, SoundName } from "./sounds.ts";

// Which recordings stand for which sound, under the ids of art/audio/effects.ts. What is not here is always calculated:
// menus, hand signs and bells belong together, and a stranger among them would be heard at once.

type Names = { readonly [N in SoundName]?: (...extra: Extra<N>) => readonly string[] };
const NAMES: Names = {
  swing: (edge) => [`swing-${edge}`], hit: (edge, element, _heavy, crit) => (element ? [] : [`hit-${edge ?? "blunt"}`, ...(crit ? ["critical"] : [])]),
  miss: () => ["miss"], dodge: () => ["dodge"], guard: () => ["guard"], block: () => ["block"], counter: () => ["counter"], gather: () => ["charge"],
  ward: () => ["shield-up"], shatter: () => ["shield-break"], poise: () => ["poise-break"], steady: () => ["poise-back"], rally: () => ["rally"],
  condition: (id: StatusId) => [id], burn: () => ["burn"], bleed: () => ["bleed"], delay: () => ["delay"], heal: () => ["heal"], warn: () => ["warn"], charged: () => ["charged"],
  resonance: (_from, _into, id?: ResonanceId) => (id ? [`resonance-${id}`] : []), finalToll: () => ["toll"],
  boss: () => ["boss-intro"], fall: (big) => [big ? "boss-fall" : "fall"], won: () => ["victory"], lost: () => ["defeat"],
};
export const recordedFor = <N extends SoundName>(name: N, extra: Extra<N>): readonly string[] => (NAMES[name] as ((...e: Extra<N>) => readonly string[]) | undefined)?.(...extra) ?? [];
export const EDGES: readonly Edge[] = ["blade", "blunt", "paper", "claw"];
