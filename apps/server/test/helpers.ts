import type { FastifyInstance, LightMyRequestResponse } from "fastify";
import { inject } from "vitest";
import type { BattleView, StartBattle, TurnResult } from "@bell/contracts";
import { chooseAction } from "@bell/engine";
import { seededRng } from "@bell/engine/testing";
import { buildApp } from "../src/app.ts";
import type { AppOptions } from "../src/app.ts";
import { openDatabase } from "../src/db.ts";
import type { Db } from "../src/db.ts";

export async function startApp(limits: AppOptions["limits"] = { requests: 100_000, sessions: 100_000 }): Promise<{ app: FastifyInstance; db: Db; stop: () => Promise<void> }> {
  const db = openDatabase(inject("appUrl"), 20);
  const app = await buildApp({ db, production: false, log: false, limits });
  return { app, db, stop: async () => { await app.close(); await db.destroy(); } };
}

export const EASY: StartBattle = { encounter: "ash-road", discipline: "warden", elements: ["tide", "ember"] };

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
  async signIn() { const r = await this.request("POST", "/api/session"); return r.json(); }
  async start(b: StartBattle = EASY): Promise<BattleView> { return (await this.request("POST", "/api/battles", b)).json<TurnResult>().battle; }
  turn(b: BattleView, action: string, target: string) { return this.request("POST", `/api/battles/${b.id}/turns`, { turn: b.turn, action, target }); }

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

export async function visitor(app: FastifyInstance): Promise<Visitor> {
  const v = new Visitor(app);
  await v.signIn();
  return v;
}
