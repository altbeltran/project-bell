import type { FastifyInstance } from "fastify";
import { sql } from "kysely";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { DEFAULT_APPEARANCE, MISSIONS, NO_POINTS, STORY, enhanceCost, gainXp, itemById, xpToNext } from "@bell/content";
import type { BattleView, Me, TurnResult } from "@bell/contracts";
import { verifyReplay } from "../src/battles.ts";
import type { Db } from "../src/db.ts";
import { NINJA, Visitor, startApp, visitor } from "./helpers.ts";

let app: FastifyInstance, db: Db, stop: () => Promise<void>;
beforeAll(async () => { ({ app, db, stop } = await startApp()); });
afterAll(() => stop());

/** Puts a character into a later part of the game, as only a test with its own database can. */
const set = async (v: Visitor, to: { level?: number; done?: readonly string[]; rested?: number }) => {
  const { name } = await v.me();
  const { id } = await db.selectFrom("characters").select("id").where("name", "=", name).executeTakeFirstOrThrow();
  if (to.level) await db.updateTable("characters").set({ level: to.level, xp: 0 }).where("id", "=", id).execute();
  if (to.rested !== undefined) await db.updateTable("characters").set({ rested: to.rested }).where("id", "=", id).execute();
  for (const mission_def of to.done ?? []) await db.insertInto("story_progress").values({ character_id: id, mission_def, completions: 1, first_clear: new Date(0), last_clear: new Date(0) }).execute();
  return id;
};
const before = (mission: string) => STORY.slice(0, STORY.findIndex((m) => m.id === mission)).map((m) => m.id);
/** Leaves every foe with one health, so that the next blow wins. */
const soften = (b: BattleView) => sql`update battles set state = jsonb_set(state, '{fighters}', (select jsonb_agg(case when f->>'id' = 'you' then f else f || '{"hp":1,"shield":0,"statuses":[]}' end) from jsonb_array_elements(state->'fighters') f)) where id = ${b.id}`.execute(db);
const codes = (rs: { statusCode: number }[]) => rs.map((r) => r.statusCode).sort();

describe("creating a ninja", () => {
  it("stores the choices, and starts with a weapon in hand", async () => {
    const v = new Visitor(app), ninja = { ...NINJA(), discipline: "veil", element: "storm", appearance: { ...DEFAULT_APPEARANCE, hair: "braid" } };
    expect((await v.signIn()).character).toBeNull();
    const me = await v.ok("/api/character", ninja);
    expect(me).toMatchObject({ name: ninja.name, gold: 0, character: { discipline: "veil", elements: ["storm"], level: 1, xp: 0, attributes: NO_POINTS, appearance: ninja.appearance } });
    expect(me.items).toEqual([{ id: me.character!.gear.weapon, def: "academy-fan", enhancement: 0 }]);
    expect(await v.signIn()).toEqual(me);
  });
  it("happens once, even when asked 10 times at once", async () => {
    const v = new Visitor(app);
    await v.signIn();
    const all = await Promise.all(Array.from({ length: 10 }, () => v.request("POST", "/api/character", NINJA())));
    expect(all.filter((r) => r.statusCode === 200)).toHaveLength(1);
    expect((await v.me()).items).toHaveLength(1);
  });
  it("refuses a name in use, whatever its capitals", async () => {
    const taken = NINJA(), v = new Visitor(app);
    await visitor(app, taken);
    await v.signIn();
    const r = await v.request("POST", "/api/character", { ...taken, name: taken.name.toUpperCase() });
    expect([r.statusCode, r.json().error]).toEqual([409, "name_taken"]);
    expect((await v.me()).character).toBeNull();
  });
  it.each([
    ["a short name", { name: "Al" }], ["a long name", { name: "A".repeat(17) }], ["markup in the name", { name: "<b>Rei</b>" }], ["spaces around the name", { name: " Rei " }],
    ["a reserved name", { name: "Unsworn-BCDFGH" }], ["an unknown hairstyle", { appearance: { ...DEFAULT_APPEARANCE, hair: "mohawk" } }],
    ["a missing choice", { appearance: { hair: "long" } }], ["a level of one's own", { level: 40 }], ["an unknown discipline", { discipline: "god" }],
  ])("refuses %s", async (_what, change) => {
    const v = new Visitor(app);
    await v.signIn();
    expect((await v.request("POST", "/api/character", { ...NINJA(), ...change })).statusCode).toBe(400);
  });
  it("comes before anything else", async () => {
    const v = new Visitor(app);
    await v.signIn();
    for (const [url, body] of [["/api/missions/accept", { mission: "first-toll" }], ["/api/missions/fight"], ["/api/character/attributes", NO_POINTS]] as const) {
      const r = await v.request("POST", url, body);
      expect([r.statusCode, r.json().error], url).toEqual([409, "not_allowed"]);
    }
  });
});

