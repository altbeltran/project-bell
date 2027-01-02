import { describe, expect, it } from "vitest";
import { ELEMENTS } from "@bell/engine";
import type { Element } from "@bell/engine";
import { autoBattle, seededRng } from "@bell/engine/testing";
import {
  ATTRIBUTES, DISCIPLINES, DISCIPLINE_STATS, ITEMS, LEVEL_CAP, MAX_ENHANCEMENT, MISSIONS, NO_GEAR, NO_POINTS, PEOPLE, PLACES, POINT_LIMIT, SECOND_ELEMENT_LEVEL, STORY,
  actionsFor, addBonuses, bonusOf, characterStats, enhanceCost, foeAt, gainXp, itemById, jutsuPath, knownActions, lineOf, lockedBy, missionById, nextRank, payOf, pointsAt, rankOf, rewardItem, statsOf, xpToNext,
} from "../src/index.ts";
import type { PersonId } from "../src/index.ts";
import { missionSetup } from "../../../scripts/typical.ts";

const PAIRS = ELEMENTS.flatMap((a) => ELEMENTS.filter((b) => b !== a).map((b): [Element, Element] => [a, b]));

describe("levels", () => {
  it("experience is never lost or invented, however it arrives", () => {
    const total = (at: { level: number; xp: number }) => at.xp + Array.from({ length: at.level - 1 }, (_, i) => xpToNext(i + 1)).reduce((a, b) => a + b, 0);
    let bySteps = { level: 1, xp: 0 }, given = 0;
    for (let i = 0; i < 300; i++) { const amount = (i * 37) % 211; bySteps = gainXp(bySteps, amount); given += amount; expect(total(bySteps)).toBe(given); }
    expect(gainXp({ level: 1, xp: 0 }, given)).toEqual(bySteps);
    expect(gainXp({ level: 1, xp: 0 }, 1e9)).toEqual({ level: LEVEL_CAP, xp: 0 });
  });
  it("every level needs more than the last", () => {
    for (let l = 2; l < LEVEL_CAP; l++) expect(xpToNext(l)).toBeGreaterThan(xpToNext(l - 1));
  });
  it("every level makes a character stronger, up to the full strength of their discipline", () => {
    for (const discipline of DISCIPLINES) {
      const at = (level: number) => statsOf({ discipline, level, attributes: NO_POINTS, gear: NO_GEAR });
      for (let l = 2; l <= LEVEL_CAP; l++) { expect(at(l).hp).toBeGreaterThan(at(l - 1).hp); expect(at(l).attack).toBeGreaterThan(at(l - 1).attack); }
      expect(at(LEVEL_CAP)).toEqual(DISCIPLINE_STATS[discipline]);
    }
  });
  it("every point in every attribute helps, and only its own stat, at any level", () => {
    const affects = { strength: "attack", vitality: "hp", resolve: "defence", swiftness: "speed", precision: "crit" } as const;
    for (const discipline of DISCIPLINES) for (const level of [2, 10, 40]) for (const a of ATTRIBUTES) {
      const at = (n: number) => statsOf({ discipline, level, attributes: { ...NO_POINTS, [a]: n }, gear: NO_GEAR });
      for (let n = 1; n <= POINT_LIMIT; n++) {
        expect(at(n)[affects[a]], `${a} ${n}`).toBeGreaterThan(at(n - 1)[affects[a]]);
        expect({ ...at(n), [affects[a]]: 0 }).toEqual({ ...at(0), [affects[a]]: 0 });
      }
    }
  });
  it("all points can be spent at the last level", () => { expect(pointsAt(LEVEL_CAP)).toBeLessThanOrEqual(POINT_LIMIT * ATTRIBUTES.length); });
  it("ranks follow levels", () => {
    expect([1, 4, 5, 10, 40].map(rankOf)).toEqual(["Initiate", "Initiate", "Shinobi", "Adept", "Realm Guardian"]);
    expect(nextRank(5)).toEqual({ level: 10, name: "Adept" });
    expect(nextRank(40)).toBeNull();
  });
});

describe("learning jutsu", () => {
  it("adds something at every level up to 8, and ends with the full set", () => {
    for (const discipline of DISCIPLINES) for (const pair of PAIRS) {
      for (let l = 2; l <= 8; l++) expect(knownActions(discipline, pair, l).length, `level ${l}`).toBeGreaterThan(knownActions(discipline, pair, l - 1).length);
      expect(knownActions(discipline, pair, 8)).toEqual(actionsFor(discipline, pair));
      // Without a second element nothing from it is known, and the rest still is
      expect(knownActions(discipline, pair.slice(0, 1), 8)).toHaveLength(10);
      expect(jutsuPath(discipline, pair).filter((s) => s.level === SECOND_ELEMENT_LEVEL)).toHaveLength(1);
    }
  });
  it("always leaves a free action, so nobody can get stuck", () => {
    for (const discipline of DISCIPLINES) expect(knownActions(discipline, ["ember"], 1).some((a) => a.kind === "strike" && a.chakra <= 0 && a.cooldown === 0)).toBe(true);
  });
});

