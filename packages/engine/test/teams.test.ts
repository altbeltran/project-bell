import { describe, expect, it } from "vitest";
import { RULES, applyAction, blow, chooseAction, coverOf, createBattle, isTeamFight } from "../src/index.ts";
import type { BattleSetup, FighterSetup, Rng, Row } from "../src/index.ts";
import { autoBattle, seededRng } from "../src/testing.ts";
import { Bout, HIT, WAIT, fighter, move, plain, stats } from "./helpers.ts";

/** Teams as strings: "fbb" is one in front and two behind. Ids are a1, a2 … and b1, b2 … */
const side = (rows: string, at: 0 | 1, more: Partial<FighterSetup> = {}) =>
  [...rows].map((r, i) => fighter({ ...more, id: `${"ab"[at]}${i + 1}`, side: at, ...(r !== "-" && { row: (r === "f" ? "front" : "back") as Row }) }));
const teams = (a: string, b: string, mode: BattleSetup["mode"] = "ranked", more: Partial<FighterSetup> = {}): BattleSetup => ({ mode, fighters: [...side(a, 0, more), ...side(b, 1, more)] });
const begin = (setup: BattleSetup, seed = 1) => createBattle(setup, seededRng(seed)).state;
const { percent, each } = RULES.cover;
/** Like `plain`, for more than two fighters: nobody misses, no critical hits, exactly 100% damage. They act in the order they are listed. */
const even = (setup: BattleSetup): Rng => { const n = setup.fighters.length; return { combat: (i) => (i < n ? i : (i - n) % 4 === 3 ? 4 : 99), ai: () => 0 }; };

describe("rows", () => {
  it("need a place for everybody on a side, and somebody in front", () => {
    expect(() => begin(teams("fb", "bb"))).toThrow(/in front/);
    expect(() => begin(teams("f-", "fb"))).toThrow(/everybody/);
    expect(() => begin(teams("fb", "fb"))).not.toThrow();
    expect(() => begin(teams("--", "fb"))).not.toThrow();
  });
  it("cover the back, and only the back", () => {
    const setup = teams("f", "fbb"), state = begin(setup);
    expect(["a1", "b1", "b2", "b3"].map((id) => coverOf(setup, state, id))).toEqual([0, 0, percent, percent]);
  });
  it("cover so many behind in full, and share what there is among more", () => {
    const cover = (rows: string) => { const setup = teams("f", rows); return coverOf(setup, begin(setup), `b${rows.length}`); };
    expect(["fb", "fbb", "ffbbb"].map(cover)).toEqual([percent, percent, percent]);
    expect(cover("fbbb")).toBe(Math.floor((percent * each) / 3));
    expect(cover("fbbbb")).toBe(Math.floor((percent * each) / 4));
  });
  it("change as people fall", () => {
    const setup = teams("f", "ffbbb"), state = begin(setup), fall = (id: string) => { state.fighters.find((f) => f.id === id)!.hp = 0; };
    const now = () => coverOf(setup, state, "b5");
    fall("b1"); expect(now()).toBe(Math.floor((percent * each) / 3));
    fall("b3"); expect(now()).toBe(percent);
    fall("b2"); expect(now()).toBe(0);
  });
  it("take their share from the blow that lands, which is the one shown before", () => {
    const setup = teams("fb", "fb"), b = new Bout(setup, even(setup));
    const shown = (id: string) => blow(setup, b.state, "a1", HIT, id).damage;
    expect([shown("b1"), shown("b2")]).toEqual([100, 100 - percent]);
    b.do("a1", "hit", "b2");
    expect(b.of("b2").hp).toBe(1000 - (100 - percent));
  });
  it("also soften Conduction's spark for those behind", () => {
    const spark = move({ id: "spark", power: 100, element: "storm", effects: [{ type: "detonate" }] });
    const setup = teams("fb", "fbb", "pve", { actions: [spark, WAIT], elements: ["ember"] }), b = new Bout(setup, even(setup));
    b.of("b1").ring = "tide";
    const arcs = b.do("a1", "spark", "b1").filter((e) => e.type === "arc");
    const spread = Math.floor((110 * RULES.resonance.conductionArc) / 100);
    expect(arcs.map((e) => [e.target, e.amount])).toEqual([["b2", Math.floor((spread * (100 - percent)) / 100)], ["b3", Math.floor((spread * (100 - percent)) / 100)]]);
  });
});

