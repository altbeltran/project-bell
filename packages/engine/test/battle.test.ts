import { describe, expect, it } from "vitest";
import { ELEMENTS, IllegalAction, RULES, applyAction, createBattle, legalActions, matchup, poiseDamage, resonanceOf, timeline } from "../src/index.ts";
import { autoBattle, seededRng } from "../src/testing.ts";
import { Bout, HIT, WAIT, duel, fighter, move, plain, stats } from "./helpers.ts";

describe("elements", () => {
  it("each element beats exactly one other and loses to exactly one", () => {
    for (const a of ELEMENTS) {
      const results = ELEMENTS.map((b) => matchup(a, b));
      expect(results.filter((r) => r === "strong")).toHaveLength(1);
      expect(results.filter((r) => r === "weak")).toHaveLength(1);
    }
  });
  it("follows the story: ember, thorn, stone, storm, tide, ember", () => {
    expect(matchup("ember", "thorn")).toBe("strong");
    expect(matchup("tide", "ember")).toBe("strong");
    expect(matchup("thorn", "ember")).toBe("weak");
  });
  it.each([["pve", 125, 85], ["ranked", 105, 97]] as const)("%s multipliers", (mode, strong, weak) => {
    const burn = move({ id: "fire", power: 100, element: "ember" });
    const damage = (elements: ["thorn"] | ["tide"]) => {
      const b = new Bout(duel({ actions: [burn] }, { elements }, mode));
      b.do("a", "fire");
      return 1000 - b.of("b").hp;
    };
    expect(damage(["thorn"])).toBe(strong);
    expect(damage(["tide"])).toBe(weak);
  });
  it("resonance works in either order and only between neighbours", () => {
    expect(resonanceOf("ember", "thorn")).toBe("wildfire");
    expect(resonanceOf("thorn", "ember")).toBe("wildfire");
    expect(resonanceOf("storm", "storm")).toBe("overtone");
    expect(resonanceOf("ember", "stone")).toBeNull();
    expect(resonanceOf(null, "ember")).toBeNull();
  });
});

describe("damage", () => {
  it("defence reduces damage by 100 / (100 + defence)", () => {
    const b = new Bout(duel({}, { stats: stats({ defence: 100 }) }));
    b.do("a", "hit");
    expect(b.of("b").hp).toBe(950);
  });
  it("critical hits deal 150%", () => {
    const b = new Bout(duel({ stats: stats({ crit: 100 }) }));
    expect(b.do("a", "hit")).toContainEqual(expect.objectContaining({ type: "hit", crit: true, amount: 150 }));
  });
  it("shields absorb first and never go below zero", () => {
    const ward = move({ id: "ward", target: "self", effects: [{ type: "shield", percent: 60 }] });
    const b = new Bout(duel({ actions: [ward, WAIT, HIT] }));
    b.do("a", "ward");
    expect(b.do("b", "hit")).toContainEqual(expect.objectContaining({ type: "hit", absorbed: 60, amount: 40, shield: 0, hp: 960 }));
  });
  it("damage rises from the 30th own turn, so stalling cannot last", () => {
    const tank = { stats: stats({ hp: 100_000 }) };
    const b = new Bout(duel(tank, tank));
    for (let i = 1; i < RULES.suddenDeathTurn; i++) { b.do("a", "wait"); b.do("b", "wait"); }
    expect(b.do("a", "hit")).toContainEqual(expect.objectContaining({ type: "hit", amount: 110 }));
  });
});

describe("costs", () => {
  const big = move({ id: "big", power: 100, chakra: 50, cooldown: 2 });
  it("spends chakra, regains 10 a turn, and respects cooldowns", () => {
    const b = new Bout(duel({ actions: [big, WAIT] }));
    expect(b.of("a").chakra).toBe(50);
    b.do("a", "big"); b.do("b", "wait");
    expect(b.of("a").chakra).toBe(10);
    for (let i = 0; i < 2; i++) {
      expect(() => b.do("a", "big")).toThrow(/cooldown/);
      b.do("a", "wait"); b.do("b", "wait");
    }
    expect(() => b.do("a", "big")).toThrow(/chakra/);
  });
  it("the ultimate needs a full gauge and empties it", () => {
    const toll = move({ id: "toll", kind: "ultimate", power: 230 });
    const b = new Bout(duel({ actions: [toll, WAIT] }, { stats: stats({ hp: 9999 }) }));
    expect(() => b.do("a", "toll")).toThrow(/gauge/);
    for (let i = 0; i < 7; i++) { b.do("a", "wait"); b.do("b", "wait"); }
    b.do("a", "toll");
    expect(b.of("a").gauge).toBe(0);
  });
  it("the side that acts second starts with 10 more chakra", () => {
    const { state } = createBattle(duel({}), plain);
    expect(state.fighters.map((f) => f.chakra)).toEqual([50, 50]); // 40 + 10 for the turn, 40 + 10 bonus
  });
});

