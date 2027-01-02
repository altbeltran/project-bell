import { randomBytes } from "node:crypto";
import type { FastifyInstance, LightMyRequestResponse } from "fastify";
import { inject } from "vitest";
import { DEFAULT_APPEARANCE } from "@bell/content";
import type { BattleView, CreateCharacter, LiveEvents, Me, StartBattle, TurnResult } from "@bell/contracts";
import { chooseAction } from "@bell/engine";
import { seededRng } from "@bell/engine/testing";
import { buildApp } from "../src/app.ts";
import type { AppOptions } from "../src/app.ts";
import { openDatabase } from "../src/db.ts";
import type { Db } from "../src/db.ts";

export async function startApp(limits: AppOptions["limits"] = { requests: 100_000, sessions: 100_000 }, accessCode?: string): Promise<{ app: FastifyInstance; db: Db; stop: () => Promise<void> }> {
  const db = openDatabase(inject("appUrl"), 20);
  const app = await buildApp({ db, production: false, log: false, limits, accessCode });
  return { app, db, stop: async () => { await app.close(); await db.destroy(); } };
}

export const EASY: StartBattle = { encounter: "ash-road", discipline: "warden", elements: ["tide", "ember"] };

export const NINJA = (): CreateCharacter => ({ name: `T${randomBytes(6).toString("hex")}`, discipline: "warden", element: "tide", appearance: DEFAULT_APPEARANCE });

/** A visitor with a cookie, talking to the server exactly as a browser does. */
export class Visitor {
  app: FastifyInstance;
  cookie = "";
  constructor(app: FastifyInstance) { this.app = app; }

  async request(method: "GET" | "POST", url: string, body?: unknown, headers: Record<string, string> = {}): Promise<LightMyRequestResponse> {
    const r = await this.app.inject({ method, url, headers: { ...(this.cookie && { cookie: this.cookie }), ...headers }, ...(body !== undefined && { payload: body as object }) });
    const set = r.headers["set-cookie"];
    if (set) this.cookie = String(set).split(";")[0]!;
    return r;
  }
  async signIn(): Promise<Me> { return (await this.request("POST", "/api/session")).json(); }
  async me(): Promise<Me> { return (await this.request("GET", "/api/me")).json(); }
  /** Sends a request that must succeed. */
  async ok<T = Me>(url: string, body?: unknown): Promise<T> {
    const r = await this.request("POST", url, body);
    if (r.statusCode !== 200) throw new Error(`${url}: ${r.body}`);
    return r.json<T>();
  }
  async start(b: StartBattle = EASY): Promise<BattleView> { return (await this.request("POST", "/api/battles", b)).json<TurnResult>().battle; }
  turn(b: BattleView, action: string, target: string) { return this.request("POST", `/api/battles/${b.id}/turns`, { turn: b.turn, action, target }); }

  /** Accepts a mission and plays it to the end. Returns the last fight. */
  async mission(mission: string): Promise<BattleView> {
    await this.ok("/api/missions/accept", { mission });
    for (;;) {
      const end = await this.playOut((await this.ok<TurnResult>("/api/missions/fight")).battle);
      if (end.result!.winner !== 0 || end.result!.mission!.done) return end;
    }
  }

  /** Plays sensible moves until the fight is over. */
  async playOut(b: BattleView): Promise<BattleView> {
    const rng = seededRng(1);
    while (b.status === "active") {
      const { action, target } = chooseAction(b.setup, b.state, rng);
      const r = await this.turn(b, action, target);
      if (r.statusCode !== 200) throw new Error(r.body);
      b = r.json<TurnResult>().battle;
    }
    return b;
  }
}

/** Someone who has just finished creating a ninja. */
export async function visitor(app: FastifyInstance, ninja: Partial<CreateCharacter> = {}): Promise<Visitor> {
  const v = new Visitor(app);
  await v.signIn();
  await v.ok("/api/character", { ...NINJA(), ...ninja });
  return v;
}

/** What the server says by itself to one open page. Needs a server that listens, because the connection stays open. */
export class Listener {
  readonly heard: { event: keyof LiveEvents; data: unknown }[] = [];
  readonly #stop = new AbortController();
  #wake = (): void => {};
  status = 0;
  headers = new Headers();

  static async open(v: Visitor): Promise<Listener> {
    const l = new Listener(), { port } = v.app.server.address() as { port: number };
    const r = await fetch(`http://127.0.0.1:${port}/api/live`, { headers: { cookie: v.cookie }, signal: l.#stop.signal });
    l.status = r.status; l.headers = r.headers;
    if (r.status === 200) { void l.#read(r); await l.next("hello"); } else await r.arrayBuffer();
    return l;
  }
  async #read(r: Response): Promise<void> {
    let text = "";
    try {
      for await (const part of r.body!.pipeThrough(new TextDecoderStream())) {
        text += part;
        for (let end; (end = text.indexOf("\n\n")) >= 0; text = text.slice(end + 2)) {
          const [, event, data] = /^event: (\w+)\ndata: (.*)$/.exec(text.slice(0, end)) ?? [];
          if (event) this.heard.push({ event: event as keyof LiveEvents, data: JSON.parse(data!) });
        }
        this.#wake();
      }
    } catch { /* Closed by this test or by the server */ }
  }
  all<E extends keyof LiveEvents>(event: E): LiveEvents[E][] { return this.heard.filter((h) => h.event === event).map((h) => h.data as LiveEvents[E]); }
  /** The first one that fits and was not taken before. Waits for it if it has not been said yet. */
  async next<E extends keyof LiveEvents>(event: E, fits: (data: LiveEvents[E]) => boolean = () => true): Promise<LiveEvents[E]> {
    for (const end = Date.now() + 5000; ;) {
      const i = this.heard.findIndex((h) => h.event === event && fits(h.data as LiveEvents[E]));
      if (i >= 0) return this.heard.splice(i, 1)[0]!.data as LiveEvents[E];
      if (Date.now() > end) throw new Error(`The server never said "${event}". It said: ${this.heard.map((h) => h.event).join(", ")}`);
      await new Promise<void>((done) => { this.#wake = done; setTimeout(done, 200); });
    }
  }
  close(): void { this.#stop.abort(); }
}