describe("looks", () => {
  const wear = (v: Visitor, change: object) => v.request("POST", "/api/character/appearance", { appearance: { ...DEFAULT_APPEARANCE, ...change } });
  const account = async (v: Visitor) => (await db.selectFrom("characters").select("account_id").where("name", "=", (await v.me()).name!).executeTakeFirstOrThrow()).account_id;

  it("can be changed later, and stay changed", async () => {
    const v = await visitor(app), before = await v.me(), r = await wear(v, { hair: "mane", hairColor: "wine", outfit: "sentinel", mask: "half-mask", weapon: "kunai" });
    expect(r.statusCode).toBe(200);
    expect((await v.me()).character!.appearance).toEqual({ ...DEFAULT_APPEARANCE, hair: "mane", hairColor: "wine", outfit: "sentinel", mask: "half-mask", weapon: "kunai" });
    // Nothing else moved
    expect(await v.me()).toEqual({ ...before, character: { ...before.character, appearance: (await v.me()).character!.appearance } });
  });
  it("never change what happens in a fight", async () => {
    const plain = await visitor(app), dressed = await visitor(app);
    expect((await wear(dressed, { weapon: "kunai", arms: "gloves", aura: "currents" })).statusCode).toBe(200);
    const of = async (v: Visitor) => { await v.ok("/api/missions/accept", { mission: "first-toll" }); const { name: _, ...you } = (await v.ok<TurnResult>("/api/missions/fight")).battle.setup.fighters.find((f) => f.id === "you")!; return you; };
    expect(await of(dressed)).toEqual(await of(plain));
  });
  it("refuses what has not been earned, on both ways in", async () => {
    const v = await visitor(app);
    for (const change of [{ outfit: "kilnfire" }, { weapon: "katana" }, { aura: "flames" }, { headwear: "straw-hat" }, { lower: "plated" }, { shoes: "iron" }]) {
      const r = await wear(v, change);
      expect([r.statusCode, r.json().error], JSON.stringify(change)).toEqual([409, "not_allowed"]);
    }
    expect((await v.me()).character!.appearance).toEqual(DEFAULT_APPEARANCE);
    const fresh = new Visitor(app);
    await fresh.signIn();
    expect((await fresh.request("POST", "/api/character", { ...NINJA(), appearance: { ...DEFAULT_APPEARANCE, outfit: "nightwatch" } })).statusCode).toBe(409);
    expect((await fresh.me()).character).toBeNull();
  });
  it("open with levels, missions and elements", async () => {
    const v = await visitor(app);
    await set(v, { level: 3 });
    expect((await wear(v, { headwear: "straw-hat", arms: "guards", aura: "currents" })).statusCode).toBe(200);
    expect((await wear(v, { headwear: "hood" })).statusCode).toBe(409);
    await set(v, { done: ["toll-thieves"] });
    expect((await wear(v, { headwear: "hood" })).statusCode).toBe(200);
  });
  it("open to the account that owns a piece, and to no other", async () => {
    const owner = await visitor(app), other = await visitor(app);
    await db.insertInto("cosmetics_owned").values({ account_id: await account(owner), cosmetic_def: "outfit.kilnfire", source: "test" }).execute();
    expect((await owner.me()).cosmetics).toEqual(["outfit.kilnfire"]);
    expect((await wear(owner, { outfit: "kilnfire" })).statusCode).toBe(200);
    expect((await other.me()).cosmetics).toEqual([]);
    expect((await wear(other, { outfit: "kilnfire" })).statusCode).toBe(409);
    // Saying so does not make it true
    expect((await other.request("POST", "/api/character/appearance", { appearance: { ...DEFAULT_APPEARANCE, outfit: "kilnfire" }, cosmetics: ["outfit.kilnfire"] })).statusCode).toBe(400);
  });
  it("refuses unknown pieces, missing places and pieces that do not go together", async () => {
    const v = await visitor(app), { hair: _, ...bald } = DEFAULT_APPEARANCE;
    expect((await wear(v, { outfit: "president" })).statusCode).toBe(400);
    expect((await wear(v, { wings: "angel" })).statusCode).toBe(400);
    expect((await v.request("POST", "/api/character/appearance", { appearance: bald })).statusCode).toBe(400);
    await set(v, { level: 5 });
    expect((await wear(v, { outfit: "sentinel", shoulders: "plates" })).statusCode).toBe(409);
    // The armour for the shins comes with the lower half of this outfit
    expect((await wear(v, { outfit: "sentinel", shoes: "boots" })).statusCode).toBe(409);
    expect((await wear(v, { outfit: "sentinel", lower: "close", shoes: "boots" })).statusCode).toBe(200);
  });
  it("of characters from before the wardrobe still load, look the same and can be changed", async () => {
    const v = await visitor(app), old = { frame: "broad", skin: "umber", face: "fierce", eyes: "jade", hair: "topknot", hairColor: "snow", outfit: "mystic", cloth: "plum", headband: "cloth", accessory: "half-mask" };
    await db.updateTable("characters").set({ appearance: JSON.stringify(old) }).where("name", "=", (await v.me()).name!).execute();
    const { appearance } = (await v.me()).character!;
    expect(appearance).toMatchObject({ frame: "broad", skin: "umber", eyeShape: "fierce", brows: "sharp", mouth: "stern", eyes: "jade", hair: "topknot", hairColor: "snow", outfit: "mystic", cloth: "plum", headwear: "cloth", mask: "half-mask", neck: "none", aura: "none", weapon: "own" });
    expect((await v.request("POST", "/api/character/appearance", { appearance: { ...appearance, neck: "scarf" } })).statusCode).toBe(200);
  });
});

