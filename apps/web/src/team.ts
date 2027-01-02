import { DISCIPLINES, PARTNERS, formatById, suggestRows } from "@bell/content";
import type { FormatId, Partner } from "@bell/content";
import type { StartTeamBattle } from "@bell/contracts";
import { ELEMENTS } from "@bell/engine";

// A team for practice, while it is being put together. The server checks it again and finds the rivals.

/** The gates of the arena, by the word after "#/training/". Without one it is the first. */
export type Gate = "pvp" | "ai" | "practice";
/** "teams" is what the second gate was called before, and somebody may have kept the address. */
export const gateOf = (word: string | undefined): Gate => (word === "practice" ? "practice" : word === "ai" || word === "teams" ? "ai" : "pvp");
/** Where to choose another fight after this one, which was no mission. */
export const roomAfter = (encounter: string): string => `training/${formatById(encounter) ? "ai" : "practice"}`;

export type Plan = StartTeamBattle;
type Ally = Plan["allies"][number];
type Own = Pick<Plan, "discipline" | "elements">;

const placed = (plan: Plan): Plan => {
  const [own, ...rows] = suggestRows([plan.discipline, ...plan.allies.map((a) => a.discipline)]);
  return { ...plan, row: own!, allies: plan.allies.map((a, i) => ({ ...a, row: rows[i]! })) };
};
/** Another one for the team: nobody who is already in it, and the discipline that it has the fewest of. Taijutsu comes first, because it protects the others. */
function another(plan: Own & { allies: readonly Ally[] }): Ally {
  const team = [plan.discipline, ...plan.allies.map((a) => a.discipline)], count = (d: Ally["discipline"]) => team.filter((x) => x === d).length, n = plan.allies.length;
  const discipline = (["warden", "weaver", "veil", "edge"] as const).reduce((best, d) => (count(d) < count(best) ? d : best));
  return { partner: PARTNERS.find((p) => !plan.allies.some((a) => a.partner === p))!, discipline, elements: [ELEMENTS[(n * 2 + 4) % 5]!, ELEMENTS[(n * 2 + 1) % 5]!], row: "back" };
}
/** The same people in a bigger or smaller team, and everybody where they are of most use. */
export function resize(plan: Own & { allies: readonly Ally[] }, format: FormatId): Plan {
  const allies = plan.allies.slice(0, formatById(format)!.size - 1);
  while (allies.length < formatById(format)!.size - 1) allies.push(another({ ...plan, allies }));
  return placed({ format, discipline: plan.discipline, elements: plan.elements, row: "front", allies });
}
/** Other allies with other styles. `pick(n)` returns a whole number from 0 to n - 1. */
export function shuffled(plan: Plan, pick: (n: number) => number): Plan {
  const names: Partner[] = [...PARTNERS];
  return placed({ ...plan, allies: plan.allies.map((a) => {
    const first = pick(ELEMENTS.length), second = (first + 1 + pick(ELEMENTS.length - 1)) % ELEMENTS.length;
    return { ...a, partner: names.splice(pick(names.length), 1)[0]!, discipline: DISCIPLINES[pick(DISCIPLINES.length)]!, elements: [ELEMENTS[first]!, ELEMENTS[second]!] };
  }) });
}
/** Somebody has to stand in front: whether this one may step back. 0 is the player, and then the allies in order. */
export const mayStepBack = (plan: Plan, who: number): boolean => [plan, ...plan.allies].some((m, i) => i !== who && m.row === "front");
/** Changes one of the team. Whoever is chosen twice changes places with the other. */
export function change(plan: Plan, who: number, to: Partial<Ally>): Plan {
  if (who === 0) { const { partner: _, ...own } = to; return { ...plan, ...own }; }
  const was = plan.allies[who - 1]!;
  return { ...plan, allies: plan.allies.map((a, i) => (i === who - 1 ? { ...a, ...to } : to.partner && a.partner === to.partner ? { ...a, partner: was.partner } : a)) };
}
