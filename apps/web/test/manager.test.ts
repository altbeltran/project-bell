import { afterEach, describe, expect, it, vi } from "vitest";
import { GREAT_LINE, MOST, VoiceDesk } from "../src/audio/desk.ts";
import type { Call } from "../src/audio/desk.ts";
import { AudioManager, takesRecorded } from "../src/audio/manager.ts";
import { MOODS, Score, keepPlaces, partAt, readPlaces } from "../src/audio/music.ts";
import type { Mood, Places } from "../src/audio/music.ts";
import { TRACKS } from "../src/audio/tracks.ts";
import { PIECES } from "../../../art/music/pieces.ts";
import { Studio, lengthOf, read } from "../../../art/music/studio.ts";
import type { Piece } from "../../../art/music/studio.ts";
import { USUAL, VOLUMES, keepPreferences, loudnessOf, readPreferences } from "../src/audio/preferences.ts";
import { RecordingStore, addressOf, cutOut } from "../src/audio/store.ts";
import { listener } from "./help/listener.ts";

/** What a browser keeps for a page. */
const shelf = (kept: Record<string, string> = {}) => ({ kept, getItem: (k: string) => kept[k] ?? null, setItem: (k: string, v: string) => { kept[k] = v; } });
const RATE = 32_000;
/** A browser that can decode: whatever the file, a minute of a steady tone. */
function decoder() {
  vi.stubGlobal("OfflineAudioContext", class {
    decodeAudioData() { const d = new Float32Array(RATE * 60).fill(0.3); return Promise.resolve({ getChannelData: () => d }); }
    createBuffer(_: number, length: number) { const d = new Float32Array(length); return { length, getChannelData: () => d }; }
  });
}
const answering = (ok = true) => { const asked: string[] = []; return { asked, store: new RecordingStore((url) => { asked.push(url); return ok ? Promise.resolve({ ok: true, arrayBuffer: () => Promise.resolve(new ArrayBuffer(8)) } as Response) : Promise.reject(new Error("no connection")); }) }; };
/** A manager in a browser that the player has touched already. */
function open(store = answering().store, kept?: Record<string, string>) {
  const ear = listener(), box = shelf(kept), manager = new AudioManager({ shelf: box, context: () => ear.context as never, store });
  manager.unlock();
  return { ...ear, box, manager };
}
const cast = [{ throat: "clear", actions: [{ id: "skybreak", element: "storm" }, { id: "first-seal", element: null }, { id: "final-toll", element: null }] }, { throat: "rough", actions: [{ id: "dirty-cut", element: null }] }, { throat: "hound", actions: [{ id: "pounce", element: null }] }] as const;
const settled = () => new Promise((r) => setTimeout(r, 30));
afterEach(() => { vi.unstubAllGlobals(); });