describe("clothes", () => {
  it("of characters from before they came apart are the same, and can be saved again", async () => {
    const v = await visitor(app), { lower: _, lowerCloth: __, shoes: ___, ...before } = DEFAULT_APPEARANCE;
    await db.updateTable("characters").set({ appearance: JSON.stringify({ ...before, outfit: "duellist", legs: "boots" }) }).where("name", "=", (await v.me()).name!).execute();
    const { appearance } = (await v.me()).character!;
    expect(appearance).toEqual({ ...DEFAULT_APPEARANCE, outfit: "duellist", lower: "own", lowerCloth: "own", shoes: "boots", legs: "none" });
    expect((await v.request("POST", "/api/character/appearance", { appearance: { ...appearance, shoes: "clogs" } })).statusCode).toBe(200);
    // The old name of the boots is not a piece any more
    expect((await v.request("POST", "/api/character/appearance", { appearance: { ...appearance, legs: "boots" } })).statusCode).toBe(400);
  });
});

describe("the core loop", () => {
  it("create, accept, fight, win, earn, improve, unlock the next mission", async () => {
    const v = await visitor(app, { discipline: "edge", element: "ember" });
    expect((await v.request("POST", "/api/missions/accept", { mission: "ash-road" })).statusCode).toBe(409);
    expect((await v.ok("/api/missions/accept", { mission: "first-toll" })).run).toEqual({ mission: "first-toll", stage: 0 });

    const { battle } = await v.ok<TurnResult>("/api/missions/fight");
    expect(battle.encounter).toBe("first-toll/0");
    expect(battle.setup.fighters[0]!.actions.map((a) => a.id)).toEqual(["strike", "dodge", "charge", "quickdraw", "cinder-kiss"]);
    const end = await v.playOut(battle);
    expect(end.result).toEqual({ winner: 0, reason: "fought", mission: { id: "first-toll", stage: 0, done: true, reward: { xp: 100, gold: 40, rested: false, item: null, from: { level: 1, xp: 0 }, to: { level: 2, xp: 5 } } } });
    expect(await verifyReplay(db, end.id)).toEqual({ ok: true, actions: end.turn });

    const me = await v.me();
    expect(me).toMatchObject({ gold: 40, character: { level: 2, xp: 5 }, missions: { "first-toll": { times: 1, today: true } }, run: null, record: { won: 1, lost: 0 } });
    const improved = await v.ok("/api/character/attributes", { ...NO_POINTS, strength: 2, vitality: 1 });
    expect(improved.character!.attributes).toMatchObject({ strength: 2, vitality: 1 });

    await v.ok("/api/missions/accept", { mission: "ash-road" });
    const next = (await v.ok<TurnResult>("/api/missions/fight")).battle.setup.fighters[0]!;
    expect(next.stats.hp).toBeGreaterThan(battle.setup.fighters[0]!.stats.hp);
    expect(next.stats.attack).toBeGreaterThan(battle.setup.fighters[0]!.stats.attack);
    expect(next.actions.map((a) => a.id)).toContain("lacerate");
  });
  it("chapter one can be finished, giving every item once and the exact totals", { timeout: 60_000 }, async () => {
    const v = await visitor(app, { discipline: "warden", element: "tide" });
    let standing = { level: 1, xp: 0 }, gold = 0;
    for (const m of STORY) {
      await v.ok("/api/missions/accept", { mission: m.id });
      for (const [stage] of m.stages.entries()) {
        const { battle } = await v.ok<TurnResult>("/api/missions/fight");
        expect(battle.encounter).toBe(`${m.id}/${stage}`);
        await soften(battle);
        let b = battle;
        while (b.status === "active") b = (await v.turn(b, "strike", b.state.fighters.find((f) => f.id !== "you" && f.hp > 0)!.id)).json<TurnResult>().battle;
        expect(b.result, `${m.id}/${stage}`).toMatchObject({ winner: 0, mission: { id: m.id, stage, done: stage === m.stages.length - 1 } });
      }
      standing = gainXp(standing, m.xp);
      gold += m.gold;
    }
    const me = await v.me();
    expect(me.character).toMatchObject(standing);
    expect(me.gold).toBe(gold);
    expect(me.items.map((i) => i.def)).toEqual(["academy-wraps", "ash-sandals", "wardens-hood", "slag-gauntlets", "forge-wraps", "moth-lantern", "cracked-bell", "emberheart-gauntlets"]);
    expect(Object.keys(me.missions).sort()).toEqual(STORY.map((m) => m.id).sort());
  });
});

