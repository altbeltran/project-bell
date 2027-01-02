import type { FastifyInstance } from "fastify";
import { sql } from "kysely";
import pg from "pg";
import { afterAll, beforeAll, describe, expect, inject, it } from "vitest";
import type { BattleView, Me, TurnResult } from "@bell/contracts";
import { ENCOUNTERS, NO_POINTS } from "@bell/content";
import { RULES, setupOf } from "@bell/engine";
import { verifyReplay } from "../src/battles.ts";
import type { Db } from "../src/db.ts";
import { AlreadyPosted, post } from "../src/ledger.ts";
import { EASY, NINJA, Visitor, startApp, visitor } from "./helpers.ts";

let app: FastifyInstance, db: Db, stop: () => Promise<void>, owner: pg.Pool;
beforeAll(async () => {
  ({ app, db, stop } = await startApp());
  owner = new pg.Pool({ connectionString: inject("ownerUrl"), max: 2 });
});
afterAll(async () => { await stop(); await owner.end(); });

describe("guest accounts", () => {
  it("keep the same account when the page is refreshed", async () => {
    const v = new Visitor(app);
    const first = await v.signIn(), again = await v.signIn();
    expect(again).toEqual(first);
    expect(first).toMatchObject({ name: expect.stringMatching(/^Unsworn-/), character: null, gold: 0, items: [], missions: {}, run: null });
  });
  it("use a cookie that scripts cannot read, and store only its hash", async () => {
    const r = await app.inject({ method: "POST", url: "/api/session" });
    const cookie = String(r.headers["set-cookie"]);
    expect(cookie).toMatch(/HttpOnly/);
    expect(cookie).toMatch(/SameSite=Lax/);
    const token = cookie.split(";")[0]!.split("=")[1]!;
    const stored = await db.selectFrom("sessions").select("token_hash").execute();
    expect(stored.some((s) => s.token_hash.toString("utf8").includes(token) || s.token_hash.toString("base64url") === token)).toBe(false);
  });
  it("end when the session expires or the account is banned", async () => {
    const v = await visitor(app), w = await visitor(app);
    const name = async (x: Visitor) => (await x.request("GET", "/api/me")).json<Me>().name;
    await sql`update sessions set expires_at = now() - interval '1 second' where account_id = (select account_id from characters where name = ${await name(v)})`.execute(db);
    await sql`update accounts set status = 'banned' where id = (select account_id from characters where name = ${await name(w)})`.execute(db);
    for (const x of [v, w]) expect((await x.request("GET", "/api/me")).statusCode).toBe(401);
  });
});

describe("a code for newcomers", () => {
  it("is asked for once, and keeps nobody out who is in already", async () => {
    const early = await visitor(app), test = await startApp(undefined, "Kagari-7");
    try {
      const open = async (code?: string) => { const v = new Visitor(test.app), r = await v.request("POST", "/api/session", code === undefined ? undefined : { code }); return [r.statusCode, r.json().error, v] as const; };
      for (const wrong of [undefined, "", "kagari", "Kagari-77"]) expect((await open(wrong)).slice(0, 2), String(wrong)).toEqual([403, "needs_code"]);
      const [status, , v] = await open(" kagari-7 "); expect(status).toBe(200);
      expect((await v.request("POST", "/api/session")).statusCode).toBe(200);
      const old = new Visitor(test.app); old.cookie = early.cookie; expect((await old.request("POST", "/api/session")).statusCode).toBe(200);
      // Nothing else can be reached without a session
      expect((await new Visitor(test.app).request("GET", "/api/me")).statusCode).toBe(401);
    } finally { await test.stop(); }
  });
});

