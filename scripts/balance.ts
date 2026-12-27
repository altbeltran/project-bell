// Balance report. Run: npm run balance [-- fightsPerPairing]. Uses several processor cores.
// Exits with an error when a discipline, element or mission leaves its allowed range, so CI can block the change.
import { availableParallelism } from "node:os";
import { Worker, isMainThread, parentPort, workerData } from "node:worker_threads";
import { ENCOUNTERS, DISCIPLINES, MISSIONS, PLAYER_ID, playerFighter, setupEncounter } from "@bell/content";
import type { Build } from "@bell/content";
import { ELEMENTS, stateOf } from "@bell/engine";
import type { BattleSetup, Element } from "@bell/engine";
import { autoBattle, seededRng } from "@bell/engine/testing";
import { missionSetup } from "./typical.ts";

const PAIRS = ELEMENTS.flatMap((a) => ELEMENTS.filter((b) => b !== a).map((b): [Element, Element] => [a, b]));
const PRACTICE = ENCOUNTERS.filter((x) => x.mode === "pve");
/** The AI plays without a plan, so a mission it wins this often is fair for a person at the recommended level. */
const MISSION_WINS = 0.6, BOSS_WINS = 0.5;
/** What a small edge is worth: the reason nothing that affects combat may ever be sold. */
const ADVANTAGES = [
  { name: "None", attack: 0 }, { name: "5% more attack", attack: 5 }, { name: "10% more attack", attack: 10 }, { name: "20% more attack", attack: 20 },
  { name: "First element beats theirs, ranked rules", mode: "ranked" }, { name: "First element beats theirs, story rules", mode: "pve" },
] as const;

const duel = (a: Build, b: Build): BattleSetup => ({
  mode: "ranked",
  fighters: [playerFighter(a, "A"), { ...playerFighter(b, "B"), id: "rival", side: 1 }],
});

// ───────────── Independent pieces of work, each repeatable from its own seeds ─────────────

type Job = { kind: "duel"; i: number; j: number; n: number } | { kind: "practice"; e: number; d: number; n: number } | { kind: "mission"; m: number; d: number; n: number } | { kind: "advantage"; a: number; d: number; n: number };
interface Result { wins: number; fights: number; turns: number[]; finales: number; elements: Record<string, [number, number]> }

function run(job: Job): Result {
  const r: Result = { wins: 0, fights: job.n, turns: [], finales: 0, elements: {} };
  for (let n = 0; n < job.n; n++) {
    if (job.kind === "duel") {
      // Every pairing uses varied element choices on both sides, as real players would
      const { i, j } = job, ea = PAIRS[(n * 7 + i) % PAIRS.length]!, eb = PAIRS[(n * 11 + j * 3 + Math.floor(n / 20)) % PAIRS.length]!;
      let finale = false, count = 0;
      const setup = duel({ discipline: DISCIPLINES[i]!, elements: ea }, { discipline: DISCIPLINES[j]!, elements: eb });
      const won = autoBattle(setup, seededRng(n * 1009 + i * 100_003 + j * 1_000_003), (id) => { count++; if (id === "final-toll") finale = true; }).winner === 0;
      for (const [pair, w] of [[ea, won], [eb, !won]] as const) for (const e of pair) { const x = (r.elements[e] ??= [0, 0]); x[0] += w ? 1 : 0; x[1]++; }
      r.turns.push(count / 2);
      if (finale) r.finales++;
      if (won) r.wins++;
    } else if (job.kind === "mission") {
      const m = MISSIONS[job.m]!;
      // A lost stage can be tried again, so stages are counted one by one
      for (const stage of m.stages.keys()) {
        const end = autoBattle(missionSetup(m, stage, DISCIPLINES[job.d]!, PAIRS[n % PAIRS.length]!), seededRng(n * 37 + stage));
        if (end.winner === 0) r.wins++;
        r.turns.push(stateOf(end, PLAYER_ID).turns);
      }
      r.fights = job.n * m.stages.length;
    } else if (job.kind === "practice") {
      const setup = setupEncounter(PRACTICE[job.e]!, { discipline: DISCIPLINES[job.d]!, elements: PAIRS[n % PAIRS.length]! }, "A", () => 0);
      if (autoBattle(setup, seededRng(n * 31 + 5)).winner === 0) r.wins++;
    } else if (autoBattle(advantaged(job, n), seededRng(n * 211 + job.d)).winner === 0) r.wins++;
  }
  return r;
}

