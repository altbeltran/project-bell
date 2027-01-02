import { DISCIPLINES, MISSIONS, actionsFor } from "@bell/content";
import { ELEMENTS } from "@bell/engine";
import type { ActionDef } from "@bell/engine";

/** Everything that anybody can do in a fight: each style with each pair of elements, and every foe of every mission. */
export const EVERY_ACTION: readonly ActionDef[] = [
  ...new Map([
    ...DISCIPLINES.flatMap((d) => ELEMENTS.flatMap((first) => ELEMENTS.filter((e) => e !== first).flatMap((second) => actionsFor(d, [first, second])))),
    ...MISSIONS.flatMap((m) => m.stages.flatMap((s) => s.foes().flatMap((f) => [...f.actions]))),
  ].map((a) => [`${a.id}/${a.element}`, a])).values(),
];
export const ACTION_IDS: readonly string[] = [...new Set(EVERY_ACTION.map((a) => a.id))];