describe("a fight", () => {
  it("at the Training Ground can be won, pays nothing and leaves the character as it was", async () => {
    const v = await visitor(app, { discipline: "edge", element: "storm" }), before = await v.me();
    const end = await v.playOut(await v.start());
    expect(end.result).toEqual({ winner: 0, reason: "fought" });
    expect((await v.turn(end, "strike", "hound")).statusCode).toBe(409);
    expect(await v.me()).toEqual(before);
  });
  it("can be lost", async () => {
    const v = await visitor(app);
    let b = await v.start({ ...EASY, encounter: "kiln-mother", discipline: "edge" });
    // Gathering chakra and never using it is a reliable way to lose
    while (b.status === "active") b = (await v.turn(b, "charge", "you")).json<TurnResult>().battle;
    expect(b.result).toEqual({ winner: 1, reason: "fought" });
  });
  it("by ranked rules can end level, and frees the player all the same", async () => {
    const v = await visitor(app), b = await v.start({ ...EASY, encounter: "mirror-dojo" });
    // Nobody stays unhurt for 400 actions, so the last one is set up by hand
    const state = { ...b.state, seq: RULES.actionLimit - 1, fighters: b.state.fighters.map((f) => ({ ...f, hp: setupOf(b.setup, f.id).stats.hp, statuses: [] })) };
    await db.updateTable("battles").set({ state: JSON.stringify(state) }).where("id", "=", b.id).execute();
    const end = (await v.turn(b, "charge", "you")).json<TurnResult>();
    expect(end.events.at(-1)).toEqual({ type: "end", winner: "draw" });
    expect(end.battle).toMatchObject({ status: "finished", result: { winner: "draw", reason: "fought" } });
    expect((await v.request("GET", "/api/battles/current")).json()).toEqual({ battle: null });
    expect((await v.me()).record).toEqual({ won: 0, lost: 0 });
  });
  it("continues after the browser is closed", async () => {
    const v = await visitor(app);
    const b = await v.start();
    const after = (await v.turn(b, "strike", "hound")).json<TurnResult>().battle;
    const reopened = new Visitor(app);
    reopened.cookie = v.cookie;
    const { battle } = (await reopened.request("GET", "/api/battles/current")).json<{ battle: BattleView }>();
    expect(battle).toEqual(after);
    expect((await reopened.playOut(battle)).status).toBe("finished");
    expect((await v.request("GET", "/api/battles/current")).json()).toEqual({ battle: null });
  });
  it("must be finished or given up before another starts", async () => {
    const v = await visitor(app);
    const b = await v.start();
    const second = await v.request("POST", "/api/battles", EASY);
    expect(second.statusCode).toBe(409);
    expect(second.json()).toMatchObject({ error: "already_fighting", battle: { id: b.id } });
    const given = await v.request("POST", `/api/battles/${b.id}/forfeit`);
    expect(given.json()).toMatchObject({ status: "finished", result: { winner: 1, reason: "forfeit" } });
    expect((await v.request("POST", "/api/battles", EASY)).statusCode).toBe(200);
  });
  it("expires after a day away, freeing the player", async () => {
    const v = await visitor(app);
    const b = await v.start();
    await sql`update battles set turn_deadline = now() - interval '1 minute' where id = ${b.id}`.execute(db);
    expect((await v.turn(b, "strike", "hound")).statusCode).toBe(409);
    expect((await v.request("GET", "/api/battles/current")).json()).toEqual({ battle: null });
    expect((await v.request("POST", "/api/battles", EASY)).statusCode).toBe(200);
  });
  it("from an older engine version is set aside instead of continuing under new rules", async () => {
    const v = await visitor(app);
    const b = await v.start();
    await sql`update battles set engine_version = '0' where id = ${b.id}`.execute(db);
    expect((await v.request("GET", "/api/battles/current")).json()).toEqual({ battle: null });
  });
  it.each(ENCOUNTERS.map((e) => e.id))("%s replays to exactly the same result", async (encounter) => {
    const v = await visitor(app);
    const end = await v.playOut(await v.start({ ...EASY, encounter }));
    expect(await verifyReplay(db, end.id)).toEqual({ ok: true, actions: end.turn });
  });
  it("exposes a tampered record", async () => {
    const v = await visitor(app);
    const end = await v.playOut(await v.start());
    await owner.query("update battle_actions set action = jsonb_set(action, '{action}', '\"charge\"') || '{\"target\":\"you\"}' where battle_id = $1 and actor = 'you' and seq = (select min(seq) from battle_actions where battle_id = $1 and actor = 'you')", [end.id]);
    expect(await verifyReplay(db, end.id)).toMatchObject({ ok: false });
  });
});

