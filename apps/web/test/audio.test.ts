import { readFileSync, readdirSync, statSync } from "node:fs";
import { join, resolve } from "node:path";
import { DISCIPLINES, ENCOUNTERS, STATUS_NAMES, setupEncounter } from "@bell/content";
import type { Build } from "@bell/content";
import type { ActionDef, BattleEvent } from "@bell/engine";
import { applyAction, chooseAction, createBattle } from "@bell/engine";
import { seededRng } from "@bell/engine/testing";
import { describe, expect, it } from "vitest";
import { ACTION_IDS, EVERY_ACTION } from "../../../art/audio/actions.ts";
import { EVENT_EFFECTS, JUTSU_EFFECTS, RESONANCE_EFFECTS } from "../../../art/audio/effects.ts";
import { IDENTITIES } from "../../../art/audio/identities.ts";
import { MANIFEST, problems, statusOf } from "../../../art/audio/manifest.ts";
import { RANK, SILENT, callOf, cuesOf } from "../src/audio/cues.ts";
import type { Scene } from "../src/audio/cues.ts";
import { JUTSU_SOUNDS, jutsuSound } from "../src/audio/jutsu-sounds.ts";
import { takesRecorded } from "../src/audio/manager.ts";
import { EDGES, recordedFor } from "../src/audio/recorded.ts";
import { RECORDINGS } from "../src/audio/recordings.ts";
import { clipsIn } from "../src/audio/store.ts";
import { CRIES, VOICES, formsOf } from "../src/audio/voice.ts";
import type { ThroatId } from "../src/audio/voice.ts";

const root = resolve(import.meta.dirname, "../../.."), BASIC = ["strike", "guard", "dodge", "charge"], named = ACTION_IDS.filter((id) => !BASIC.includes(id));
const people = Object.keys(VOICES) as (keyof typeof VOICES)[], recorded = Object.keys(IDENTITIES) as (keyof typeof IDENTITIES)[];
const act = (id: string) => EVERY_ACTION.find((a) => a.id === id)!;
const scene = (more: Partial<Scene> = {}): Scene => ({ edge: "blade", action: null, heavy: false, mine: true, ...more });
const hit = (more: object = {}): BattleEvent => ({ type: "hit", source: "a", target: "b", amount: 20, absorbed: 0, crit: false, matchup: null, hp: 50, shield: 0, ...more });
const said = (e: BattleEvent, more?: Partial<Scene>) => cuesOf(e, scene(more)).map((c) => (c.kind === "sound" ? c.name : c.kind === "jutsu" ? `${c.id}-${c.moment}` : c.kind === "cry" ? `${c.at} ${c.cry}` : `${c.at} remarks ${c.reaction}`));

/** One of each kind of event, so that none can be forgotten. A new one does not compile until it stands here. */
const EVENTS: { [T in BattleEvent["type"]]: Extract<BattleEvent, { type: T }> } = {
  turn: { type: "turn", actor: "a" } as never, action: { type: "action", actor: "a", action: "strike", target: "b" } as never, hit: hit() as never,
  miss: { type: "miss", source: "a", target: "b", reason: "evade" }, dot: { type: "dot", target: "b", status: "burn", amount: 4, hp: 9 }, riposte: { type: "riposte", source: "b", target: "a", amount: 4, hp: 9 },
  counter: { type: "counter", source: "b", target: "a", amount: 4, hp: 9, shield: 0 }, arc: { type: "arc", source: "a", target: "b", amount: 4, hp: 9, shield: 0 }, status: { type: "status", target: "b", status: "might", turns: 2 },
  statusEnd: { type: "statusEnd", target: "b", status: "might" } as never, shield: { type: "shield", target: "b", shield: 20 } as never, shieldBreak: { type: "shieldBreak", target: "b" }, ring: { type: "ring", target: "b", element: "ember" } as never,
  resonance: { type: "resonance", target: "b", resonance: "steam", from: "ember", into: "tide" }, delay: { type: "delay", target: "b", amount: 10 }, announce: { type: "announce", actor: "b", action: "anvil-drop" }, poise: { type: "poise", target: "b", poise: 10 },
  poiseBreak: { type: "poiseBreak", target: "b", cancelled: null }, poiseBack: { type: "poiseBack", target: "b", poise: 40 }, recover: { type: "recover", target: "b", amount: 10, hp: 30 } as never, rally: { type: "rally", target: "b" } as never,
  combo: { type: "combo", actor: "a", count: 3 } as never, heat: { type: "heat", target: "b", heat: 2 } as never, defeat: { type: "defeat", target: "b" } as never, end: { type: "end", winner: 0 } as never,
};

