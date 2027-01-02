import type { FastifyInstance } from "fastify";
import { sql } from "kysely";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { FORMATS, PARTNERS } from "@bell/content";
import type { BattleView, StartTeamBattle, TurnResult } from "@bell/contracts";
import { stateOf } from "@bell/engine";
import { verifyReplay } from "../src/battles.ts";
import type { Db } from "../src/db.ts";
import { EASY, Visitor, startApp, visitor } from "./helpers.ts";

let app: FastifyInstance, db: Db, stop: () => Promise<void>;
beforeAll(async () => { ({ app, db, stop } = await startApp()); });
afterAll(() => stop());

const STYLES = [{ discipline: "warden", row: "front" }, { discipline: "weaver", row: "back" }, { discipline: "edge", row: "front" }, { discipline: "veil", row: "back" }] as const;
const team = (size: number): StartTeamBattle => ({
  format: FORMATS[size - 1]!.id, discipline: "edge", elements: ["ember", "storm"], row: "front",
  allies: STYLES.slice(0, size - 1).map((s, i) => ({ partner: PARTNERS[i]!, elements: ["tide", "thorn"], ...s })),
});
const start = async (v: Visitor, body: StartTeamBattle = team(3)) => (await v.ok<TurnResult>("/api/battles/team", body)).battle;
const strike = (v: Visitor, b: BattleView, foe = b.state.fighters.find((f) => f.hp > 0 && b.setup.fighters.find((s) => s.id === f.id)!.side === 1)!.id) => v.turn(b, "strike", foe);

describe("practice in a team", () => {
  it.each([1, 2, 3, 4, 5])("%i against as many is played to the end, counts nothing, pays nothing and can be replayed", async (size) => {
    const v = await visitor(app), before = await v.me(), b = await start(v, team(size));
    expect(b).toMatchObject({ seat: "a1", encounter: `${size}v${size}`, status: "active", setup: { mode: "ranked" } });
    expect(b.setup.fighters.map((f) => f.controller)).toEqual(["player", ...Array(size * 2 - 1).fill("ai")]);
    expect(b.setup.fighters.slice(0, size).map((f) => f.name)).toEqual([before.name, ...team(size).allies.map((a) => a.partner)]);
    expect(b.state.active).toBe("a1");
    const end = await v.playOut(b);
    expect(end.result).toEqual({ winner: expect.toBeOneOf([0, 1]), reason: "fought" });
    expect(await v.me()).toEqual(before);
    expect(await verifyReplay(db, end.id)).toEqual({ ok: true, actions: end.turn });
  });
  it("goes on without a player who has fallen, in the same answer", async () => {
    const v = await visitor(app);
    let b = await start(v);
    await sql`update battles set state = jsonb_set(state, '{fighters,0,hp}', '1') where id = ${b.id}`.execute(db);
    // Somebody finds them sooner or later. Gathering chakra does not help against that
    for (let i = 0; i < 40 && b.status === "active"; i++) b = (await v.turn(b, "charge", "a1")).json<TurnResult>().battle;
    expect(b.status).toBe("finished");
    expect(stateOf(b.state, "a1").hp).toBe(0);
    expect(b.result!.reason).toBe("fought");
  });
  it("continues after the browser is closed, and blocks a second fight", async () => {
    const v = await visitor(app), b = await start(v), again = new Visitor(app);
    again.cookie = v.cookie;
    expect((await again.request("GET", "/api/battles/current")).json()).toEqual({ battle: b });
    for (const [url, body] of [["/api/battles", EASY], ["/api/battles/team", team(2)]] as const) {
      const r = await again.request("POST", url, body);
      expect([r.statusCode, r.json().error]).toEqual([409, "already_fighting"]);
    }
  });
  it("is lost by whoever gives up", async () => {
    const v = await visitor(app), b = await start(v);
    expect((await v.ok<BattleView>(`/api/battles/${b.id}/forfeit`)).result).toEqual({ winner: 1, reason: "forfeit" });
  });
  it("20 starts at the same moment open one fight", async () => {
    const v = await visitor(app);
    const codes = (await Promise.all(Array.from({ length: 20 }, () => v.request("POST", "/api/battles/team", team(5))))).map((r) => r.statusCode);
    expect(codes.filter((c) => c === 200)).toHaveLength(1);
  });
});