describe("cheating", () => {
  it("the seed never leaves the server", async () => {
    const v = await visitor(app);
    const started = await v.request("POST", "/api/battles", EASY);
    const b = started.json<TurnResult>().battle;
    const bodies = [started, await v.turn(b, "strike", "hound"), await v.request("GET", "/api/battles/current"), await v.turn(b, "strike", "hound")].map((r) => r.body);
    const { seed } = await db.selectFrom("battles").select("seed").where("id", "=", b.id).executeTakeFirstOrThrow();
    for (const body of bodies) {
      expect(body).not.toMatch(/seed/i);
      for (const form of ["hex", "base64", "base64url"] as const) expect(body).not.toContain(seed.toString(form));
    }
  });
  it("illegal moves change nothing", async () => {
    const v = await visitor(app);
    const b = await v.start();
    for (const [action, target] of [["final-toll", "hound"], ["strike", "you"], ["strike", "nobody"], ["open-the-kiln", "hound"], ["guard", "you"], ["dodge", "hound"], ["charge", "hound"], ["__proto__", "hound"]] as const) {
      const r = await v.turn(b, action, target);
      expect(r.statusCode, action).toBe(400);
      expect(r.json().error).toBe("illegal_action");
    }
    expect((await v.request("GET", "/api/battles/current")).json().battle).toEqual(b);
  });
  it.each([
    ["claimed damage", { turn: 0, action: "strike", target: "hound", damage: 9999 }],
    ["another fighter's turn", { turn: 0, action: "strike", target: "hound", actor: "hound" }],
    ["a negative turn", { turn: -1, action: "strike", target: "hound" }],
    ["a fractional turn", { turn: 0.5, action: "strike", target: "hound" }],
    ["a missing target", { turn: 0, action: "strike" }],
    ["the wrong type", { turn: "0", action: ["strike"], target: {} }],
    ["nothing", undefined],
  ])("rejects %s", async (_what, body) => {
    const v = await visitor(app);
    const b = await v.start();
    expect((await v.request("POST", `/api/battles/${b.id}/turns`, body)).statusCode).toBe(400);
  });
  it.each([
    ["an unknown discipline", { ...EASY, discipline: "god" }, 400],
    ["the same element twice", { ...EASY, elements: ["ember", "ember"] }, 400],
    ["an unknown fight", { ...EASY, encounter: "free-money" }, 404],
    ["custom stats", { ...EASY, stats: { hp: 1e9 } }, 400],
  ])("rejects starting with %s", async (_what, body, status) => {
    expect((await (await visitor(app)).request("POST", "/api/battles", body)).statusCode).toBe(status);
  });
  it("20 copies of one move at the same moment count once", async () => {
    const v = await visitor(app);
    const b = await v.start();
    const codes = (await Promise.all(Array.from({ length: 20 }, () => v.turn(b, "strike", "hound")))).map((r) => r.statusCode);
    expect(codes.filter((c) => c === 200)).toHaveLength(1);
    expect(codes.filter((c) => c === 409)).toHaveLength(19);
    const now = (await v.request("GET", "/api/battles/current")).json<{ battle: BattleView }>().battle;
    expect(await verifyReplay(db, b.id)).toEqual({ ok: true, actions: now.turn });
  });
  it("20 starts at the same moment open one fight", async () => {
    const v = await visitor(app);
    const codes = (await Promise.all(Array.from({ length: 20 }, () => v.request("POST", "/api/battles", EASY)))).map((r) => r.statusCode);
    expect(codes.filter((c) => c === 200)).toHaveLength(1);
  });
  it("20 copies of the winning move pay one reward", async () => {
    const v = await visitor(app);
    await v.ok("/api/missions/accept", { mission: "first-toll" });
    const { battle: b } = await v.ok<TurnResult>("/api/missions/fight");
    await sql`update battles set state = jsonb_set(state, '{fighters,1,hp}', '1') where id = ${b.id}`.execute(db);
    const codes = (await Promise.all(Array.from({ length: 20 }, () => v.turn(b, "strike", "sentinel")))).map((r) => r.statusCode);
    expect(codes.filter((c) => c === 200)).toHaveLength(1);
    expect(await v.me()).toMatchObject({ gold: 40, character: { level: 2, xp: 5 }, missions: { "first-toll": { times: 1 } }, run: null });
  });
  it("a reward key can never be posted twice", async () => {
    const v = await visitor(app);
    await v.mission("first-toll");
    const { id } = await db.selectFrom("characters").select("id").where("name", "=", (await v.me()).name).executeTakeFirstOrThrow();
    const run = await db.selectFrom("mission_runs").select("id").where("character_id", "=", id).executeTakeFirstOrThrow();
    const again = db.transaction().execute((tx) => post(tx, { key: `mission:${run.id}:reward`, reason: "x", currency: "mon", from: { kind: "system", key: "mint:mission" }, to: { kind: "character", id }, amount: 40 }));
    await expect(again).rejects.toThrow(AlreadyPosted);
  });
});