describe("what the player wants to hear", () => {
  it("is kept by the browser and found again", () => {
    const { manager, box } = open();
    manager.change({ volume: { music: 10, voice: 55 }, effects: false });
    expect(readPreferences(box)).toEqual({ ...USUAL, effects: false, volume: { ...USUAL.volume, music: 10, voice: 55 } });
    expect(new AudioManager({ shelf: box }).preferences.volume.voice).toBe(55);
  });
  it("honours the two switches that players have set before", () => { expect(readPreferences(shelf({ sound: "off", voices: "off" }))).toMatchObject({ on: false, voices: false, effects: true }); });
  it("survives nonsense, and a browser that keeps nothing", () => {
    expect(readPreferences(shelf({ volume: "{oh" }))).toEqual(USUAL);
    expect(readPreferences(shelf({ volume: '{"music":900,"voice":"loud","sfx":-3}' })).volume).toEqual({ ...USUAL.volume, music: 100, sfx: 0 });
    const closed = { getItem: () => { throw new Error("no"); }, setItem: () => { throw new Error("no"); } };
    expect(readPreferences(closed)).toEqual(USUAL); expect(() => { keepPreferences(closed, USUAL); }).not.toThrow();
  });
  it("turns each volume by itself", () => {
    const { manager } = open(), turned: [string, number][] = [], i = (manager as unknown as { instruments: { volume: (v: string, n: number) => void } }).instruments;
    i.volume = (v, n) => { turned.push([v, n]); };
    manager.change({ volume: { sfx: 50 } });
    expect(Object.fromEntries(turned)).toEqual({ master: 1, music: loudnessOf(60), voice: 1, sfx: loudnessOf(50) });
    expect([0, 50, 100].map(loudnessOf).map((v) => v.toFixed(2))).toEqual(["0.00", "0.31", "1.00"]); expect(VOLUMES).toHaveLength(4);
  });
  it("silences fights without silencing menus, voices without blows, and everything at once", () => {
    const { manager, played } = open(), count = (act: () => void) => { const before = played.length; act(); return played.length - before; };
    manager.change({ effects: false });
    expect(count(() => { manager.fight(0, "block"); manager.moment(0, "skybreak", "impact", "storm"); })).toBe(0); expect(count(() => { manager.play("accept"); })).toBeGreaterThan(0);
    manager.change({ effects: true, voices: false });
    expect(count(() => { manager.cry("clear", "strike"); })).toBe(0); expect(count(() => { manager.fight(0, "warn"); })).toBeGreaterThan(0);
    manager.change({ on: false });
    expect(count(() => { manager.play("deny"); manager.fight(0, "rally"); })).toBe(0);
  });
  it("tells everybody who shows it", () => { const { manager } = open(); let told = 0; const stop = manager.watch(() => { told++; }); manager.toggle(); manager.toggle(); stop(); manager.toggle(); expect(told).toBe(2); });
});

describe("recordings", () => {
  it("are fetched from our own server before they are needed, and never during an attack", async () => {
    decoder(); const { asked, store } = answering(), { manager, played } = open(store);
    manager.ready(cast); await settled();
    expect(asked.length).toBeGreaterThan(3); expect(asked.every((u) => u.startsWith("/audio/"))).toBe(true);
    const before = asked.length, sounds = played.length;
    expect(manager.call("clear", "skybreak", "great", { mouth: "a", side: 0 })).toBe(true); manager.moment(0, "skybreak", "attack", "storm"); manager.cry("rough", "hurt", { mouth: "b" });
    expect(played.length).toBeGreaterThan(sounds + 2); expect(asked.length).toBe(before);
  });
  it("leave out what nobody in this fight can say, and let go of the last fight", async () => {
    decoder(); const { store } = answering(), { manager } = open(store);
    manager.ready(cast); await settled();
    expect(store.has("voice/clear-jutsu", "skybreak")).toBe(true); expect(store.has("voice/clear-jutsu", "crit-line")).toBe(true); expect(store.has("voice/clear-jutsu", "drowned-moon")).toBe(false);
    manager.leave(); manager.ready([{ throat: "deep", actions: [{ id: "sunder", element: null }] }]); await settled();
    expect(store.has("voice/clear", "strike-0")).toBe(false); expect(store.has("voice/deep-jutsu", "sunder")).toBe(true);
  });
  it("may be missing: then the calculated sound is heard, and the next fight tries again", async () => {
    decoder(); const { asked, store } = answering(false), { manager, played } = open(store);
    manager.ready(cast); await settled();
    expect(store.has("voice/clear", "strike-0")).toBe(false);
    expect(manager.cry("clear", "strike", { mouth: "a" })).toBe(true); expect(manager.call("clear", "skybreak", "great", { mouth: "b", side: 0 })).toBe(false); expect(manager.moment(0, "skybreak", "impact", "storm")).toBe(true);
    expect(played.length).toBeGreaterThan(3);
    const before = asked.length; manager.ready(cast); await settled(); expect(asked.length).toBe(before * 2);
  });
  it("do no harm where nothing can be decoded at all", async () => { const { store, asked } = answering(); expect(await store.load("voice/clear")).toBe(false); expect(await store.load("voice/nobody")).toBe(false); expect(asked).toEqual([]); });
  it("have an address that changes with the file", () => { expect(addressOf("voice/clear")).toMatch(/^\/audio\/voice\/clear\.mp3\?[0-9a-f]{8}$/); });
  it("begin where something is heard, however much silence a decoder puts in front", () => {
    const whole = (late: number) => { const d = new Float32Array(RATE); for (let i = 0; i < 8000; i++) d[3200 + late + i] = Math.sin(i / 9) * 0.5; return d; };
    for (const late of [0, 529, 1105, 2200]) { const d = cutOut(whole(late), [0.1, 0.25], RATE); expect(d.length).toBe(8000); expect(Math.abs(d.findIndex((v) => Math.abs(v) > 0.1) - 64), `${late}`).toBeLessThan(12); expect(Math.abs(d.at(-1)!)).toBeLessThan(0.01); }
    expect(cutOut(new Float32Array(RATE), [0.1, 0.2], RATE).every((v) => v === 0)).toBe(true);
  });
  it("put the take with words last", () => { expect(takesRecorded("clear", "strike").at(-1)).toMatch(/^strike-\d$/); expect(takesRecorded("clear", "won").at(-1)).toBe("won-line"); expect(takesRecorded("hound", "strike")).toEqual([]); });
});

