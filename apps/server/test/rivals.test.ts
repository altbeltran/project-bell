import type { FastifyInstance } from "fastify";
import { sql } from "kysely";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import type { ArenaNews, BattleView, CreateCharacter, FightNews, FindRival, TurnResult } from "@bell/contracts";
import { chooseAction, setupOf } from "@bell/engine";
import { seededRng } from "@bell/engine/testing";
import { Arena } from "../src/arena.ts";
import { MISSES, TURN_TIME, openRivalries, passTurn, verifyReplay } from "../src/battles.ts";
import type { Db } from "../src/db.ts";
import { Live } from "../src/live.ts";
import { EASY, Listener, Visitor, startApp, visitor } from "./helpers.ts";

let app: FastifyInstance, db: Db, stop: () => Promise<void>;
beforeAll(async () => { ({ app, db, stop } = await startApp()); await app.listen({ host: "127.0.0.1", port: 0 }); });
afterAll(() => stop());

/** Somebody with the game open. */
interface Player { v: Visitor; ears: Listener; name: string }
const player = async (ninja?: Partial<CreateCharacter>): Promise<Player> => { const v = await visitor(app, ninja); return { v, ears: await Listener.open(v), name: (await v.me()).name }; };
const style = (word?: string): FindRival => ({ discipline: "edge", elements: ["ember", "storm"], ...(word && { word }) });
const search = (p: Player, body: FindRival) => p.v.ok<{ fight: TurnResult | null }>("/api/arena/search", body);
/** Every test has a word of its own, so that they do not meet people of other tests. */
let words = 0;
const word = () => `wort${++words}`;

/** Two people in a fight, each with what they see. `next` is whoever has the turn. */
async function meet(a?: Player, b?: Player) {
  const one = a ?? (await player()), two = b ?? (await player()), w = word();
  expect(await search(one, style(w))).toEqual({ fight: null });
  const mine = (await search(two, { ...style(w), discipline: "warden" })).fight!, theirs = await one.ears.next("fight");
  const sees = new Map<Player, BattleView>([[one, theirs.battle], [two, mine.battle]]);
  const next = () => (sees.get(one)!.state.active === sees.get(one)!.seat ? [one, two] : [two, one]) as [Player, Player];
  return { one, two, sees, next, id: mine.battle.id, opening: [theirs, mine] as [FightNews, TurnResult] };
}
const act = (p: Player, b: BattleView, action = "charge") => p.v.turn(b, action, action === "strike" ? b.setup.fighters.find((f) => f.id !== b.seat)!.id : b.seat);
const expire = (id: string) => db.updateTable("battles").set({ turn_deadline: new Date(Date.now() - 1) }).where("id", "=", id).execute();