describe("statuses", () => {
  const cast = (status: string, turns: number, amount: number, on: "self" | "target") =>
    move({ id: status, target: on === "self" ? "self" : "enemy", power: on === "self" ? 0 : 100, effects: [{ type: "status", status: status as never, turns, amount, on }] });

  it("guard cuts damage until the user's next turn, then ends", () => {
    const b = new Bout(duel({ actions: [cast("guard", 1, 40, "self"), WAIT] }));
    b.do("a", "guard"); b.do("b", "hit");
    expect(b.of("a").hp).toBe(940);
    expect(b.of("a").statuses).toEqual([]);
  });
  it("might raises damage for the next two turns", () => {
    const b = new Bout(duel({ actions: [cast("might", 3, 20, "self"), HIT] }));
    b.do("a", "might"); b.do("b", "wait");
    const hits = [0, 1, 2].map(() => { const e = b.do("a", "hit").find((x) => x.type === "hit")!; b.do("b", "wait"); return e.amount; });
    expect(hits).toEqual([120, 120, 100]);
  });
  it.each(["bleed", "burn"])("%s hurts at the start of each of three turns", (id) => {
    const b = new Bout(duel({ actions: [cast(id, 3, 20, "target"), WAIT] }));
    b.do("a", id);
    for (let i = 0; i < 4; i++) { b.do("b", "wait"); b.do("a", "wait"); }
    expect(b.of("b").hp).toBe(1000 - 100 - 60);
  });
  it("sunder lowers defence", () => {
    const b = new Bout(duel({ actions: [cast("sunder", 2, 50, "target"), HIT] }, { stats: stats({ defence: 100 }) }));
    b.do("a", "sunder"); b.do("b", "wait"); b.do("a", "hit");
    expect(b.of("b").hp).toBe(1000 - 50 - 66);
  });
  it("slow lengthens the wait for the next turn", () => {
    const b = new Bout(duel({ actions: [cast("slow", 2, 50, "target")] }));
    b.do("a", "slow");
    const before = b.of("b").readyAt;
    b.do("b", "wait");
    expect(b.of("b").readyAt - before).toBe(200);
  });
  it("evade and blind cause misses", () => {
    const always = { combat: (i: number) => (i < 2 ? i : 0), ai: () => 0 };
    const b = new Bout(duel({ actions: [cast("evade", 2, 30, "self"), HIT] }), always);
    b.do("a", "evade");
    expect(b.do("b", "hit")).toContainEqual({ type: "miss", source: "b", target: "a", reason: "evade" });
    const c = new Bout(duel({ actions: [cast("blind", 2, 25, "target"), HIT] }), { ...always, combat: (i: number) => (i < 2 ? i : i < 6 ? 99 : 0) });
    c.do("a", "blind");
    expect(c.do("b", "hit")).toContainEqual({ type: "miss", source: "b", target: "a", reason: "blind" });
  });
  it("riposte cuts damage and returns part of it", () => {
    const b = new Bout(duel({ actions: [cast("riposte", 1, 25, "self"), WAIT] }));
    b.do("a", "riposte"); b.do("b", "hit");
    expect([b.of("a").hp, b.of("b").hp]).toEqual([920, 980]);
  });
  it("holds at most three debuffs, dropping the one closest to ending", () => {
    const ids = ["bleed", "slow", "sunder", "blind"] as const;
    const b = new Bout(duel({ actions: [move({ id: "all", effects: ids.map((status, i) => ({ type: "status" as const, status, turns: 9 - (i === 1 ? 5 : 0), amount: 10, on: "target" as const })), power: 1 })] }));
    b.do("a", "all");
    expect(b.of("b").statuses.map((s) => s.id).sort()).toEqual(["bleed", "blind", "sunder"]);
  });
  it("a fighter can fall to damage over time, and the fight ends", () => {
    const b = new Bout(duel({ actions: [cast("bleed", 3, 60, "target")] }, { stats: stats({ hp: 150 }) }));
    expect(b.do("a", "bleed").slice(-2)).toEqual([{ type: "defeat", target: "b" }, { type: "end", winner: 0 }]);
    expect(b.state).toMatchObject({ winner: 0, active: null });
  });
});