describe("whoever wants to speak", () => {
  const call = (mouth: string, rank: number, more: Partial<Call> = {}): Call => ({ mouth, rank, words: false, from: 0, to: 1, ...more });
  it("has one mouth: what matters more cuts off what matters less, and not the other way round", () => {
    const desk = new VoiceDesk();
    expect(desk.ask(call("a", 1))).toEqual({ heard: true, silence: [] }); expect(desk.ask(call("a", 4))).toEqual({ heard: true, silence: ["a"] }); expect(desk.ask(call("a", 1)).heard).toBe(false);
    expect(desk.ask(call("a", 1, { from: 1, to: 2 })).heard).toBe(true);
  });
  it("waits while somebody else speaks a sentence, unless it is more important", () => {
    const desk = new VoiceDesk(); desk.ask(call("a", 4, { words: true }));
    expect(desk.ask(call("b", 4, { words: true })).heard).toBe(false); expect(desk.ask(call("b", 1)).heard).toBe(true); expect(desk.ask(call("c", 6, { words: true }))).toEqual({ heard: true, silence: ["a"] });
  });
  it("keeps small cries out of a great line", () => { const desk = new VoiceDesk(); desk.ask(call("a", GREAT_LINE, { words: true })); expect(desk.ask(call("b", 1)).heard).toBe(false); expect(desk.ask(call("b", 3)).heard).toBe(true); expect(desk.gap("b", 0.5)).toBe(1); expect(desk.gap("b", 2)).toBe(2); });
  it("never makes a crowd of it", () => {
    const desk = new VoiceDesk(); for (let n = 0; n < MOST; n++) expect(desk.ask(call(`f${n}`, 1)).heard).toBe(true);
    expect(desk.ask(call("late", 1)).heard).toBe(false); expect(desk.ask(call("fallen", 4))).toEqual({ heard: true, silence: ["f0"] });
  });
  it("says the words of a jutsu the first time, and only shouts the next", async () => {
    decoder(); const { manager, context } = open(); manager.ready(cast); await settled();
    const say = (id: string, weight: "great" | "ultimate" = "great") => { context.currentTime += 9; return manager.call("clear", id, weight, { mouth: "a", side: 0 }); };
    expect([1, 2, 3, 4].map(() => say("skybreak"))).toEqual([true, false, true, false]); expect([1, 2].map(() => say("final-toll", "ultimate"))).toEqual([true, true]);
  });
  it("remarks on a success after the sentence, or not at all", async () => {
    decoder(); const { manager, context } = open(); manager.ready(cast); await settled();
    expect(manager.react("clear", "crit", { mouth: "a", side: 0 })).toBe(true); expect(manager.react("rough", "crit", { mouth: "b", side: 0 })).toBe(true); expect(manager.react("clear", "evade", { mouth: "a", side: 0 })).toBe(false);
    context.currentTime += 9; expect(manager.react("rough", "crit", { mouth: "b", side: 0 })).toBe(true); expect(manager.react("hound", "crit", { mouth: "c", side: 0 })).toBe(false);
  });
});