describe("a fight between two people", () => {
  it("begins for both at once, each on their own side and at full strength", async () => {
    const one = await player({ discipline: "veil", element: "thorn" }), { two, sees, opening } = await meet(one);
    const [a, b] = [sees.get(one)!, sees.get(two)!];
    expect(a.id).toBe(b.id);
    expect([a.seat, b.seat].sort()).toEqual(["a1", "b1"]);
    expect([setupOf(a.setup, a.seat).name, setupOf(b.setup, b.seat).name]).toEqual([one.name, two.name]);
    expect(a.setup).toEqual(b.setup);
    expect(a.state).toEqual(b.state);
    expect(opening[0].events).toEqual(opening[1].events);
    expect(a.setup).toMatchObject({ mode: "ranked", fighters: [{ controller: "player" }, { controller: "player" }] });
    expect(a.encounter).toBe("1v1");
    expect(a.rivals!.people[a.seat]).toMatchObject({ level: 1, tier: 1, appearance: { weapon: "own" } });
    expect(a.rivals!.left).toBeGreaterThan(TURN_TIME - 5000);
    expect(a.rivals!.left).toBeLessThanOrEqual(TURN_TIME);
  });
  it("is played to the end. Both see the same, and it can be replayed", async () => {
    const { one, two, sees, next, id } = await meet(), rng = seededRng(3);
    for (let n = 0; n < 400 && sees.get(one)!.status === "active"; n++) {
      const [now, other] = next(), b = sees.get(now)!, { action, target } = chooseAction(b.setup, b.state, rng), r = await now.v.turn(b, action, target);
      expect(r.statusCode).toBe(200);
      const mine = r.json<TurnResult>(), news = await other.ears.next("fight");
      expect(news.from).toBe(b.turn);
      expect(news.events).toEqual(mine.events);
      expect(news.battle.state).toEqual(mine.battle.state);
      expect(news.battle.turn).toBe(b.turn + 1);
      sees.set(now, mine.battle); sees.set(other, news.battle);
    }
    const end = sees.get(one)!, { winner } = end.result!;
    expect(end.result).toEqual({ winner: expect.toBeOneOf([0, 1, "draw"]), reason: "fought" });
    expect(sees.get(two)!.result).toEqual(end.result);
    expect(end.rivals!.left).toBeNull();
    expect(await verifyReplay(db, id)).toEqual({ ok: true, actions: end.turn });

    // It counts for both, pays nothing, and both are free again
    const won = winner === setupOf(end.setup, end.seat).side, news = [await one.v.request("GET", "/api/arena"), await two.v.request("GET", "/api/arena")].map((r) => r.json<ArenaNews>());
    if (winner !== "draw") expect(news.map((n) => n.record)).toEqual([{ won: won ? 1 : 0, lost: won ? 0 : 1, drawn: 0 }, { won: won ? 0 : 1, lost: won ? 1 : 0, drawn: 0 }]);
    expect(news[0]!.last).toMatchObject([{ rival: two.name, reason: "fought" }]);
    expect(await one.v.me()).toMatchObject({ gold: 0, record: { won: 0, lost: 0 }, character: { level: 1, xp: 0 } });
    expect((await two.v.request("GET", "/api/battles/current")).json()).toEqual({ battle: null });
    expect((await one.v.start()).status).toBe("active");
  }, 30_000);
  it("never sends the seed, and nothing about the other one that the field does not show", async () => {
    const { one, sees, id, next } = await meet(), seed = (await db.selectFrom("battles").select("seed").where("id", "=", id).executeTakeFirstOrThrow()).seed;
    await act(next()[0], sees.get(next()[0])!);
    const all = JSON.stringify([...sees.values()]) + JSON.stringify(one.ears.heard) + (await one.v.request("GET", `/api/battles/${id}`)).body;
    for (const way of ["hex", "base64", "base64url"] as const) expect(all).not.toContain(seed.toString(way));
    expect(all).not.toMatch(/"seed"|account|token|cookie|character_id/);
  });
});

describe("only whoever has the turn can act", () => {
  it("not the other one, not for the other one, not a stranger, and not twice", async () => {
    const { sees, next, id } = await meet(), [now, other] = next(), b = sees.get(now)!, theirs = sees.get(other)!;
    const early = await act(other, theirs, "strike");
    expect([early.statusCode, early.json().error]).toEqual([400, "illegal_action"]);
    const stranger = await visitor(app), asked = await Promise.all([stranger.turn(b, "charge", b.seat), stranger.request("POST", `/api/battles/${id}/forfeit`), stranger.request("GET", `/api/battles/${id}`)]);
    expect(asked.map((r) => r.statusCode)).toEqual([404, 404, 404]);
    const codes = (await Promise.all(Array.from({ length: 12 }, () => act(now, b)))).map((r) => r.statusCode).sort();
    expect(codes).toEqual([200, ...Array(11).fill(409)]);
    expect((await db.selectFrom("battle_actions").select("seq").where("battle_id", "=", id).execute())).toHaveLength(1);
  });
  it("20 fights with both pressing at the same moment: nobody waits forever, and every turn is played once", async () => {
    const fights = await Promise.all(Array.from({ length: 20 }, () => meet()));
    await Promise.all(fights.map(async ({ one, two, sees, id }) => {
      // One plays and the other one runs, in the same moment
      const [a, b] = [sees.get(one)!, sees.get(two)!], answers = await Promise.all([act(one, a), act(two, b), one.v.request("POST", `/api/battles/${id}/forfeit`), two.v.request("POST", `/api/battles/${id}/forfeit`)]);
      expect(answers.every((r) => [200, 400, 409].includes(r.statusCode))).toBe(true);
      expect(answers.slice(2).filter((r) => r.statusCode === 200)).toHaveLength(1);
      expect(await verifyReplay(db, id)).toMatchObject({ ok: true });
    }));
  }, 30_000);
  it("whoever runs loses, and the other one hears it", async () => {
    const { one, two, sees, id } = await meet(), end = await one.v.ok<BattleView>(`/api/battles/${id}/forfeit`), news = await two.ears.next("fight");
    const side = setupOf(end.setup, sees.get(two)!.seat).side;
    expect(end.result).toEqual({ winner: side, reason: "forfeit" });
    expect(news).toMatchObject({ events: [], battle: { status: "finished", result: { winner: side, reason: "forfeit" } } });
  });
  it("returning shows the same fight, and its end can still be read later", async () => {
    const { one, two, sees, next, id } = await meet(), [now] = next(), after = (await act(now, sees.get(now)!)).json<TurnResult>().battle;
    const back = (await now.v.request("GET", "/api/battles/current")).json<{ battle: BattleView }>().battle;
    expect({ ...back, rivals: null }).toEqual({ ...after, rivals: null });
    const again = await Listener.open(one.v);
    expect(again.status).toBe(200);
    await one.v.ok(`/api/battles/${id}/forfeit`);
    expect((await two.v.request("GET", `/api/battles/${id}`)).json<BattleView>().result).toMatchObject({ reason: "forfeit" });
  });
});