describe("resonance", () => {
  const ring = (element: (typeof ELEMENTS)[number]) => move({ id: "ring", element, power: 100, effects: [{ type: "ring" }] });
  const pop = (element: (typeof ELEMENTS)[number]) => move({ id: "pop", element, power: 100, effects: [{ type: "detonate" }] });
  const setOff = (from: (typeof ELEMENTS)[number], into: (typeof ELEMENTS)[number], extra: string[] = []) => {
    const neutral = ELEMENTS.find((e) => matchup(into, e) === null && matchup(from, e) === null) ?? "ember";
    const setup = duel({ actions: [ring(from), pop(into)] }, { elements: [neutral] });
    const b = new Bout({ ...setup, fighters: [...setup.fighters, ...extra.map((id) => fighter({ id, side: 1, elements: [neutral], stats: stats({ speed: 1 }) }))] });
    b.do("a", "ring");
    while (b.state.active !== "a") b.do(b.state.active!, "wait");
    return { b, events: b.do("a", "pop") };
  };
  it("is used up when set off", () => {
    const { b, events } = setOff("ember", "ember");
    expect(events).toContainEqual(expect.objectContaining({ type: "resonance", resonance: "overtone" }));
    expect(b.of("b").ring).toBeNull();
  });
  it("does nothing between unrelated elements, and the ring stays", () => {
    const { b, events } = setOff("ember", "stone");
    expect(events.some((e) => e.type === "resonance")).toBe(false);
    expect(b.of("b").ring).toBe("ember");
  });
  it("wildfire burns a second enemy", () => {
    const { b } = setOff("ember", "thorn", ["c"]);
    for (const id of ["b", "c"]) expect(b.of(id).statuses).toContainEqual(expect.objectContaining({ id: "burn" }));
  });
  it("rootbreak lowers defence", () => expect(setOff("thorn", "stone").b.of("b").statuses).toContainEqual(expect.objectContaining({ id: "sunder" })));
  it("steam blinds", () => expect(setOff("tide", "ember").b.of("b").statuses).toContainEqual(expect.objectContaining({ id: "blind" })));
  it("conduction jumps to every other enemy", () => {
    const { b } = setOff("storm", "tide", ["c", "d"]);
    for (const id of ["c", "d"]) expect(b.of(id).hp).toBeLessThan(1000);
  });
  it("shatter destroys a shield", () => {
    const ward = move({ id: "ward", target: "self", effects: [{ type: "shield", percent: 900 }] });
    const b = new Bout(duel({ actions: [ring("stone"), pop("storm")] }, { elements: ["ember"], actions: [ward] }));
    b.do("a", "ring"); b.do("b", "ward");
    expect(b.do("a", "pop")).toContainEqual({ type: "shieldBreak", target: "b" });
    expect(b.of("b").hp).toBeLessThan(900);
  });
});