function advantaged({ a, d }: { a: number; d: number }, n: number): BattleSetup {
  const edge = ADVANTAGES[a]!, discipline = DISCIPLINES[d]!, rival = DISCIPLINES[n % 4]!;
  if ("attack" in edge) {
    const setup = duel({ discipline, elements: PAIRS[(n * 7 + d) % PAIRS.length]! }, { discipline: rival, elements: PAIRS[(n * 11 + d * 3 + 1) % PAIRS.length]! });
    const [me, foe] = setup.fighters;
    return { ...setup, fighters: [{ ...me!, stats: { ...me!.stats, attack: Math.round(me!.stats.attack * (1 + edge.attack / 100)) } }, foe!] };
  }
  const mine = ELEMENTS[n % 5]!, theirs = ELEMENTS[(n + 1) % 5]!, second = (x: Element) => ELEMENTS.filter((y) => y !== x)[Math.floor(n / 5) % 4]!;
  return { ...duel({ discipline, elements: [mine, second(mine)] }, { discipline: rival, elements: [theirs, second(theirs)] }), mode: edge.mode };
}

// ───────────── Sharing the work and writing the report ─────────────

async function runAll(jobs: Job[]): Promise<Result[]> {
  const results: Result[] = [];
  let next = 0;
  // Leaves cores free, so the computer stays usable meanwhile
  const workers = Math.max(1, Math.min(8, Math.floor(availableParallelism() / 2)));
  await Promise.all(Array.from({ length: workers }, () => new Promise<void>((done, fail) => {
    const worker = new Worker(new URL(import.meta.url), { workerData: { balance: true } });
    let current = -1;
    const give = () => { if (next < jobs.length) worker.postMessage(jobs[(current = next++)]); else void worker.terminate().then(() => done()); };
    worker.on("message", (r: Result) => { results[current] = r; give(); });
    worker.on("error", fail);
    give();
  })));
  return results;
}