describe("missions", () => {
  it("a lost fight keeps the mission and its stage", async () => {
    const v = await visitor(app);
    await v.ok("/api/missions/accept", { mission: "first-toll" });
    const { battle } = await v.ok<TurnResult>("/api/missions/fight");
    const lost = await v.ok<BattleView>(`/api/battles/${battle.id}/forfeit`);
    expect(lost.result).toEqual({ winner: 1, reason: "forfeit", mission: { id: "first-toll", stage: 0, done: false } });
    expect(await v.me()).toMatchObject({ gold: 0, character: { level: 1, xp: 0 }, run: { mission: "first-toll", stage: 0 }, record: { won: 0, lost: 1 } });
  });
  it("one at a time, even when accepted 10 times at once", async () => {
    const v = await visitor(app);
    const all = await Promise.all(Array.from({ length: 10 }, () => v.request("POST", "/api/missions/accept", { mission: "first-toll" })));
    expect(codes(all)).toEqual([200, ...Array(9).fill(409)]);
  });
  it("10 fights started at once open one", async () => {
    const v = await visitor(app);
    await v.ok("/api/missions/accept", { mission: "first-toll" });
    expect(codes(await Promise.all(Array.from({ length: 10 }, () => v.request("POST", "/api/missions/fight"))))).toEqual([200, ...Array(9).fill(409)]);
  });
  it("can be given up between fights, but not during one", async () => {
    const v = await visitor(app);
    await v.ok("/api/missions/accept", { mission: "first-toll" });
    const { battle } = await v.ok<TurnResult>("/api/missions/fight");
    expect((await v.request("POST", "/api/missions/abandon")).json()).toMatchObject({ error: "already_fighting", battle: { id: battle.id } });
    await v.ok(`/api/battles/${battle.id}/forfeit`);
    expect((await v.ok("/api/missions/abandon")).run).toBeNull();
    expect((await v.request("POST", "/api/missions/fight")).statusCode).toBe(409);
  });
  it("practice never counts towards a mission", async () => {
    const v = await visitor(app);
    await v.ok("/api/missions/accept", { mission: "first-toll" });
    await v.playOut(await v.start());
    expect(await v.me()).toMatchObject({ gold: 0, run: { mission: "first-toll", stage: 0 } });
  });
  it("daily missions open once a day", async () => {
    const v = await visitor(app), id = await set(v, { level: 5, done: ["first-toll", "ash-road"] });
    await v.mission("night-watch");
    expect((await v.request("POST", "/api/missions/accept", { mission: "night-watch" })).json().message).toMatch(/tomorrow/);
    await sql`update story_progress set last_clear = now() - interval '1 day' where character_id = ${id} and mission_def = 'night-watch'`.execute(db);
    expect((await v.ok("/api/missions/accept", { mission: "night-watch" })).run).toEqual({ mission: "night-watch", stage: 0 });
  });
  it("side missions pay double while rested, and the first story reward never does", async () => {
    const v = await visitor(app);
    await set(v, { rested: 1 });
    expect((await v.mission("first-toll")).result!.mission!.reward).toMatchObject({ xp: 100, rested: false });
    expect((await v.mission("form-practice")).result!.mission!.reward).toMatchObject({ xp: 90, gold: 30, rested: true });
    expect((await v.me()).rested).toBe(0);
    expect((await v.mission("form-practice")).result!.mission!.reward).toMatchObject({ xp: 45, gold: 15, rested: false });
    // Repeating a story mission pays half, and never gives its item again
    expect((await v.mission("first-toll")).result!.mission!.reward).toMatchObject({ xp: 50, gold: 20, item: null });
  });
  it("rest is saved up for three days and no more", async () => {
    const v = await visitor(app), id = await set(v, { rested: 2 });
    for (const [days, left] of [[1, 8], [2, 14], [3, 18], [400, 18]] as const) {
      await sql`update characters set rested_on = (now() at time zone 'utc')::date - ${days}::int where id = ${id}`.execute(db);
      expect((await v.me()).rested, `${days} days`).toBe(left);
    }
  });
  it("a story item is given once, however often the mission is repeated", async () => {
    const v = await visitor(app);
    await v.mission("first-toll");
    expect((await v.mission("ash-road")).result!.mission!.reward!.item).toBe("ash-sandals");
    expect((await v.mission("ash-road")).result!.mission!.reward!.item).toBeNull();
    expect((await v.me()).items.filter((i) => i.def === "ash-sandals")).toHaveLength(1);
  });
  it("only open ones can be accepted", async () => {
    const v = await visitor(app);
    for (const m of MISSIONS.filter((x) => x.needs)) expect((await v.request("POST", "/api/missions/accept", { mission: m.id })).statusCode, m.id).toBe(409);
    expect((await v.request("POST", "/api/missions/accept", { mission: "free-gold" })).statusCode).toBe(404);
    expect((await v.request("POST", "/api/missions/accept", { mission: "first-toll", stage: 5 })).statusCode).toBe(400);
  });
});