describe("a seat", () => {
  it("is stored with the side, one for each participant, and old fights keep theirs", async () => {
    const v = await visitor(app), old = await v.start(), row = (id: string) => db.selectFrom("battle_participants").select(["seat", "side"]).where("battle_id", "=", id).execute();
    expect(old.seat).toBe("you");
    expect(await row(old.id)).toEqual([{ seat: "you", side: 0 }]);
    await v.ok(`/api/battles/${old.id}/forfeit`);
    expect(await row((await start(v)).id)).toEqual([{ seat: "a1", side: 0 }]);
  });
  it("cannot be taken by two", async () => {
    const mine = await visitor(app), other = await visitor(app), b = await start(mine);
    const { id } = await db.selectFrom("characters").select("id").where("name", "=", (await other.me()).name).executeTakeFirstOrThrow();
    const join = (seat: string) => db.insertInto("battle_participants").values({ battle_id: b.id, character_id: id, side: 1, seat }).execute();
    await expect(join("a1")).rejects.toThrow(/duplicate/);
  });
  /** Nobody can sit on the other side before there are fights between people, so this one is moved there by hand. */
  const moved = async () => {
    const v = await visitor(app), b = await start(v, team(2));
    const swap = (o: BattleView["setup"]) => ({ ...o, fighters: o.fighters.map((f) => ({ ...f, controller: f.id === "b1" ? "player" as const : "ai" as const })) });
    await db.updateTable("battles").set({ setup: JSON.stringify(swap(b.setup)), state: JSON.stringify({ ...b.state, active: "b1" }) }).where("id", "=", b.id).execute();
    await db.updateTable("battle_participants").set({ seat: "b1", side: 1 }).where("battle_id", "=", b.id).execute();
    return { v, b: (await v.request("GET", "/api/battles/current")).json<{ battle: BattleView }>().battle };
  };
  it("decides who acts", async () => {
    const { v, b } = await moved();
    expect(b.seat).toBe("b1");
    expect((await v.turn(b, "strike", "b2")).statusCode).toBe(400);
    const after = await v.turn(b, "strike", "a1");
    expect(after.statusCode).toBe(200);
    expect(after.json<TurnResult>().events.find((e) => e.type === "action")).toMatchObject({ actor: "b1", action: "strike" });
  });
  it("decides which side gave up, and what counts as won", async () => {
    const { v, b } = await moved();
    expect((await v.ok<BattleView>(`/api/battles/${b.id}/forfeit`)).result).toEqual({ winner: 0, reason: "forfeit" });
  });
});

describe("cheating with teams", () => {
  const one = team(3), [ally, second] = [one.allies[0]!, one.allies[1]!];
  it.each<[string, unknown]>([
    ["too few allies", { ...one, allies: [ally] }],
    ["too many allies", { ...one, format: "1v1" }],
    ["six against six", { ...one, format: "6v6" }],
    ["the same ally twice", { ...one, allies: [ally, { ...second, partner: ally.partner }] }],
    ["an ally that nobody knows", { ...one, allies: [ally, { ...second, partner: "Kiln Mother" }] }],
    ["an ally with better numbers", { ...one, allies: [ally, { ...second, stats: { hp: 1e9 } }] }],
    ["an ally without a second element", { ...one, allies: [ally, { ...second, elements: ["tide", "tide"] }] }],
    ["an ally who says they are a person", { ...one, allies: [ally, { ...second, controller: "player" }] }],
    ["nobody in front", { ...one, row: "back", allies: [{ ...ally, row: "back" }, { ...second, row: "back" }] }],
    ["rivals of their own choice", { ...one, rivals: [] }],
    ["a seat of their own choice", { ...one, seat: "b1" }],
    ["nothing", undefined],
  ])("rejects %s", async (_what, body) => {
    const v = await visitor(app);
    expect((await v.request("POST", "/api/battles/team", body)).statusCode).toBe(400);
    expect((await v.request("GET", "/api/battles/current")).json()).toEqual({ battle: null });
  });
  it("nobody can hit their own side, or move for their allies", async () => {
    const v = await visitor(app), b = await start(v);
    for (const [action, target] of [["strike", "a2"], ["strike", "a1"], ["charge", "a2"], ["strike", "b9"]] as const) expect((await v.turn(b, action, target)).statusCode, `${action} ${target}`).toBe(400);
    expect((await v.request("POST", `/api/battles/${b.id}/turns`, { turn: b.turn, action: "strike", target: "b1", actor: "a2" })).statusCode).toBe(400);
  });
  it("20 copies of one move at the same moment count once", async () => {
    const v = await visitor(app), b = await start(v, team(5)), codes = (await Promise.all(Array.from({ length: 20 }, () => strike(v, b)))).map((r) => r.statusCode);
    expect([codes.filter((c) => c === 200).length, codes.filter((c) => c === 409).length]).toEqual([1, 19]);
    expect(await verifyReplay(db, b.id)).toMatchObject({ ok: true });
  });
  it("needs a session, and keeps the fight to its players", async () => {
    expect((await new Visitor(app).request("POST", "/api/battles/team", one)).statusCode).toBe(401);
    const mine = await visitor(app), other = await visitor(app), b = await start(mine);
    for (const r of [await strike(other, b), await other.request("POST", `/api/battles/${b.id}/forfeit`)]) expect(r.statusCode).toBe(404);
  });
  it("the seed never leaves the server", async () => {
    const v = await visitor(app), r = await v.request("POST", "/api/battles/team", one), { id } = r.json<TurnResult>().battle;
    const { seed } = await db.selectFrom("battles").select("seed").where("id", "=", id).executeTakeFirstOrThrow();
    expect(r.body).not.toMatch(/seed/i);
    for (const form of ["hex", "base64", "base64url"] as const) expect(r.body).not.toContain(seed.toString(form));
  });
});
