// The recordings of the game, made with ElevenLabs while it is developed. Never while somebody plays.
//   npm run audio                                what is there, what is missing and what it would cost
//   npm run audio -- generate                    asks for everything that is missing, then builds
//       --only voice|sfx   --match <part of an id, several with commas>   --budget <most credits>   --failed   --outdated   --force   --no-build
//   npm run audio -- build                       prepares the files that the game loads (needs ffmpeg)
//   npm run audio -- check                       what the tests check: needs neither a key nor ffmpeg
// The key is read from ELEVENLABS_API_KEY, or from the file .env, which git ignores. It is never written or shown.
import { createHash } from "node:crypto";
import { existsSync, mkdirSync, readFileSync, readdirSync, rmSync, statSync, writeFileSync } from "node:fs";
import { availableParallelism } from "node:os";
import { dirname, join, resolve } from "node:path";
import { parseArgs } from "node:util";
import { IDENTITIES } from "../art/audio/identities.ts";
import { LOG, MANIFEST, TAKES, fingerprint, priceOf, problems, readLog, requestOf, statusOf } from "../art/audio/manifest.ts";
import type { AudioAsset, Entry, Log } from "../art/audio/manifest.ts";
import { RATE, join as tape, load, masterEffect, masterVoice, save, spokenFor } from "./audio-master.ts";

const ROOT = resolve(import.meta.dirname, ".."), PUBLIC = join(ROOT, "apps/web/public"), LIST = join(ROOT, "apps/web/src/audio/recordings.ts");
const { values: flag, positionals: [task = "status"] } = parseArgs({ allowPositionals: true, options: { only: { type: "string" }, match: { type: "string" }, budget: { type: "string" }, force: { type: "boolean" }, failed: { type: "boolean" }, outdated: { type: "boolean" }, "no-build": { type: "boolean" } } });
const say = (line: string) => console.log(line), take = (a: AudioAsset) => join(TAKES, a.take);
if (flag.only && flag.only !== "voice" && flag.only !== "sfx") throw new Error("--only takes voice or sfx");
const budget = flag.budget === undefined ? Infinity : Number(flag.budget);
if (Number.isNaN(budget) || budget < 0) throw new Error("--budget takes a number of credits");
const chosen = MANIFEST.filter((a) => (!flag.only || a.kind === flag.only) && (!flag.match || flag.match.split(",").some((part) => a.id.includes(part))));

function status() {
  const log = readLog(), rows = (["voice", "sfx"] as const).map((kind) => {
    const all = chosen.filter((a) => a.kind === kind), by = Map.groupBy(all, (a) => statusOf(a, log)), open = [...(by.get("missing") ?? []), ...(by.get("failed") ?? [])];
    return { kind, wanted: all.length, generated: by.get("generated")?.length ?? 0, outdated: by.get("outdated")?.length ?? 0, failed: by.get("failed")?.length ?? 0, missing: by.get("missing")?.length ?? 0, "credits for the rest": open.reduce((n, a) => n + priceOf(a), 0) };
  });
  console.table(rows);
  const open = chosen.filter((a) => !["generated", "outdated"].includes(statusOf(a, log)));
  for (const a of open.slice(0, 12)) say(`  ${statusOf(a, log)}: ${a.id}${log[a.id]?.error ? ` (${log[a.id]!.error})` : ""}`);
  if (open.length > 12) say(`  and ${open.length - 12} more`);
}

/** Asks for one recording, and again if ElevenLabs is busy. */
async function ask(a: AudioAsset, key: string): Promise<{ data: Buffer; credits: number; tries: number } | { error: string; stop?: boolean; tries: number }> {
  const { path, body } = requestOf(a);
  for (let tries = 1; ; tries++) {
    let why: string, again = true;
    try {
      const r = await fetch(`https://api.elevenlabs.io${path}?output_format=mp3_44100_128`, { method: "POST", headers: { "xi-api-key": key, "content-type": "application/json" }, body: JSON.stringify(body), signal: AbortSignal.timeout(90_000) });
      if (r.ok) return { data: Buffer.from(await r.arrayBuffer()), credits: Number(r.headers.get("character-cost")) || priceOf(a), tries };
      const text = await r.text(), { detail } = JSON.parse(text.startsWith("{") ? text : "{}") as { detail?: { status?: string; message?: string } };
      why = `${r.status} ${detail?.status ?? ""} ${detail?.message ?? ""}`.trim().slice(0, 220);
      // Out of credits, or a key that may not do this: nothing else of this kind would work either
      if (/quota|missing_permissions|invalid_api_key/.test(why)) return { error: why, stop: true, tries };
      again = r.status === 429 || r.status >= 500;
    } catch (e) { why = (e as Error).name === "TimeoutError" ? "no answer within 90 seconds" : `no connection (${(e as Error).message})`; }
    if (!again || tries === 4) return { error: why, tries };
    await new Promise((done) => setTimeout(done, 1500 * 2 ** tries));
  }
}