describe("the audio manager", () => {
  it("does nothing before the player has touched the page, and wakes up when they do", () => {
    const ear = listener(); ear.context.state = "suspended"; const manager = new AudioManager({ shelf: shelf(), context: () => ear.context as never });
    manager.play("press"); manager.cry("clear", "strike"); expect(ear.played).toHaveLength(0);
    manager.unlock(); expect(ear.context.state).toBe("running"); manager.play("accept"); expect(ear.played.length).toBeGreaterThan(0);
  });
  it("lives with a browser that has no sound at all", () => { const manager = new AudioManager({ shelf: shelf(), context: () => { throw new Error("none"); } }); expect(() => { manager.unlock(); manager.play("press"); manager.ready(cast); manager.setMood("boss"); manager.leave(); manager.dispose(); }).not.toThrow(); });
  it("makes one sound of three that come at once, and two of two that do not", () => {
    // A clock of its own: on a busy computer, calculating the first sound takes longer than the moment that counts as one
    let now = 1000; const clock = vi.spyOn(performance, "now").mockImplementation(() => now), { manager, played } = open(), music = played.length;
    manager.fight(0, "block"); const one = played.length; now += 10; manager.fight(1, "block"); manager.fight(-1, "block"); expect(played.length).toBe(one);
    now += 40; manager.fight(0, "block"); expect(played.length - one).toBe(one - music); clock.mockRestore();
  });
  it("leaves out small things first when too much is heard", () => {
    const { manager, played } = open(), busy = (manager as unknown as { instruments: { busy: { sfx: number } } }).instruments.busy, count = (act: () => void) => { const before = played.length; act(); return played.length - before; };
    busy.sfx = 80; expect(count(() => { manager.fight(0, "step"); })).toBe(0); expect(count(() => { manager.fight(0, "poise"); })).toBeGreaterThan(0);
    busy.sfx = 200; expect(count(() => { manager.fight(0, "warn"); })).toBe(0);
  });
  it("lets go of everything", () => { const { manager, context } = open(); manager.setMood("battle"); manager.dispose(); expect(context.state).toBe("closed"); expect(() => { manager.play("press"); }).not.toThrow(); });
});

/** A band whose files come from nowhere: each is as long as it says, and nothing has to be unpacked. */
function band({ ok = () => true, left = {} }: { ok?: (url: string) => boolean; left?: Places } = {}) {
  const ear = listener(), asked: string[] = [];
  const score = new Score(ear.instruments, (url) => { asked.push(url); return ok(url) ? Promise.resolve({ ok: true, arrayBuffer: () => Promise.resolve(new ArrayBuffer(8)) } as Response) : Promise.reject(new Error("offline")); }, () => Promise.resolve({ length: 32000 * 24, duration: 24 } as AudioBuffer), left);
  /** Lets time go by in steps, as the page does. */
  const listen = async (seconds: number, step = 0.4) => { for (let t = 0; t < seconds; t += step) { ear.context.currentTime += step; score.go(); await calm(); } };
  return { ...ear, score, asked, listen };
}
const calm = async () => { for (let i = 0; i < 12; i++) await Promise.resolve(); };

