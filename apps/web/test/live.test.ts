import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { BattleView, ChatMessage, FightNews, LiveEvents } from "@bell/contracts";

// The browser's end of the open connection, with a server that only exists here.

class Stream {
  static readonly OPEN = 1; static readonly CLOSED = 2;
  static all: Stream[] = [];
  readyState = 1;
  onerror: (() => void) | null = null;
  readonly #on = new Map<string, (e: { data: string }) => void>();
  constructor() { Stream.all.push(this); }
  addEventListener(event: string, f: (e: { data: string }) => void) { this.#on.set(event, f); }
  close() { this.readyState = 2; }
  say<E extends keyof LiveEvents>(event: E, data: LiveEvents[E]) { this.#on.get(event)!({ data: JSON.stringify(data) }); }
  static get last() { return Stream.all.at(-1)!; }
}
const page = { hidden: false, listeners: [] as (() => void)[], addEventListener: (_: string, l: () => void) => { page.listeners.push(l); }, removeEventListener: () => {} };
const asked: string[] = [];
let answers: Record<string, unknown>;

const battle = (id: string, turn = 0, more: Partial<BattleView> = {}) => ({ id, turn, status: "active", rivals: { people: {}, left: 30_000 }, result: null, ...more }) as unknown as BattleView;
const message = (id: number, words = `no ${id}`): ChatMessage => ({ id: String(id), name: "Sae", level: 3, words, at: "2027-01-02T12:00:00.000Z" });
const hello = { online: 2, waiting: 0, searching: false, fight: null };
const settled = () => vi.advanceTimersByTimeAsync(1);

let line: typeof import("../src/live.ts").line, close: () => void;
beforeEach(async () => {
  vi.useFakeTimers();
  vi.resetModules();
  Stream.all = []; asked.length = 0; page.hidden = false; page.listeners = [];
  answers = { "/api/chat": { messages: [message(1)], blocked: [] }, "/api/arena/search": { fight: null }, "/api/arena/cancel": {} };
  vi.stubGlobal("EventSource", Stream);
  vi.stubGlobal("document", page);
  vi.stubGlobal("window", globalThis);
  vi.stubGlobal("fetch", async (path: string) => { asked.push(path); return { ok: path in answers, json: async () => answers[path] ?? { error: "not_found", message: "gone" } }; });
  ({ line } = await import("../src/live.ts"));
  close = line.open();
});
afterEach(() => { close(); vi.useRealTimers(); vi.unstubAllGlobals(); });

describe("the open connection", () => {
  it("only counts as connected after the server has spoken, and says when it is gone", async () => {
    expect(line.now.connected).toBe(false);
    Stream.last.say("hello", hello);
    expect(line.now).toMatchObject({ connected: true, crowd: { online: 2, waiting: 0 } });
    await settled();
    expect(line.now.messages.map((m) => m.id)).toEqual(["1"]);
    Stream.last.onerror!();
    expect(line.now.connected).toBe(false);
    // The browser tries again by itself, unless the answer was no connection at all
    expect(Stream.all).toHaveLength(1);
    Stream.last.readyState = 2;
    Stream.last.onerror!();
    await vi.advanceTimersByTimeAsync(15_000);
    expect(Stream.all).toHaveLength(2);
  });
  it("lets the server sleep while nobody looks, but not during a search", async () => {
    Stream.last.say("hello", hello);
    const look = (hidden: boolean) => { page.hidden = hidden; for (const l of page.listeners) l(); };
    await line.search({ discipline: "edge", elements: ["ember", "tide"] });
    look(true); await vi.advanceTimersByTimeAsync(130_000);
    expect(Stream.last.readyState).toBe(1);
    line.stop(); look(true); await vi.advanceTimersByTimeAsync(130_000);
    expect(Stream.last.readyState).toBe(2);
    look(false);
    expect(Stream.all.length).toBeGreaterThan(1);
  });
});

describe("a search for a rival", () => {
  const wish = { discipline: "edge", elements: ["ember", "tide"] } as const;
  it("waits for the connection, and is asked for again when the server has forgotten it", async () => {
    await line.search({ ...wish, elements: ["ember", "tide"] });
    expect(asked).not.toContain("/api/arena/search");
    Stream.last.say("hello", hello); await settled();
    expect(asked.filter((p) => p === "/api/arena/search")).toHaveLength(1);
    Stream.last.say("hello", { ...hello, searching: true }); await settled();
    expect(asked.filter((p) => p === "/api/arena/search")).toHaveLength(1);
    Stream.last.say("hello", hello); await settled();
    expect(asked.filter((p) => p === "/api/arena/search")).toHaveLength(2);
  });
  it("ends with a fight, whoever was there first", async () => {
    const begun: FightNews[] = [];
    line.onFight = (n) => { begun.push(n); };
    Stream.last.say("hello", hello);
    answers["/api/arena/search"] = { fight: { battle: battle("x"), events: [] } };
    await line.search({ ...wish, elements: ["ember", "tide"] });
    expect(begun.map((n) => n.battle.id)).toEqual(["x"]);
    expect(line.now.wish).toBeNull();
    line.follow(null);
    Stream.last.say("fight", { battle: battle("y"), events: [], from: 0 });
    expect(begun.map((n) => n.battle.id)).toEqual(["x", "y"]);
  });
  it("is over when the server refuses it", async () => {
    Stream.last.say("hello", hello);
    delete answers["/api/arena/search"];
    await expect(line.search({ ...wish, elements: ["ember", "tide"] })).rejects.toThrow("gone");
    expect(line.now.wish).toBeNull();
  });
});

describe("a fight between people", () => {
  it("keeps its news until the screen is ready for them, and leaves alone what belongs to another fight", () => {
    const wake = vi.fn(), begun = vi.fn();
    line.onFight = begun; line.wake = wake;
    line.follow(battle("x"));
    Stream.last.say("fight", { battle: battle("x", 1), events: [], from: 0 });
    Stream.last.say("fight", { battle: battle("x", 2), events: [], from: 1 });
    expect(line.inbox.map((n) => n.battle.turn)).toEqual([1, 2]);
    expect(wake).toHaveBeenCalledTimes(2);
    // The end of a fight that somebody has left already
    Stream.last.say("fight", { battle: battle("old", 9, { status: "finished" }), events: [], from: 9 });
    expect(begun).not.toHaveBeenCalled();
    line.follow(null);
    expect(line.inbox).toEqual([]);
  });
  it("asks where it stands after a gap, and finds a fight that began during it", async () => {
    line.follow(battle("x"));
    answers["/api/battles/x"] = battle("x", 5);
    Stream.last.say("hello", { ...hello, fight: "x" }); await settled();
    expect(line.inbox).toMatchObject([{ from: -1, battle: { turn: 5 } }]);
    line.follow(null);
    const begun = vi.fn(); line.onFight = begun;
    answers["/api/battles/y"] = battle("y", 3);
    Stream.last.say("hello", { ...hello, fight: "y" }); await settled();
    expect(begun).toHaveBeenCalledOnce();
  });
  it("against the AI has no news", () => {
    line.follow({ ...battle("solo"), rivals: undefined } as unknown as BattleView);
    line.inbox.push({} as FightNews);
    line.follow(null);
    expect(line.inbox).toHaveLength(1);
  });
});

describe("the chat", () => {
  it("counts what is new only while it is closed, and shows nothing twice", async () => {
    Stream.last.say("hello", hello); await settled();
    Stream.last.say("chat", message(2)); Stream.last.say("chat", message(2));
    expect(line.now.unread).toBe(1);
    line.talk(true);
    expect(line.now.unread).toBe(0);
    Stream.last.say("chat", message(4)); Stream.last.say("chat", message(3));
    expect(line.now.unread).toBe(0);
    expect(line.now.messages.map((m) => m.id)).toEqual(["1", "2", "3", "4"]);
    Stream.last.say("unsaid", { id: "3" });
    expect(line.now.messages.map((m) => m.id)).toEqual(["1", "2", "4"]);
  });
  it("keeps the last hundred", async () => {
    Stream.last.say("hello", hello); await settled();
    for (let i = 2; i < 150; i++) Stream.last.say("chat", message(i));
    expect(line.now.messages).toHaveLength(100);
    expect(line.now.messages.at(-1)!.id).toBe("149");
  });
});