describe("the clock", () => {
  it("lets somebody dodge whose time is up, and counts them out after three turns in a row", async () => {
    const { one, two, sees, id } = await meet();
    /** Passes turns until this one has missed `n`, while the other one goes on playing. */
    const sleeper = one, awake = two;
    let missed = 0, b = sees.get(awake)!;
    for (let i = 0; i < 40 && b.status === "active"; i++) {
      if (b.state.active === b.seat) b = (await act(awake, b)).json<TurnResult>().battle;
      else {
        expect(await passTurn(db, id, b.turn), "too early").toBeNull();
        await expire(id);
        const turn = b.turn, before = b.state, played = (await passTurn(db, id, turn))!;
        expect(played.missed).toBe(sees.get(sleeper)!.seat);
        if (++missed < MISSES) expect(played.events[0]).toMatchObject({ type: "action", actor: played.missed, action: before.fighters.find((f) => f.id === played.missed)!.cooldowns["dodge"] ? "charge" : "dodge" });
        expect(await passTurn(db, id, turn), "only once").toBeNull();
        b = (await awake.v.request("GET", `/api/battles/${id}`)).json();
      }
    }
    expect(missed).toBe(MISSES);
    expect(b.result).toEqual({ winner: setupOf(b.setup, b.seat).side, reason: "left" });
    expect(await verifyReplay(db, id)).toMatchObject({ ok: true });
  });
  it("starts counting again once they play", async () => {
    const { sees, next, id } = await meet(), [now] = next(), b = sees.get(now)!;
    await db.updateTable("battle_participants").set({ missed: 2 }).where("battle_id", "=", id).where("seat", "=", b.seat).execute();
    expect((await act(now, b)).statusCode).toBe(200);
    expect(await db.selectFrom("battle_participants").select("missed").where("battle_id", "=", id).execute()).toEqual([{ missed: 0 }, { missed: 0 }]);
  });
  it("runs by itself, tells both, and runs again after a restart", async () => {
    const { one, two, sees, id, next } = await meet(), [late] = next(), b = sees.get(late)!;
    await expire(id);
    // Somebody else's server finds the fight, as this one would after a restart
    const live = new Live(), arena = new Arena(db, live), told: string[] = [];
    live.send = (to, event) => { told.push(`${event} ${to}`); };
    arena.seen({ ...b, rivals: { ...b.rivals!, left: 0 } });
    await expect.poll(async () => (await late.v.request("GET", `/api/battles/${id}`)).json<BattleView>().turn, { timeout: 5000 }).toBe(b.turn + 1);
    await expect.poll(() => told.length).toBe(2);
    arena.close();
    await expire(id);
    expect((await openRivalries(db)).find((f) => f.id === id)!.turn_deadline!.getTime()).toBeGreaterThan(Date.now() + TURN_TIME - 5000);
    for (const p of [one, two]) p.ears.close();
  });
});