describe("the music", () => {
  it("plays the opening once and then goes round for ever", () => {
    for (const mood of MOODS) {
      const { opening, round } = TRACKS[mood], all = Array.from({ length: opening.length + round.length * 2 }, (_, n) => partAt(mood, n));
      expect(all, mood).toEqual([...opening, ...round, ...round]);
    }
  });
  it("begins each part exactly when the one before is over", async () => {
    for (const mood of MOODS) {
      const { score, played, listen } = band(); score.play(mood); await calm(); await listen(150);
      const parts = TRACKS[mood].parts as Record<string, number>; expect(played.length, mood).toBeGreaterThan(5);
      for (const [i, { start }] of played.entries()) if (i) expect(start - played[i - 1]!.start, `${mood} ${i}`).toBeCloseTo(parts[partAt(mood, i - 1)]!, 6);
      score.stop();
    }
  });
  it("fetches only what comes next, and each file once", async () => {
    const { score, asked, listen } = band(); score.play("battle"); await calm(); expect(new Set(asked).size).toBe(2);
    await listen(200); expect(asked.length).toBe(new Set(asked).size); expect(asked.length).toBe(Object.keys(TRACKS.battle.parts).length);
    expect((score as unknown as { ready: Map<string, unknown> }).ready.size).toBeLessThanOrEqual(1); score.stop();
  });
  it("is silent without its files, and nobody notices", async () => { const { score, played, listen } = band({ ok: () => false }); score.play("village"); await calm(); await listen(20); expect(played.length).toBe(0); expect(() => { score.stop(); }).not.toThrow(); });
  it("goes on where it can after a pause, and does not catch up", async () => {
    const { score, played, context, listen } = band(); score.play("village"); await calm(); await listen(3); const before = played.length; context.currentTime += 600; score.go(); await calm(); await listen(2);
    expect(played.length - before).toBeLessThanOrEqual(2); expect(played.at(-1)!.start).toBeGreaterThan(context.currentTime - 3); score.stop();
  });
  it("changes from one piece to the other without playing both for long", async () => {
    const { score, played, context, listen } = band(); score.play("village"); await calm(); await listen(4); const old = played.length, now = context.currentTime; score.play("battle"); await calm(); await listen(1);
    for (const p of played.slice(0, old)) expect(p.stop).toBeLessThan(now + 2.5); expect(played.length).toBeGreaterThan(old); expect(score.mood).toBe("battle"); score.play(null); expect(score.mood).toBeNull();
  });
  it("goes on where it was when somebody comes back, and never begins again", async () => {
    const { score, played, context, listen } = band(); score.play("village"); await calm(); await listen(30);
    const before = score.places().village!; expect(before.place).toBe(1); expect(before.into).toBeCloseTo(30 - TRACKS.village.parts.morning, 0);
    score.play("battle"); await calm(); await listen(60); const count = played.length; score.play("village"); await calm(); await listen(0.4);
    expect(played[count]!.from).toBeCloseTo(before.into, 0); expect(score.places().village!.place).toBe(1);
    // And from there on without a gap
    await listen(40); const next = played.slice(count); expect(next[1]!.start - next[0]!.start).toBeCloseTo(TRACKS.village.parts.market - next[0]!.from, 6); expect(next[1]!.from).toBe(0);
    score.play("battle"); await calm(); await listen(1); expect(score.places().battle!.place).toBeGreaterThan(1); expect(context.currentTime).toBeGreaterThan(100); score.stop();
  });
  it("is never silent while somebody walks through the game", async () => {
    const { score, played, context, listen } = band(); score.play("title"); await calm(); await listen(5); const heard = new Set<Mood>(["title"]);
    for (const mood of ["village", "battle", "village", "boss", "village", "title", "village", "battle", "battle", "village"] as const) {
      const n = played.length, changes = mood !== score.mood; score.play(mood); await calm(); await listen(0.4);
      // Only the first time does a piece begin with its first beat
      if (changes) expect(played[n]!.from > 0, mood).toBe(heard.has(mood)); heard.add(mood); await listen(7 + played.length % 5);
    }
    for (let t = 4; t < context.currentTime - 1; t += 0.1) expect(played.some((p) => p.start <= t && p.stop > t), `silent after ${t.toFixed(1)} s`).toBe(true);
    score.stop();
  });
  it("plays the old piece until the new one is there, however long that takes", async () => {
    let there = false; const { score, played, context, listen } = band({ ok: (url) => there || url.includes("/village/") }); score.play("village"); await calm(); await listen(5); score.play("battle"); await calm(); vi.useFakeTimers();
    try { await listen(50); expect(Math.max(...played.map((p) => p.stop))).toBeGreaterThan(context.currentTime); expect(score.places().battle).toBeUndefined(); there = true; await vi.advanceTimersByTimeAsync(5100); } finally { vi.useRealTimers(); }
    expect(score.mood).toBe("battle"); score.stop();
  });
  it("is not disturbed by somebody who changes their mind at once", async () => { const { score, played, listen } = band(); score.play("village"); await calm(); await listen(4); const n = played.length, stops = played.map((p) => p.stop); score.play("boss"); score.play("village"); await calm(); await listen(2); expect(played.length).toBe(n); expect(played.map((p) => p.stop)).toEqual(stops); score.stop(); });
  it("survives a page that is thrown away and loaded again", async () => {
    const box = shelf(), { score, listen } = band(); score.play("village"); await calm(); await listen(30); keepPlaces(box, score.places(), 1000); score.stop();
    const left = readPlaces(box, 60_000), again = band({ left }); again.score.play("village"); await calm(); expect(left.village!.place).toBe(1); await again.listen(0.4); expect(again.score.places().village!.into).toBeCloseTo(left.village!.into, 0); again.score.stop();
    expect(readPlaces(box, 3_600_000)).toEqual({}); for (const odd of ["", "{", "null", "7", '{"at":1000}', '{"at":1000,"places":{"village":{"place":-1,"into":2},"boss":{"place":1,"into":900},"battle":{"place":"x","into":1},"title":{}}}']) expect(readPlaces(shelf({ "music-places": odd }), 1000), odd).toEqual({});
  });
  it("comes back by itself after a call, but not when it is switched off", async () => {
    vi.useFakeTimers();
    try {
      const { manager, context, box } = open(); manager.setMood("village"); await vi.advanceTimersByTimeAsync(2100); context.state = "interrupted"; await vi.advanceTimersByTimeAsync(2100); expect(context.state).toBe("running");
      await vi.advanceTimersByTimeAsync(2100); expect(box.kept["music-places"]).toBeDefined();
      manager.change({ on: false }); await vi.advanceTimersByTimeAsync(6000); expect(context.state).toBe("suspended"); manager.dispose();
    } finally { vi.useRealTimers(); }
  });
});