describe("announced attacks and bosses", () => {
  const heavy = move({ id: "heavy", kind: "heavy", power: 200, element: "ember" });
  const windup = move({ id: "windup", kind: "windup", target: "self", effects: [{ type: "announce", action: "heavy" }] });
  const boss = { elements: ["ember"] as const, stats: stats({ hp: 9000 }), actions: [HIT, windup, heavy], poise: 30, heavy: { windup: "windup", attack: "heavy", every: 2 }, boss: { heat: { step: 10, max: 5, cooledBy: "tide" as const, coolBy: 2 } } };

  it("must follow through on what it announced", () => {
    const b = new Bout(duel({}, boss));
    b.do("a", "wait"); b.do("b", "windup");
    expect(b.of("b").announced).toBe("heavy");
    b.do("a", "wait");
    expect(legalActions(b.setup, b.state).map((x) => x.action)).toEqual(["heavy"]);
    expect(() => b.do("b", "hit")).toThrow(/committed/);
  });
  it("cannot use the heavy attack without announcing it", () => {
    const b = new Bout(duel({}, boss));
    b.do("a", "wait");
    expect(() => b.do("b", "heavy")).toThrow(/unannounced/);
  });
  it("breaking poise cancels the attack and pushes its turn back", () => {
    const chime = move({ id: "chime", element: "ember", power: 10, effects: [{ type: "ring" }] });
    const pop = move({ id: "pop", element: "ember", power: 10, effects: [{ type: "detonate" }] });
    const b = new Bout(duel({ actions: [chime, pop] }, boss));
    b.do("a", "chime"); b.do("b", "windup");
    const before = b.of("b").readyAt;
    expect(b.do("a", "pop")).toContainEqual({ type: "poiseBreak", target: "b", cancelled: "heavy" });
    expect(b.of("b").announced).toBeNull();
    expect(b.of("b").readyAt - before).toBe(RULES.poise.brokenDelay);
  });
  it("heats up each turn, cools under tide, and resets when its heavy attack is guarded", () => {
    const wave = move({ id: "wave", element: "tide", power: 10 });
    const guard = move({ id: "guard", kind: "guard", target: "self", effects: [{ type: "status", status: "guard", turns: 1, amount: 40, on: "self" }] });
    const b = new Bout(duel({ actions: [WAIT, wave, guard] }, { ...boss, poise: 999 }));
    b.do("a", "wait"); b.do("b", "hit"); b.do("a", "wait");
    expect(b.of("b").heat).toBe(2);
    b.do("b", "windup");
    b.do("a", "wave");
    expect(b.of("b").heat).toBe(1); // cooled by 2, then warmed by its own new turn
    b.do("b", "heavy"); b.do("a", "wait"); b.do("b", "windup"); b.do("a", "guard");
    expect(b.do("b", "heavy")).toContainEqual({ type: "heat", target: "b", heat: 0 });
  });
  it("loses its heat as well when the heavy attack is dodged", () => {
    const dodge = move({ id: "dodge", kind: "guard", target: "self", effects: (["evade", "guard"] as const).map((status) => ({ type: "status", status, turns: 1, amount: 100, on: "self" })) });
    const b = new Bout(duel({ actions: [WAIT, dodge] }, boss));
    b.do("a", "wait"); b.do("b", "windup"); b.do("a", "dodge");
    const events = b.do("b", "heavy");
    expect(events).toContainEqual({ type: "miss", source: "b", target: "a", reason: "evade" });
    expect(events).toContainEqual({ type: "heat", target: "b", heat: 0 });
  });
});

describe("poise", () => {
  const firm = { stats: stats({ hp: 9000 }), poise: 12 };
  it("softens blows while it lasts, and lets more through when it is gone", () => {
    const b = new Bout(duel({ stats: stats({ hp: 500 }) }, firm));
    const amount = () => (b.do("a", "hit").find((e) => e.type === "hit") as { amount: number }).amount;
    expect(amount()).toBe(RULES.poise.firm);
    b.do("b", "wait");
    expect(b.of("b").poise).toBe(12 - RULES.poise.hit);
    expect(amount()).toBe(RULES.poise.firm); // This one breaks it
    // Its own next turn has just begun, which uses up one of the turns
    expect(b.of("b")).toMatchObject({ poise: 0, broken: RULES.poise.brokenTurns - 1 });
    b.do("b", "wait");
    expect(amount()).toBe(RULES.poise.broken);
  });
  it("comes back in full after a few turns of its owner", () => {
    const b = new Bout(duel({}, firm));
    b.do("a", "hit"); b.do("b", "wait"); b.do("a", "hit");
    const events = [];
    while (b.of("b").broken > 0) events.push(...b.do(b.state.active!, "wait"));
    expect(events).toContainEqual({ type: "poiseBack", target: "b", poise: 12 });
    expect(b.of("b").poise).toBe(12);
  });
  it("gives health and chakra to whoever breaks it, and never more than full health", () => {
    const b = new Bout(duel({}, firm));
    b.do("a", "hit"); b.do("b", "hit");
    const hurt = b.of("a").hp, events = b.do("a", "hit");
    expect(events).toContainEqual({ type: "recover", target: "a", amount: 80, hp: hurt + 80, chakra: expect.any(Number) as number });
    const c = new Bout(duel({}, { ...firm, poise: 6 }));
    expect(c.do("a", "hit")).toContainEqual(expect.objectContaining({ type: "recover", amount: 0, hp: 1000 }));
  });
  it("suffers more from a great blow, a strong element, a resonance and an ultimate", () => {
    const { hit: h, great, strong, resonance, ultimate } = RULES.poise;
    const loss = (def: ReturnType<typeof move>, ring: "ember" | null = null) => {
      const b = new Bout(duel({ actions: [def] }, { ...firm, poise: 500, elements: ["thorn"] }));
      Object.assign(b.of("a"), { gauge: 100 }); Object.assign(b.of("b"), { ring });
      const told = poiseDamage(b.setup, b.state, def, "b");
      b.do("a", def.id);
      expect(500 - b.of("b").poise).toBe(told);
      return told;
    };
    expect(loss(HIT)).toBe(h);
    expect(loss(move({ id: "x", power: RULES.poise.greatPower }))).toBe(h + great);
    expect(loss(move({ id: "x", power: 50, element: "ember" }))).toBe(h + strong);
    expect(loss(move({ id: "x", power: 50, element: "ember", effects: [{ type: "detonate" }] }), "ember")).toBe(h + strong + resonance);
    expect(loss(move({ id: "x", power: 200, kind: "ultimate" }))).toBe(h + great + ultimate);
  });
});