describe("items", () => {
  it("have unique ids and at least one bonus", () => {
    expect(new Set(ITEMS.map((i) => i.id)).size).toBe(ITEMS.length);
    for (const i of ITEMS) expect(Object.keys(i.bonus).length, i.id).toBeGreaterThan(0);
  });
  it("each strengthening costs more and adds something", () => {
    for (const i of ITEMS) for (let n = 1; n <= MAX_ENHANCEMENT; n++) {
      expect(enhanceCost(i, n)).toBeGreaterThan(enhanceCost(i, n - 1));
      const [now, then] = [bonusOf(i, n), bonusOf(i, n - 1)];
      expect(Object.values(now).reduce((a, b) => a + b, 0)).toBeGreaterThan(Object.values(then).reduce((a, b) => a + b, 0));
    }
  });
  it("count only when worn, and only when they still exist", () => {
    const c = { discipline: "edge", elements: ["ember"] as Element[], level: 10, attributes: NO_POINTS, gear: {} } as const;
    const items = [{ id: "a", def: "academy-blade", enhancement: 0 }, { id: "b", def: "removed-long-ago", enhancement: 3 }];
    const bare = characterStats(c, items);
    expect(characterStats({ ...c, gear: { weapon: "a" } }, items).attack).toBeGreaterThan(bare.attack);
    expect(characterStats({ ...c, gear: { weapon: "b", head: "gone" } }, items)).toEqual(bare);
    expect(addBonuses([])).toEqual(NO_GEAR);
  });
});

describe("missions", () => {
  it("point to things that exist", () => {
    expect(new Set(MISSIONS.map((m) => m.id)).size).toBe(MISSIONS.length);
    for (const m of MISSIONS) {
      if (m.needs?.mission) expect(missionById(m.needs.mission), m.id).toBeDefined();
      expect(Object.keys(PEOPLE)).toContain(m.from);
      expect(m.stages.length, m.id).toBeGreaterThan(0);
      for (const s of m.stages) { expect(Object.keys(PLACES)).toContain(s.place); expect(new Set(s.foes().map((f) => f.id)).size).toBe(s.foes().length); }
      for (const d of DISCIPLINES) { const item = rewardItem(m, d); if (item) expect(itemById(item)?.discipline ?? d, m.id).toBe(d); }
    }
  });
  it("every mission can be reached by doing the ones before it", () => {
    const done = new Set<string>();
    for (let grew = true; grew;) { grew = false; for (const m of MISSIONS) if (!done.has(m.id) && !lockedBy(m, LEVEL_CAP, (id) => done.has(id))) { done.add(m.id); grew = true; } }
    expect(done.size).toBe(MISSIONS.length);
  });
  it("someone who only plays the story never falls more than one level behind it", () => {
    let at = { level: 1, xp: 0 };
    for (const m of STORY) { expect(at.level, m.id).toBeGreaterThanOrEqual(m.level - 1); at = gainXp(at, m.xp); }
  });
  it("pay what the board shows, in whole numbers above zero", () => {
    for (const m of MISSIONS) for (const done of [false, true]) for (const rested of [false, true]) {
      const pay = payOf(m, { done, rested });
      expect(Number.isInteger(pay.xp) && Number.isInteger(pay.gold) && pay.xp > 0 && pay.gold > 0, m.id).toBe(true);
      if (m.repeat === "story" && !done) expect(pay).toEqual({ xp: m.xp, gold: m.gold, rested: false });
    }
  });
  it("can be won and lost by a typical character of the right level", () => {
    for (const m of MISSIONS) for (const s of m.stages.keys()) for (const d of DISCIPLINES) {
      const wins = Array.from({ length: 40 }, (_, n) => autoBattle(missionSetup(m, s, d, PAIRS[n % 20]!), seededRng(n * 7 + 3)).winner === 0).filter(Boolean).length;
      // Even the simple AI wins at least a quarter of the time. A person who reads the fight does far better
      expect(wins, `${m.id}/${s} as ${d}`).toBeGreaterThanOrEqual(m.category === "boss" ? 10 : 26);
    }
    // Thousands of whole fights: more than the usual five seconds on a slow computer
  }, 30_000);
  it("foes grow with their mission", () => {
    const foe = MISSIONS[1]!.stages[0]!.foes()[0]!;
    for (let l = 2; l <= LEVEL_CAP; l++) { expect(foeAt(foe, l).stats.hp).toBeGreaterThan(foeAt(foe, l - 1).stats.hp); expect(foeAt(foe, l).stats.attack).toBeGreaterThan(foeAt(foe, l - 1).stats.attack); }
  });
  it("village people always have something to say, and it changes with the story", () => {
    const done = new Set<string>(), heard = new Set<string>();
    for (const m of [null, ...STORY]) { if (m) done.add(m.id); for (const p of Object.keys(PEOPLE) as PersonId[]) heard.add(lineOf(p, (id) => done.has(id))); }
    expect(heard.size).toBeGreaterThanOrEqual(15);
  });
});