async function generate() {
  if (existsSync(join(ROOT, ".env"))) process.loadEnvFile(join(ROOT, ".env"));
  const key = process.env["ELEVENLABS_API_KEY"]?.trim();
  if (!key) throw new Error("There is no key. Put ELEVENLABS_API_KEY=… into the file .env, which stays on your computer.");
  const log: Log = readLog(), stopped = new Set<string>(), failures: string[] = [];
  const open = chosen.filter((a) => { const s = statusOf(a, log); return flag.force || (flag.failed ? s === "failed" : flag.outdated ? s === "outdated" : s === "missing" || s === "failed"); });
  let spent = 0, made = 0, promised = 0, left = 0;
  say(`${open.length} recordings, about ${open.reduce((n, a) => n + priceOf(a), 0)} credits${budget < Infinity ? `, at most ${budget}` : ""}`);
  const note = (id: string, entry: Entry) => { log[id] = entry; writeFileSync(LOG, JSON.stringify(Object.fromEntries(Object.entries(log).sort(([p], [q]) => (p < q ? -1 : 1))), null, 1) + "\n"); };
  const queue = [...open], worker = async () => {
    for (let a = queue.shift(); a; a = queue.shift()) {
      if (stopped.has(a.kind)) { left++; continue; }
      if (promised + priceOf(a) > budget) { left++; continue; }
      promised += priceOf(a);
      const r = await ask(a, key);
      if ("data" in r) {
        mkdirSync(dirname(take(a)), { recursive: true }); writeFileSync(take(a), r.data);
        spent += r.credits; made++; note(a.id, { status: "generated", fingerprint: fingerprint(a), credits: r.credits, tries: r.tries });
        if (made % 25 === 0) say(`  ${made} of ${open.length}, ${spent} credits`);
      } else {
        promised -= priceOf(a); failures.push(`${a.id}: ${r.error}`);
        // A recording that is already there stays in use
        if (!existsSync(take(a))) note(a.id, { status: "failed", tries: r.tries, error: r.error.replace(/\b[0-9a-f]{20,}\b/g, "…") });
        if (r.stop) stopped.add(a.kind);
      }
    }
  };
  // The smallest plan allows two at a time
  await Promise.all([worker(), worker()]);
  say(`${made} made for ${spent} credits, ${failures.length} failed, ${left} not asked for`);
  for (const f of failures.slice(0, 8)) say(`  ${f}`);
  if (made && !flag["no-build"]) await build();
  if (failures.length) process.exitCode = 1;
}