describe("looking for a rival", () => {
  it("only meets people who are looking too, with the same word, and never oneself", async () => {
    const [a, b, c] = await Promise.all([player(), player(), player()]), w = word();
    expect((await search(a, style(w))).fight).toBeNull();
    expect((await search(a, style(w))).fight).toBeNull();
    expect((await search(b, style(word()))).fight).toBeNull();
    expect((await search(c, style(w.toUpperCase()))).fight!.battle.setup.fighters.map((f) => f.name).sort()).toEqual([a.name, c.name].sort());
    await b.v.ok("/api/arena/cancel");
  });
  it("30 people at the same moment become 15 fights, and nobody is in two", async () => {
    const all = await Promise.all(Array.from({ length: 30 }, () => player())), w = word();
    await Promise.all(all.map((p) => search(p, style(w))));
    const fights = (await Promise.all(all.map((p) => p.v.request("GET", "/api/battles/current")))).map((r) => r.json<{ battle: BattleView | null }>().battle?.id);
    expect(fights.every(Boolean)).toBe(true);
    expect(new Set(fights).size).toBe(15);
  }, 30_000);
  it("needs an open page, a finished ninja and no other fight, and ends with any of them", async () => {
    const v = await visitor(app), away = await v.request("POST", "/api/arena/search", style(word()));
    expect([away.statusCode, away.json().error]).toEqual([409, "not_allowed"]);
    const guest = new Visitor(app);
    await guest.signIn();
    expect((await Listener.open(guest)).status).toBe(204);

    const p = await player(), w = word(), b = await p.v.start();
    const busy = await p.v.request("POST", "/api/arena/search", style(w));
    expect([busy.statusCode, busy.json().error, busy.json().battle.id]).toEqual([409, "already_fighting", b.id]);
    await p.v.ok(`/api/battles/${b.id}/forfeit`);
    // Whoever begins another fight while looking is not taken out of it
    await search(p, style(w));
    await p.v.start(EASY);
    expect((await search(await player(), style(w))).fight).toBeNull();
  });
  it("refuses wishes that no screen sends", async () => {
    const p = await player();
    for (const body of [{}, { ...style(), word: "a" }, { ...style(), word: "two words" }, { ...style(), elements: ["ember", "ember"] }, { ...style(), level: 99 }]) expect((await p.v.request("POST", "/api/arena/search", body)).statusCode).toBe(400);
  });
  it("counts people who are really there", async () => {
    const p = await player(), before = (await p.v.request("GET", "/api/arena")).json<ArenaNews>(), q = await player();
    await search(q, style(word()));
    const now = (await p.v.request("GET", "/api/arena")).json<ArenaNews>();
    expect(now.online).toBeGreaterThanOrEqual(before.online + 1);
    expect(now.waiting).toBeGreaterThanOrEqual(1);
    expect((await p.ears.next("crowd")).online).toBeGreaterThan(0);
    await q.v.ok("/api/arena/cancel");
  });
});

describe("the open connection", () => {
  it("says what is going on, and is not kept or collected on the way", async () => {
    const { one, id } = await meet(), again = await Listener.open(one.v);
    expect(again.headers.get("content-type")).toBe("text/event-stream");
    expect(again.headers.get("cache-control")).toContain("no-transform");
    expect(again.headers.get("content-security-policy")).toContain("default-src 'self'");
    // `open` has already taken the greeting, so a third page shows it
    const { port } = app.server.address() as { port: number }, stop = new AbortController(), r = await fetch(`http://127.0.0.1:${port}/api/live`, { headers: { cookie: one.v.cookie }, signal: stop.signal });
    const { value } = await r.body!.getReader().read();
    expect(new TextDecoder().decode(value)).toContain(`"fight":"${id}"`);
    stop.abort();
  });
  it("is for players only, and there is a limit for each", async () => {
    expect((await new Visitor(app).request("GET", "/api/live")).statusCode).toBe(401);
    const v = await visitor(app), pages = [];
    for (let i = 0; i < 5; i++) pages.push((await Listener.open(v)).status);
    expect(pages).toEqual([200, 200, 200, 200, 204]);
  });
  it("closed rooms do not keep the database busy", async () => {
    expect((await sql<{ n: number }>`select count(*)::int as n from battles where mode = 'casual' and status = 'active' and turn_deadline is null`.execute(db)).rows[0]!.n).toBe(0);
  });
});