describe("the notes of the music", () => {
  const all = (Object.entries(PIECES) as [Mood, Piece][]).flatMap(([id, piece]) => Object.entries(piece.parts).map(([name, part]) => { const s = new Studio(piece, name, true); part.write(s); return { id, name, piece, s }; }));
  it("fill every bar of every part, and every part is played", () => { expect(all.length).toBeGreaterThan(15); for (const [id, p] of Object.entries(PIECES) as [Mood, Piece][]) { expect(new Set([...p.opening, ...p.round]), id).toEqual(new Set(Object.keys(p.parts))); expect(TRACKS[id].round).toEqual(p.round); for (const k of Object.keys(p.parts)) expect((TRACKS[id].parts as Record<string, number>)[k]).toBeCloseTo(lengthOf(p, k), 4); } });
  it("stay within reach of the sounds: nearly all belong to the scale", () => {
    for (const { id, name, s } of all) { const notes = s.tunes.flatMap((t) => t.notes), own = new Set(id === "boss" ? [0, 1, 2, 3, 4, 5, 7, 9, 10] : [0, 2, 4, 5, 7, 9, 10]); expect(notes.filter((n) => own.has(n.pitch % 12)).length / notes.length, `${id} ${name}`).toBeGreaterThan(0.95); }
  });
  it("never rest on a note that rubs against its chord", () => {
    // A seventh that is meant, and the two notes that make the boss's flute sound like a lament
    for (const { id, name, s } of all) for (const { seat, notes } of s.tunes) for (const n of notes) {
      if (seat === "bell" || seat === "chime" || (id === "boss" && name === "embers")) continue;
      const c = s.chords.findLast((x) => x.beat <= n.beat + 1e-6)!, pc = n.pitch % 12; if (c.tones.includes(pc) || n.long < 1.5) continue;
      expect(c.tones.some((t) => (pc - t + 12) % 12 === 1 || (t - pc + 12) % 12 === 1), `${id} ${name}: ${seat} at beat ${n.beat}`).toBe(false);
    }
  });
  it("refuse a bar that is too long or a note that does not exist", () => { expect(() => read("D4:3 E4:2")).toThrow(/beats/); expect(() => read("H4:4")).toThrow(/read/); });
});