describe("access", () => {
  const routes = (id: string): ["GET" | "POST", string, unknown?][] => [
    ["GET", "/api/me"], ["GET", "/api/battles/current"], ["POST", "/api/battles", EASY],
    ["POST", `/api/battles/${id}/turns`, { turn: 0, action: "strike", target: "hound" }], ["POST", `/api/battles/${id}/forfeit`],
    ["POST", "/api/character", NINJA()], ["POST", "/api/character/attributes", NO_POINTS], ["POST", "/api/character/element", { element: "ember" }],
    ["POST", "/api/character/gear", { slot: "weapon", item: null }], ["POST", `/api/items/${id}/enhance`, { to: 1 }],
    ["POST", "/api/missions/accept", { mission: "first-toll" }], ["POST", "/api/missions/abandon"], ["POST", "/api/missions/fight"],
  ];
  it("every route needs a session", async () => {
    const b = await (await visitor(app)).start();
    for (const [method, url, body] of routes(b.id)) expect((await new Visitor(app).request(method, url, body)).statusCode, url).toBe(401);
  });
  it("another player's fight looks as if it does not exist", async () => {
    const mine = await visitor(app), other = await visitor(app);
    const b = await mine.start();
    for (const [method, url, body] of routes(b.id).slice(3, 5)) expect((await other.request(method, url, body)).statusCode, url).toBe(404);
    expect((await mine.request("GET", "/api/battles/current")).json().battle).toEqual(b);
  });
  it("requests sent by other sites are refused", async () => {
    const v = await visitor(app);
    expect((await v.request("POST", "/api/battles", EASY, { origin: "https://evil.example" })).statusCode).toBe(400);
    expect((await v.request("POST", "/api/battles", EASY, { origin: "http://localhost:8787", host: "localhost:8787" })).statusCode).toBe(200);
    const form = await app.inject({ method: "POST", url: "/api/battles", headers: { cookie: v.cookie, "content-type": "text/plain" }, payload: JSON.stringify(EASY) });
    expect(form.statusCode).toBe(415);
  });
  it("too many requests are slowed down", async () => {
    const limited = await startApp({ requests: 5, sessions: 2 });
    try {
      const codes = async (n: number, send: () => Promise<{ statusCode: number }>) => { const out = []; for (let i = 0; i < n; i++) out.push((await send()).statusCode); return out; };
      expect(await codes(4, () => limited.app.inject({ method: "POST", url: "/api/session" }))).toEqual([200, 200, 429, 429]);
      expect(await codes(7, () => limited.app.inject("/healthz"))).toEqual([200, 200, 200, 200, 200, 429, 429]);
    } finally { await limited.stop(); }
  });
  it("sends security headers and hides internal errors", async () => {
    const r = await app.inject("/healthz");
    expect(r.headers["content-security-policy"]).toMatch(/script-src 'self'(;|$)/);
    expect(r.headers["x-content-type-options"]).toBe("nosniff");
    const broken = await startApp();
    await broken.app.inject("/healthz");
    await broken.db.destroy();
    const failed = await broken.app.inject("/healthz");
    expect(failed.statusCode).toBe(500);
    expect(failed.json()).toEqual({ error: "server_error", message: expect.any(String) });
    expect(failed.body).not.toMatch(/driver|postgres|kysely/i);
    await broken.app.close();
  });
});