describe("a fair start", () => {
  const extra = (setup: BattleSetup, seed: number) => {
    const { state } = createBattle(setup, seededRng(seed)), first = setup.fighters.find((f) => f.id === state.active)!.side;
    // The one who acts first has already drawn chakra for the turn
    return { first, state, gifted: state.fighters.filter((f) => f.id !== state.active && f.chakra > RULES.chakraStart).map((f) => f.id) };
  };
  it("gives everybody on the other side something where one stands against many", () => {
    for (let seed = 0; seed < 20; seed++) {
      const setup = teams("-", "---", "pve"), { first, gifted } = extra(setup, seed);
      expect(isTeamFight(setup)).toBe(false);
      expect(gifted).toEqual(first === 0 ? ["b1", "b2", "b3"] : ["a1"]);
    }
  });
  it("gives it to one person between teams: whoever on the other side waits longest", () => {
    for (let seed = 0; seed < 40; seed++) {
      const setup = teams("fbb", "fbb"), { first, state, gifted } = extra(setup, seed);
      const waiting = state.fighters.filter((f) => setup.fighters.find((x) => x.id === f.id)!.side !== first);
      expect(isTeamFight(setup)).toBe(true);
      expect(gifted).toHaveLength(1);
      expect(state.fighters.find((f) => f.id === gifted[0])!.readyAt).toBe(Math.max(...waiting.map((f) => f.readyAt)));
    }
  });
});

describe("a fight that lasts too long", () => {
  const last = (mode: BattleSetup["mode"], hp: [number, number]) => {
    const b = new Bout({ mode, fighters: [fighter({ id: "a", side: 0 }), fighter({ id: "b", side: 1, stats: stats({ hp: 500 }) })] });
    b.state.seq = RULES.actionLimit - 1;
    b.of("a").hp = hp[0]; b.of("b").hp = hp[1];
    const events = b.do("a", "wait");
    expect(b.state.active).toBeNull();
    expect(events.at(-1)).toEqual({ type: "end", winner: b.state.winner });
    return b.state.winner;
  };
  it("is won by the side with more health left, by percentage", () => {
    expect(last("ranked", [500, 300])).toBe(1);
    expect(last("ranked", [700, 300])).toBe(0);
  });
  it("is a draw by ranked rules if both have the same", () => expect(last("ranked", [500, 250])).toBe("draw"));
  it("is not won in a mission if both have the same", () => expect(last("pve", [500, 250])).toBe(1));
});

describe("the AI in a team", () => {
  /** Where each member of side a would strike, were it their turn. */
  const targets = (setup: BattleSetup, seed: number, hurt: Record<string, number> = {}) => {
    const { state } = createBattle(setup, seededRng(seed));
    for (const [id, hp] of Object.entries(hurt)) state.fighters.find((f) => f.id === id)!.hp = hp;
    return setup.fighters.filter((f) => f.side === 0).map((f) => chooseAction(setup, { ...state, active: f.id, seq: seed }, seededRng(seed)).target);
  };
  const strong = move({ id: "strong", power: 150 }), setup = teams("fbb", "fbb", "ranked", { actions: [HIT, strong] });
  it("strikes the same foe together, whoever that is", () => {
    for (let seed = 0; seed < 50; seed++) expect(new Set(targets(setup, seed, { b3: 500, b1: 900 }))).toEqual(new Set(["b3"]));
  });
  it("counts the cover in: a foe behind has to be clearly weaker than the one in front", () => {
    for (let seed = 0; seed < 50; seed++) {
      expect(new Set(targets(setup, seed))).toEqual(new Set(["b1"]));
      expect(new Set(targets(setup, seed, { b2: 1000 - percent * 10 + 50 }))).toEqual(new Set(["b1"]));
      expect(new Set(targets(setup, seed, { b2: 1000 - percent * 10 - 150 }))).toEqual(new Set(["b2"]));
    }
  });
  it("beats a team in which everybody strikes whoever comes to mind", () => {
    const wins = Array.from({ length: 200 }, (_, seed) => {
      const rng = seededRng(seed), mine = (seed % 2) as 0 | 1;
      let { state } = createBattle(setup, rng);
      while (state.winner === null) {
        const act = chooseAction(setup, state, rng), by = setup.fighters.find((f) => f.id === act.actor)!, foes = setup.fighters.filter((f) => f.side !== by.side && state.fighters.find((x) => x.id === f.id)!.hp > 0);
        ({ state } = applyAction(setup, state, by.side === mine ? act : { ...act, target: foes[rng.ai(1e6 + state.seq) % foes.length]!.id }, rng));
      }
      return state.winner === mine;
    }).filter(Boolean).length;
    expect(wins).toBeGreaterThan(150);
  });
  it("is repeatable", () => expect(autoBattle(setup, seededRng(3))).toEqual(autoBattle(setup, seededRng(3))));
});

it("without rows, a team fight has no cover anywhere", () => {
  const setup = teams("--", "--"), { state } = createBattle(setup, plain);
  expect(setup.fighters.map((f) => coverOf(setup, state, f.id))).toEqual([0, 0, 0, 0]);
});