async function main() {
  const N = Number(process.argv[2] ?? 2000);
  const duels = DISCIPLINES.flatMap((_, i) => DISCIPLINES.map((_, j): Job => ({ kind: "duel", i, j, n: N })));
  const practice = PRACTICE.flatMap((_, e) => DISCIPLINES.map((_, d): Job => ({ kind: "practice", e, d, n: 400 })));
  const missions = MISSIONS.flatMap((_, m) => DISCIPLINES.map((_, d): Job => ({ kind: "mission", m, d, n: 400 })));
  const edges = ADVANTAGES.flatMap((_, a) => DISCIPLINES.map((_, d): Job => ({ kind: "advantage", a, d, n: N * 2 })));
  const all = await runAll([...duels, ...practice, ...missions, ...edges]), take = (jobs: Job[]) => all.splice(0, jobs.length);
  const duelResults = take(duels), practiceResults = take(practice), missionResults = take(missions), edgeResults = take(edges);

  const pct = (x: number) => (x * 100).toFixed(1) + "%";
  const mean = (xs: number[]) => xs.reduce((a, b) => a + b, 0) / xs.length;
  const rate = (rs: Result[]) => rs.reduce((n, r) => n + r.wins, 0) / rs.reduce((n, r) => n + r.fights, 0);
  const cell = (i: number, j: number) => rate([duelResults[i * DISCIPLINES.length + j]!]);
  const columns = `| --- | ${DISCIPLINES.map(() => "---:").join(" | ")} |`;

  console.log(`Ranked duels, full loadouts, ${N} fights per pairing\n\n| | ${DISCIPLINES.join(" | ")} | Average |\n${columns} ---: |`);
  const averages = DISCIPLINES.map((a, i) => {
    // Average of both seats, so sitting on side A or B does not matter
    const average = mean(DISCIPLINES.flatMap((_, j) => (i === j ? [] : [(cell(i, j) + 1 - cell(j, i)) / 2])));
    console.log(`| **${a}** | ${DISCIPLINES.map((_, j) => pct(cell(i, j))).join(" | ")} | ${pct(average)} |`);
    return average;
  });
  const elements = ELEMENTS.map((e) => {
    const [w, n] = duelResults.reduce(([w, n], r) => [w + (r.elements[e]?.[0] ?? 0), n + (r.elements[e]?.[1] ?? 0)], [0, 0]);
    return { e, rate: w / n };
  });
  console.log(`\nElements: ${elements.map((x) => `${x.e} ${pct(x.rate)}`).join(", ")}`);
  const turns = duelResults.flatMap((r) => r.turns).sort((x, y) => x - y), q = (p: number) => turns[Math.floor(turns.length * p)];
  const finales = duelResults.reduce((n, r) => n + r.finales, 0) / turns.length;
  console.log(`Turns per player: p10 ${q(0.1)}, median ${q(0.5)}, p90 ${q(0.9)}. Ultimate used in ${pct(finales)} of fights. Seat A wins ${pct(rate(duelResults))}`);

  console.log(`\nPractice fights won by the AI playing for you\n\n| | ${DISCIPLINES.join(" | ")} |\n${columns}`);
  for (const [i, e] of PRACTICE.entries()) console.log(`| ${e.name} | ${DISCIPLINES.map((_, d) => pct(rate([practiceResults[i * DISCIPLINES.length + d]!]))).join(" | ")} |`);

  console.log(`\nMission fights won by the AI at the recommended level, with gear from earlier missions that was never strengthened\n\n| Mission | Level | ${DISCIPLINES.join(" | ")} | Median turns |\n| --- | ---: | ${DISCIPLINES.map(() => "---:").join(" | ")} | ---: |`);
  const unfair: string[] = [];
  for (const [i, m] of MISSIONS.entries()) {
    const mine = missionResults.slice(i * DISCIPLINES.length, (i + 1) * DISCIPLINES.length), played = mine.flatMap((r) => r.turns).sort((x, y) => x - y);
    console.log(`| ${m.name} | ${m.level} | ${mine.map((r) => pct(rate([r]))).join(" | ")} | ${played[played.length >> 1]} |`);
    if (mine.some((r) => rate([r]) < (m.category === "boss" ? BOSS_WINS : MISSION_WINS))) unfair.push(m.name);
  }

  console.log("\nWins in otherwise even duels\n\n| Advantage | Wins |\n| --- | ---: |");
  for (const [i, a] of ADVANTAGES.entries()) console.log(`| ${a.name} | ${pct(rate(edgeResults.slice(i * DISCIPLINES.length, (i + 1) * DISCIPLINES.length)))} |`);

  const outside = [...DISCIPLINES.filter((_, i) => averages[i]! < 0.45 || averages[i]! > 0.55), ...elements.filter((x) => x.rate < 0.45 || x.rate > 0.55).map((x) => x.e)];
  if (outside.length) console.error(`\nOutside 45-55%: ${outside.join(", ")}`);
  else console.log("\nEvery discipline and element is within 45-55%.");
  if (unfair.length) console.error(`Too hard for some discipline: ${unfair.join(", ")}`);
  else console.log(`Every discipline wins at least ${pct(MISSION_WINS)} of its fights in every mission, and ${pct(BOSS_WINS)} against a boss.`);
  process.exitCode = outside.length || unfair.length ? 1 : 0;
}

if (isMainThread) await main();
else if (workerData?.balance) parentPort!.on("message", (job: Job) => parentPort!.postMessage(run(job)));
