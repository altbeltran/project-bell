// Plays random legal moves until every fight ends, checking the rules after each one.
// Run: npm run fuzz [-- fights]. Uses several processor cores.
import { availableParallelism } from "node:os";
import { Worker, isMainThread, parentPort, workerData } from "node:worker_threads";
import { DISCIPLINES, ENCOUNTERS, FORMATS, LEVEL_CAP, MISSIONS, setupEncounter, teamFight } from "@bell/content";
import type { Member } from "@bell/content";
import { ELEMENTS, RULES, applyAction, coverOf, createBattle, legalActions, setupOf } from "@bell/engine";
import type { BattleSetup, BattleState, Element } from "@bell/engine";
import { seededRng } from "@bell/engine/testing";
import { missionSetup } from "./typical.ts";

export function checkInvariants(setup: BattleSetup, s: BattleState): string | null {
  for (const f of s.fighters) {
    const max = setupOf(setup, f.id).stats.hp;
    const numbers = [f.hp, f.chakra, f.gauge, f.shield, f.readyAt, f.turns, f.poise, f.broken, f.combo, f.heat, ...Object.values(f.cooldowns), ...f.statuses.flatMap((x) => [x.turns, x.amount])];
    if (!numbers.every((n) => Number.isSafeInteger(n) && n >= 0)) return `${f.id} has a negative or fractional value`;
    if (f.hp > max) return `${f.id} has more than full health`;
    const stance = setupOf(setup, f.id).poise ?? 0;
    if (f.poise > stance || (stance > 0 && f.hp > 0 && (f.poise === 0) !== (f.broken > 0))) return `${f.id} has a stance that is neither whole nor broken`;
    if (f.combo > RULES.combo.most || f.trail.length > RULES.combo.memory) return `${f.id} has an endless combo`;
    if (f.chakra > RULES.chakraMax || f.gauge > RULES.gaugeMax) return `${f.id} exceeds a resource limit`;
    if (f.statuses.length > RULES.maxBuffs + RULES.maxDebuffs) return `${f.id} has too many statuses`;
    if (new Set(f.statuses.map((x) => x.id)).size !== f.statuses.length) return `${f.id} has a duplicate status`;
  }
  if ((s.active === null) !== (s.winner !== null)) return "someone is active in a finished fight, or nobody in a running one";
  if (s.winner === "draw" && (setup.mode !== "ranked" || s.seq < RULES.actionLimit)) return "a draw where there can be none";
  if (s.active && s.fighters.find((f) => f.id === s.active)!.hp <= 0) return "a fallen fighter is active";
  // One fighter for each action is enough: over a fight everybody has their turn
  const cover = s.active ? coverOf(setup, s, s.active) : 0;
  if (!Number.isInteger(cover) || cover < 0 || cover > RULES.cover.percent || (cover > 0 && setupOf(setup, s.active!).row !== "back")) return `${s.active} has an impossible cover of ${cover}`;
  return null;
}

/** Two random teams in random places. Somebody always stands in front, because the engine insists on it. */
function randomTeams(pick: (i: number, n: number) => number): BattleSetup {
  const { size } = FORMATS[1 + pick(1, FORMATS.length - 1)]!;
  const team = (side: number) => {
    const ahead = pick(200 + side, size);
    return Array.from({ length: size }, (_, i): Member => {
      const at = 10 + 50 * side + 5 * i, first = pick(at, 5), elements = [ELEMENTS[first]!, ELEMENTS[(first + 1 + pick(at + 1, 4)) % 5]!] as const;
      return { name: `Fuzz ${i}`, controller: "ai", discipline: DISCIPLINES[pick(at + 2, 4)]!, elements, row: i === ahead || pick(at + 3, 2) ? "front" : "back" };
    });
  };
  return teamFight([team(0), team(1)]);
}

export function fuzzFight(seed: number): { actions: number; error: string | null } {
  const rng = seededRng(seed), pick = (i: number, n: number) => rng.ai(1e6 + i) % n;
  const all: Element[] = [...ELEMENTS], [one] = all.splice(pick(0, 5), 1), two = all[pick(1, 4)]!;
  const discipline = DISCIPLINES[pick(3, 4)]!, elements: [Element, Element] = [one!, two], mission = MISSIONS[pick(5, MISSIONS.length)]!;
  // Every tenth fight is one between teams, which takes several times as long. Half of the others are practice at full strength, half are mission stages with characters of any level
  const setup = seed % 10 === 4 ? randomTeams(pick) : seed % 2 ? setupEncounter(ENCOUNTERS[pick(2, ENCOUNTERS.length)]!, { discipline, elements }, "Fuzz", (n) => pick(4 + n, n))
    : missionSetup(mission, pick(6, mission.stages.length), discipline, elements, 1 + pick(7, LEVEL_CAP), (["even", "strength", "vitality", "swiftness"] as const)[pick(8, 4)]);
  let { state } = createBattle(setup, rng), n = 0;
  while (state.winner === null) {
    const options = legalActions(setup, state);
    if (options.length === 0) return { actions: n, error: `seed ${seed}: nobody can act` };
    ({ state } = applyAction(setup, state, options[rng.ai(n++) % options.length]!, rng));
    const error = checkInvariants(setup, state) ?? (n > RULES.actionLimit ? "the fight did not end" : null);
    if (error) return { actions: n, error: `seed ${seed}, action ${n}: ${error}` };
  }
  return { actions: n, error: null };
}

if (!isMainThread && workerData?.fuzz) {
  const { from, to } = workerData as { from: number; to: number };
  let actions = 0, longest = 0;
  const errors: string[] = [];
  for (let seed = from; seed < to && errors.length < 5; seed++) {
    const r = fuzzFight(seed);
    actions += r.actions;
    longest = Math.max(longest, r.actions);
    if (r.error) errors.push(r.error);
  }
  parentPort!.postMessage({ actions, longest, errors });
} else if (process.argv[1]?.endsWith("fuzz.ts")) {
  const fights = Number(process.argv[2] ?? 100_000), workers = Math.max(1, Math.min(8, availableParallelism() - 2)), share = Math.ceil(fights / workers);
  const started = Date.now();
  const results = await Promise.all(Array.from({ length: workers }, (_, i) => new Promise<{ actions: number; longest: number; errors: string[] }>((done, fail) => {
    const w = new Worker(new URL(import.meta.url), { workerData: { fuzz: true, from: i * share, to: Math.min(fights, (i + 1) * share) } });
    w.once("message", done);
    w.once("error", fail);
  })));
  const errors = results.flatMap((r) => r.errors);
  console.log(`${fights.toLocaleString("en-US")} random fights, ${results.reduce((n, r) => n + r.actions, 0).toLocaleString("en-US")} actions, longest ${Math.max(...results.map((r) => r.longest))}, ${((Date.now() - started) / 1000).toFixed(1)} s`);
  if (errors.length) { console.error(errors.join("\n")); process.exit(1); }
  console.log("No crashes, stalls or impossible values.");
}