describe("the second wind", () => {
  const rally = { name: "Up again", effects: [{ type: "shield" as const, percent: 50 }] };
  it("comes once, at half health, with the whole stance and its effects", () => {
    const b = new Bout(duel({}, { poise: 100, rally, stats: stats({ hp: 200 }) }));
    expect(b.do("a", "hit").some((e) => e.type === "rally")).toBe(false);
    b.do("b", "wait");
    const events = b.do("a", "hit");
    expect(events).toContainEqual({ type: "rally", target: "b", name: "Up again", poise: 100 });
    expect(events).toContainEqual({ type: "shield", target: "b", shield: 50 });
    expect(b.of("b")).toMatchObject({ rallied: true, poise: 100, broken: 0, shield: 50 });
    b.do("b", "wait");
    expect(b.do("a", "hit").some((e) => e.type === "rally")).toBe(false);
  });
  it("does not close an opening that somebody has fought for", () => {
    const b = new Bout(duel({}, { poise: 6, rally, stats: stats({ hp: 160 }) }));
    const events = b.do("a", "hit");
    expect(events.map((e) => e.type)).toEqual(expect.arrayContaining(["poiseBreak", "rally"]));
    expect(b.of("b").poise).toBe(0);
    expect(b.of("b").broken).toBeGreaterThan(0);
  });
  it("leaves the other side a turn when it announces an attack", () => {
    const blow = move({ id: "blow", kind: "heavy", power: 200 }), slow = move({ id: "slow", power: 100, time: 300 });
    const b = new Bout(duel({ actions: [slow, WAIT] }, { actions: [HIT, blow], stats: stats({ hp: 200 }), rally: { name: "Now", effects: [{ type: "announce", action: "blow" }] } }));
    b.do("a", "slow");
    expect(b.of("b").announced).toBe("blow");
    expect(b.state.active).toBe("a");
    b.do("a", "wait");
    expect(b.state.active).toBe("b");
  });
  it("does not wake the dead", () => {
    const b = new Bout(duel({}, { rally, stats: stats({ hp: 90 }) }));
    expect(b.do("a", "hit").map((e) => e.type)).not.toContain("rally");
    expect(b.state.winner).toBe(0);
  });
});

describe("combos", () => {
  const one = move({ id: "one", power: 100 }), two = move({ id: "two", power: 100 }), three = move({ id: "three", power: 100 });
  const run = (...ids: string[]) => {
    const b = new Bout(duel({ actions: [one, two, three, WAIT], combo: true }, { stats: stats({ hp: 9000 }) }));
    return ids.map((id) => { const e = b.do("a", id), hit = e.find((x) => x.type === "hit"); b.do("b", "wait"); return [hit?.amount ?? 0, b.of("a").combo]; });
  };
  it("grow with every new attack, and stop growing at five", () => {
    expect(run("one", "two", "three", "one", "two", "three", "one")).toEqual([[100, 1], [106, 2], [112, 3], [118, 4], [124, 5], [130, 5], [130, 5]]);
  });
  it("start again when one of the last two attacks comes back", () => {
    expect(run("one", "two", "one", "three")).toEqual([[100, 1], [106, 2], [100, 1], [106, 2]]);
  });
  it("survive a turn without an attack, but not a miss", () => {
    expect(run("one", "wait", "two")).toEqual([[100, 1], [0, 1], [106, 2]]);
    const b = new Bout(duel({ actions: [one, two], combo: true }));
    b.do("a", "one"); b.do("b", "wait");
    b.of("a").statuses.push({ id: "blind", turns: 3, amount: 100 });
    expect(b.do("a", "two")).toContainEqual({ type: "combo", actor: "a", count: 0 });
  });
  it("are only for those who have trained", () => {
    const b = new Bout(duel({ actions: [one, two] }));
    b.do("a", "one"); b.do("b", "wait");
    expect(b.do("a", "two").map((e) => e.type)).not.toContain("combo");
  });
});