describe("growing stronger", () => {
  it("points can be spent, moved and taken back, but never exceed what was earned", async () => {
    const v = await visitor(app);
    await set(v, { level: 3 });
    await v.ok("/api/character/attributes", { ...NO_POINTS, strength: 6 });
    expect((await v.ok("/api/character/attributes", { ...NO_POINTS, precision: 6 })).character!.attributes).toEqual({ ...NO_POINTS, precision: 6 });
    expect((await v.request("POST", "/api/character/attributes", { ...NO_POINTS, strength: 7 })).statusCode).toBe(409);
    for (const bad of [{ ...NO_POINTS, strength: -6, vitality: 6 }, { ...NO_POINTS, strength: 1.5 }, { ...NO_POINTS, strength: 31 }, { strength: 1 }, { ...NO_POINTS, luck: 1 }]) {
      expect((await v.request("POST", "/api/character/attributes", bad)).statusCode, JSON.stringify(bad)).toBe(400);
    }
    expect((await v.me()).character!.attributes.precision).toBe(6);
  });
  it("a second element opens at level 5, once", async () => {
    const v = await visitor(app, { element: "ember" });
    const ask = (element: string) => v.request("POST", "/api/character/element", { element });
    expect((await ask("tide")).statusCode).toBe(409);
    await set(v, { level: 5 });
    expect((await ask("ember")).statusCode).toBe(409);
    expect((await ask("tide")).json<Me>().character!.elements).toEqual(["ember", "tide"]);
    expect((await ask("storm")).statusCode).toBe(409);
  });
  it("gear counts only when it is one's own, in its place, and fits the discipline", async () => {
    const v = await visitor(app, { discipline: "edge" }), other = await visitor(app, { discipline: "edge" }), id = await set(v, { level: 3 });
    const add = async (def: string) => (await db.insertInto("items").values({ character_id: id, item_def: def, origin_key: `test:${id}:${def}` }).returning("id").executeTakeFirstOrThrow()).id;
    const [sandals, fan] = [await add("ash-sandals"), await add("smoke-fan")];
    const wear = (who: Visitor, slot: string, item: string | null) => who.request("POST", "/api/character/gear", { slot, item });
    expect((await wear(v, "feet", sandals)).json<Me>().character!.gear.feet).toBe(sandals);
    expect((await wear(v, "head", sandals)).statusCode).toBe(409);
    expect((await wear(v, "weapon", fan)).statusCode).toBe(409);
    expect((await wear(other, "feet", sandals)).statusCode).toBe(404);
    expect((await wear(v, "feet", null)).json<Me>().character!.gear).not.toHaveProperty("feet");
    expect((await wear(v, "weapon", null)).statusCode).toBe(200);
  });
  it("strengthening costs exactly its price, and 10 copies of one request buy one step", async () => {
    const v = await visitor(app), id = await set(v, { rested: 0 }), item = (await v.me()).items[0]!, price = enhanceCost(itemById(item.def)!, 0);
    const ask = (to: number, who = v) => who.request("POST", `/api/items/${item.id}/enhance`, { to });
    expect((await ask(1)).json().error).toBe("not_enough_gold");
    await v.mission("first-toll");
    await v.mission("form-practice");
    await v.mission("form-practice");
    const { gold } = await v.me();
    expect(gold).toBe(70);
    expect(codes(await Promise.all(Array.from({ length: 10 }, () => ask(1))))).toEqual([200, ...Array(9).fill(409)]);
    expect(await v.me()).toMatchObject({ gold: gold - price, items: [{ enhancement: 1 }] });
    expect((await ask(3)).statusCode).toBe(409);
    expect((await ask(2)).json().error).toBe("not_enough_gold");
    expect((await ask(1, await visitor(app))).statusCode).toBe(404);
    await db.updateTable("items").set({ enhancement: 10 }).where("character_id", "=", id).execute();
    expect((await ask(10)).statusCode).toBe(409);
  });
  it("what is worn and spent decides the fight, not what the browser says", async () => {
    const v = await visitor(app, { discipline: "edge" });
    expect((await v.request("POST", "/api/missions/accept", { mission: "first-toll", stats: { attack: 1e6 } })).statusCode).toBe(400);
    await v.ok("/api/missions/accept", { mission: "first-toll" });
    const { battle } = await v.ok<TurnResult>("/api/missions/fight", { stats: { attack: 1e6 } });
    expect(battle.setup.fighters[0]!.stats).toEqual({ hp: 908, attack: 116, defence: 113, speed: 104, crit: 18 });
  });
  it("reaches the last level and stops there", async () => {
    const v = await visitor(app), id = await set(v, { level: 39, done: before("ash-road") });
    await db.updateTable("characters").set({ xp: xpToNext(39) - 1 }).where("id", "=", id).execute();
    await v.mission("ash-road");
    expect((await v.me()).character).toMatchObject({ level: 40, xp: 0 });
  });
});