describe("everything that happens in a fight is heard", () => {
  it("has a sound of its own for every jutsu, and no two are the same", () => {
    expect(ACTION_IDS.length).toBeGreaterThan(50);
    expect(Object.keys(JUTSU_SOUNDS).sort()).toEqual([...named].sort());
    for (const id of named) { expect(jutsuSound(id, "attack"), id).toBeDefined(); expect(jutsuSound(id, "impact") !== undefined, `${id} lands on somebody`).toBe(act(id).target === "enemy"); }
    const all = Object.values(JUTSU_SOUNDS).flatMap((j) => Object.values(j)).map(String);
    expect(new Set(all).size).toBe(all.length);
  });
  it("wishes for a recording of each of them, and of nothing else", () => {
    expect(Object.keys(JUTSU_EFFECTS).sort()).toEqual([...named].sort());
    for (const [id, moments] of Object.entries(JUTSU_EFFECTS)) expect("impact" in moments, id).toBe(act(id).target === "enemy");
    for (const id of ACTION_IDS) expect(CRIES, id).toContain(callOf(act(id) as ActionDef, 1.8));
  });
  it("answers every kind of event, or says why it is silent", () => {
    for (const [type, e] of Object.entries(EVENTS)) expect(cuesOf(e, scene()).length > 0, type).toBe(!(type in SILENT));
    for (const status of Object.keys(STATUS_NAMES)) expect(said({ type: "status", target: "b", status, turns: 1 } as BattleEvent)).toEqual(status === "guard" ? [] : ["condition"]);
  });
  it("tells blows apart: a plain one, a hard one, one that was blocked, one that missed", () => {
    expect(said(hit())).toEqual(["hit", "target hurt"]);
    expect(said(hit({ crit: true }), { heavy: true })).toEqual(["hit", "target agony", "source remarks crit"]);
    expect(said(hit({ amount: 0, absorbed: 20 }))).toEqual(["block", "target brace"]);
    expect(said(hit(), { action: act("falling-gate") })).toEqual(["hit", "falling-gate-impact", "falling-gate-finish", "target hurt"]);
    expect(said({ type: "miss", source: "a", target: "b", reason: "blind" })).toEqual(["miss"]);
    expect(said(EVENTS.miss)).toEqual(["miss", "dodge", "target hop", "target remarks evade"]);
    expect(said(EVENTS.counter)).toContain("counter");
    // Nobody wants to hear the foe laugh
    expect(said(EVENTS.end, { mine: false })).toEqual([]); expect(said(EVENTS.end)).toEqual(["source won"]);
  });
  it("lets the great jutsu interrupt a grunt, and not the other way round", () => {
    expect(RANK.ultimate).toBeGreaterThan(Math.max(...Object.entries(RANK).filter(([k]) => k !== "ultimate").map(([, v]) => v)));
    for (const small of ["strike", "hurt", "brace", "hop"] as const) expect(RANK[small]).toBeLessThan(RANK.jutsu);
  });
  it("finds something for every event of whole fights, without changing any of them", () => {
    const seen = new Set<string>();
    for (const [n, encounter] of ENCOUNTERS.entries()) for (const seed of [1, 2, 3]) {
      const rng = seededRng(seed * 100 + n), setup = setupEncounter(encounter, { discipline: DISCIPLINES[(n + seed) % DISCIPLINES.length]!, elements: ["ember", "tide"] } as Build, "Ren", () => 0), events: BattleEvent[] = [];
      let now = createBattle(setup, rng); events.push(...now.events);
      while (now.state.winner === null) { now = applyAction(setup, now.state, chooseAction(setup, now.state, rng), rng); events.push(...now.events); }
      const before = JSON.stringify(events);
      let action: ActionDef | null = null;
      for (const e of events) { if (e.type === "action") action = act(e.action); for (const c of cuesOf(e, scene({ action, mine: true }))) if (c.kind === "jutsu") expect(jutsuSound(c.id, c.moment), c.id).toBeDefined(); seen.add(e.type); }
      expect(JSON.stringify(events)).toBe(before);
    }
    // Chance decides the rest. These happen in nearly every fight
    for (const type of ["turn", "action", "hit", "miss", "status", "resonance", "announce", "poiseBreak", "defeat", "end"]) expect([...seen], type).toContain(type);
  });
  it("is told by the rules, which know nothing of it", () => {
    const files = (readdirSync(join(root, "packages/engine/src"), { recursive: true }) as string[]).filter((f) => f.endsWith(".ts"));
    for (const f of files) expect(readFileSync(join(root, "packages/engine/src", f), "utf8"), f).not.toMatch(/audio|sound/i);
  });
});