/** Silence between two recordings in a file, in seconds. */
const REST = 0.1;
/** Everything that is needed of a recording, as the game plays it. */
async function master(a: AudioAsset): Promise<Float32Array<ArrayBuffer>> {
  const pitch = a.character ? IDENTITIES[a.character].pitch : 1, slow = pitch < 0.7, spoken = ["line", "jutsu", "reaction"].includes(a.category), last = a.jutsu === "final-toll";
  // Nobody waits for the end of a sentence, so whoever takes their time is made to hurry, but never cut off
  const wish = last ? 2 : slow ? 2.6 : a.category === "reaction" ? 1.1 : 1.5;
  try {
    let x = await load(take(a), pitch);
    if (spoken && spokenFor(x) > wish) x = await load(take(a), pitch, Math.min(1.35, spokenFor(x) / wish));
    return a.kind === "sfx" ? masterEffect(x, a.seconds!) : masterVoice(x, { event: a.event, spoken, slow, ...(spoken && { most: last || slow ? 3.4 : 2.4 }), ...(spoken && a.category !== "line" && { loud: last ? 0.4 : a.category === "reaction" ? 0.3 : 0.37 }) });
  } catch (e) { throw new Error(`${a.id}: ${(e as Error).message}`); }
}
async function build() {
  const log = readLog(), packs = Map.groupBy(MANIFEST.filter((a) => ["generated", "outdated"].includes(statusOf(a, log))), (a) => a.pack), lists: string[] = [];
  for (const folder of ["voice", "sfx"]) { rmSync(join(PUBLIC, "audio", folder), { recursive: true, force: true }); mkdirSync(join(PUBLIC, "audio", folder), { recursive: true }); }
  const all = [...packs.values()].flat(), made = new Map<AudioAsset, Float32Array<ArrayBuffer>>(), queue = [...all];
  await Promise.all(Array.from({ length: Math.min(6, availableParallelism()) }, async () => { for (let a = queue.shift(); a; a = queue.shift()) made.set(a, await master(a)); }));
  for (const [pack, assets] of [...packs].sort(([p], [q]) => (p < q ? -1 : 1))) {
    const rest = new Float32Array(REST * RATE), pieces = [rest], rows: string[] = [];
    let at = rest.length;
    for (const a of [...assets].sort((p, q) => (p.id < q.id ? -1 : 1))) {
      const x = made.get(a)!;
      rows.push(`"${a.id.split("/").at(-1)}": [${+(at / RATE).toFixed(3)}, ${+(x.length / RATE).toFixed(3)}]`);
      pieces.push(x, rest); at += x.length + rest.length;
    }
    const file = join(PUBLIC, "audio", `${pack}.mp3`);
    await save(file, tape(pieces), pack.startsWith("sfx") ? "64k" : "48k");
    lists.push(`  "${pack}": { mark: "${createHash("sha256").update(readFileSync(file)).digest("hex").slice(0, 8)}", clips: { ${rows.join(", ")} } },`);
    say(`${pack}: ${assets.length} recordings, ${(at / RATE).toFixed(0)} s, ${Math.round(statSync(file).size / 1024)} KB`);
  }
  writeFileSync(LIST, `// Written by npm run audio -- build. Which recordings each file in public/audio holds: where they begin and how long they are, in seconds.\nexport const RECORDINGS = {\n${lists.join("\n")}\n} as const;\n`);
}

/** Whether manifest, recordings and the files of the game fit together. What has not been recorded yet is no mistake. */
async function check() {
  const { RECORDINGS } = (await import(`file:///${LIST.replaceAll("\\", "/")}`)) as { RECORDINGS: Record<string, { mark: string; clips: Record<string, readonly [number, number]> }> }, log = readLog(), found = problems();
  const built = new Set(Object.entries(RECORDINGS).flatMap(([pack, { clips }]) => Object.keys(clips).map((c) => `${pack} ${c}`)));
  for (const a of MANIFEST) {
    const s = statusOf(a, log), name = `${a.pack} ${a.id.split("/").at(-1)}`;
    if (s === "outdated") found.push(`${a.id} was changed after it was recorded: npm run audio -- generate --outdated --match ${a.id}`);
    if ((s === "generated") !== built.has(name) && s !== "outdated") found.push(`${a.id} is ${s === "generated" ? "recorded but not built" : "built but its recording is gone"}: npm run audio -- build`);
    built.delete(name);
  }
  for (const name of built) found.push(`${name} is not in the manifest any more: npm run audio -- build`);
  for (const [pack, { mark }] of Object.entries(RECORDINGS)) { const file = join(PUBLIC, "audio", `${pack}.mp3`); if (!existsSync(file)) found.push(`${pack}.mp3 is missing`); else if (createHash("sha256").update(readFileSync(file)).digest("hex").slice(0, 8) !== mark) found.push(`${pack}.mp3 is not the one that was built`); }
  const known = new Set(MANIFEST.map((a) => a.take)), kept = existsSync(TAKES) ? readdirSync(TAKES, { recursive: true }).map((f) => String(f).replaceAll("\\", "/")).filter((f) => f.endsWith(".mp3")) : [];
  for (const f of kept) if (!known.has(f)) found.push(`art/audio/takes/${f} belongs to nothing in the manifest`);
  const there = MANIFEST.filter((a) => statusOf(a, log) === "generated").length;
  say(found.length ? found.join("\n") : `Audio is in order: ${there} of ${MANIFEST.length} recordings, the browser calculates the rest`);
  if (found.length) process.exitCode = 1;
}

const tasks: Record<string, () => void | Promise<void>> = { status, generate, build, check };
if (!tasks[task]) throw new Error(`Unknown: ${task}. Use status, generate, build or check.`);
try { await tasks[task]!(); } catch (e) { console.error((e as Error).message); process.exitCode = 1; }
