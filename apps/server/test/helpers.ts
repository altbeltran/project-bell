import { randomBytes } from "node:crypto";
import type { FastifyInstance, LightMyRequestResponse } from "fastify";
import { inject } from "vitest";
import { DEFAULT_APPEARANCE } from "@bell/content";
import type { BattleView, CreateCharacter, Me, StartBattle, TurnResult } from "@bell/contracts";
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