describe("the audio manifest", () => {
  it("is in order", () => { expect(problems()).toEqual([]); });
  it("has every line recorded, and says honestly which effects are not", () => {
    const voices = MANIFEST.filter((a) => a.kind === "voice"), effects = MANIFEST.filter((a) => a.kind === "sfx");
    expect(voices.filter((a) => statusOf(a) !== "generated").map((a) => a.id)).toEqual([]);
    for (const a of effects) expect(["generated", "missing", "failed"], a.id).toContain(statusOf(a));
    for (const who of people) for (const id of named.filter((i) => jutsuSound(i, "attack") && MANIFEST.some((a) => a.jutsu === i && a.character === "clear"))) expect(clipsIn(`voice/${who}-jutsu`), who).toContain(id);
  });
  it("gives every voice an identity of its own", () => {
    for (const key of ["voiceId", "personality", "style"] as const) expect(new Set(recorded.map((who) => IDENTITIES[who][key])).size, key).toBe(recorded.length);
  });
  it("is the same list that the game plays from", () => {
    const wishes = new Set(MANIFEST.filter((a) => a.kind === "sfx").map((a) => a.id.slice(4)));
    const names = [...EDGES.flatMap((e) => [recordedFor("swing", [e, false]), recordedFor("hit", [e, null, false, true])]), ...(["miss", "dodge", "guard", "block", "counter", "gather", "ward", "shatter", "poise", "steady", "rally", "burn", "bleed", "delay", "heal", "warn", "charged", "finalToll", "boss", "won", "lost"] as const).map((n) => recordedFor(n, [] as never)),
      ...Object.keys(STATUS_NAMES).filter((s) => s !== "guard").map((s) => recordedFor("condition", [s as never])), ...Object.keys(RESONANCE_EFFECTS).map((r) => recordedFor("resonance", ["ember", "tide", r as never])), recordedFor("fall", [true]), recordedFor("fall", [false])].flat();
    expect([...new Set(names)].filter((n) => !wishes.has(n))).toEqual([]);
    expect([...Object.keys(EVENT_EFFECTS), ...Object.keys(RESONANCE_EFFECTS).map((r) => `resonance-${r}`)].filter((w) => !names.includes(w))).toEqual([]);
  });
  it("is light enough for a phone, and every recording lies inside its file", () => {
    for (const [pack, { clips }] of Object.entries(RECORDINGS)) {
      const bytes = statSync(join(root, "apps/web/public/audio", `${pack}.mp3`)).size, seconds = (bytes * 8) / (pack.startsWith("sfx") ? 64_000 : 48_000);
      expect(bytes, pack).toBeLessThan(400_000);
      for (const [clip, [start, length]] of Object.entries(clips)) { expect(start + length, `${pack} ${clip}`).toBeLessThan(seconds); expect(length, `${pack} ${clip}`).toBeGreaterThan(0.1); expect(length, `${pack} ${clip}`).toBeLessThan(pack.includes("kiln") ? 4 : 3.6); }
    }
  });
  it("has more than one take of every cry, and no blow waits for a voice", () => {
    for (const who of people) for (const cry of CRIES) expect(takesRecorded(who, cry).length, `${who} ${cry}`).toBeGreaterThan(1 - Number(cry === "gather"));
    for (const who of recorded) for (const cry of CRIES) {
      // Whoever calls out with a calculated voice does so with a recorded one
      if (formsOf(who as ThroatId, cry).length) expect(takesRecorded(who, cry).length, `${who} ${cry}`).toBeGreaterThan(0);
      if (["strike", "hurt", "hop"].includes(cry)) for (const clip of takesRecorded(who, cry)) expect((RECORDINGS[`voice/${who}`].clips as unknown as Record<string, readonly [number, number]>)[clip]![1], `${who} ${clip}`).toBeLessThan(who === "kiln" ? 1.1 : 0.55);
    }
  });
});

describe("the key to ElevenLabs", () => {
  const read = (folder: string) => (readdirSync(join(root, folder), { recursive: true }) as string[]).filter((f) => /\.(ts|tsx|json|html|css|js|mjs|md|yml)$/.test(f) && !f.includes("node_modules")).map((f) => [join(folder, f), readFileSync(join(root, folder, f), "utf8")] as const);
  it("is never needed by what players load, nor by the server: nobody can spend credits by playing", () => {
    for (const [path, text] of [...read("apps/web/src"), ...read("apps/server/src"), ...read("packages/engine/src"), ...read("packages/content/src"), ...read("packages/contracts/src")]) expect(text, path).not.toMatch(/xi-api-key|api\.elevenlabs|ELEVENLABS_API_KEY|VITE_ELEVEN/i);
  });
  it("is nowhere in the project, and its place in the example file is empty", () => {
    for (const [path, text] of [...read("scripts"), ...read("art"), ...read("docs"), ...read("apps/web/src")]) expect(text, path).not.toMatch(/sk_[0-9a-f]{20}/);
    expect(readFileSync(join(root, ".env.example"), "utf8")).toMatch(/^ELEVENLABS_API_KEY=\r?$/m);
    expect(readFileSync(join(root, ".gitignore"), "utf8")).toMatch(/^\.env\r?$/m);
  });
});