describe("answering a dodged attack", () => {
  const dodge = move({ id: "dodge", kind: "guard", target: "self", effects: [{ type: "status", status: "evade", turns: 1, amount: 100, on: "self" }] });
  it("hits back with half an attack, through shields first, and shakes the stance", () => {
    const b = new Bout(duel({ actions: [dodge] }, { poise: 50 }));
    b.do("a", "dodge");
    Object.assign(b.of("b"), { shield: 10 });
    const amount = Math.floor((RULES.counterPower * RULES.poise.firm) / 100);
    expect(b.do("b", "hit")).toContainEqual({ type: "counter", source: "a", target: "b", amount, hp: 1000 - amount + 10, shield: 0 });
    expect(b.of("b").poise).toBe(50 - RULES.poise.counter);
    expect(b.of("a").hp).toBe(1000);
  });
  it("can end the fight", () => {
    const b = new Bout(duel({ actions: [dodge] }, { stats: stats({ hp: 5 }) }));
    b.do("a", "dodge"); b.do("b", "hit");
    expect(b.state.winner).toBe(0);
  });
  it("does not happen when the attacker was only blind", () => {
    const b = new Bout(duel({}));
    b.of("a").statuses.push({ id: "blind", turns: 2, amount: 100 });
    expect(b.do("a", "hit").map((e) => e.type)).not.toContain("counter");
  });
});

describe("illegal actions", () => {
  it("are always rejected", () => {
    const b = new Bout(duel({}));
    expect(() => b.do("b", "hit")).toThrow(IllegalAction);
    expect(() => b.do("a", "nope")).toThrow(IllegalAction);
    expect(() => b.do("a", "hit", "a")).toThrow(IllegalAction);
    expect(() => b.do("a", "hit", "ghost")).toThrow(IllegalAction);
    expect(() => b.do("ghost", "hit")).toThrow(IllegalAction);
  });
  it("include anything after the fight has ended", () => {
    const b = new Bout(duel({}, { stats: stats({ hp: 1 }) }));
    b.do("a", "hit");
    expect(() => b.do("a", "hit")).toThrow(/over/);
  });
});

describe("determinism and purity", () => {
  const setup = duel({ stats: stats({ crit: 30 }) }, { controller: "ai" });
  it("the same seed gives the same fight, and another seed a different one", () => {
    expect(autoBattle(setup, seededRng(7))).toEqual(autoBattle(setup, seededRng(7)));
    expect(autoBattle(setup, seededRng(7))).not.toEqual(autoBattle(setup, seededRng(8)));
  });
  it("never changes the state it was given, and state survives JSON", () => {
    const { state } = createBattle(setup, plain);
    const before = structuredClone(state);
    const step = applyAction(setup, state, { actor: "a", action: "hit", target: "b" }, plain);
    expect(state).toEqual(before);
    expect(JSON.parse(JSON.stringify(step.state))).toEqual(step.state);
  });
});

describe("timeline", () => {
  it("correctly predicts who acts next after every choice, through 300 varied fights", () => {
    const quick = move({ id: "quick", power: 60, time: 55 }), slow = move({ id: "slow", power: 160, time: 170 });
    const drag = move({ id: "drag", power: 50, effects: [{ type: "delay", amount: 45 }] });
    const actions = [HIT, quick, slow, drag];
    let checked = 0;
    for (let seed = 0; seed < 300; seed++) {
      const rng = seededRng(seed);
      const s = { mode: "pve" as const, fighters: [fighter({ id: "a", side: 0, actions, stats: stats({ speed: 80 + (seed % 50) }) }), fighter({ id: "b", side: 1, actions, poise: 20 }), fighter({ id: "c", side: 1, actions, stats: stats({ speed: 123 }) })] };
      let { state } = createBattle(s, rng);
      while (state.winner === null) {
        const options = legalActions(s, state), choice = options[rng.ai(state.seq) % options.length]!;
        const predicted = timeline(s, state, 2, choice)[1]!.fighter;
        const after = applyAction(s, state, choice, rng);
        const fell = after.events.some((e) => e.type === "defeat");
        if (after.state.active && !fell) { expect(after.state.active).toBe(predicted); checked++; }
        state = after.state;
      }
    }
    expect(checked).toBeGreaterThan(3000);
  });
});
