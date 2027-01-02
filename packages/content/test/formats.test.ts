import { createHash } from "node:crypto";
import { describe, expect, it } from "vitest";
import { DISCIPLINES, FORMATS, MISSIONS, PARTNERS, formatById, placeOf, playerFighter, sparringTeam, suggestRows, teamFight } from "../src/index.ts";
import type { Discipline, Member } from "../src/index.ts";
import { ELEMENTS, RULES, createBattle, legalActions } from "@bell/engine";
import type { Element } from "@bell/engine";
import { autoBattle, seededRng } from "@bell/engine/testing";
import { missionSetup } from "../../../scripts/typical.ts";

const PAIRS = ELEMENTS.flatMap((a) => ELEMENTS.filter((b) => b !== a).map((b): [Element, Element] => [a, b]));
const member = (discipline: Discipline, n = 0, more: Partial<Member> = {}): Member => ({ name: `${discipline} ${n}`, controller: "ai", discipline, elements: PAIRS[n % PAIRS.length]!, ...more });
const team = (size: number, n: number) => Array.from({ length: size }, (_, i) => member(DISCIPLINES[(n + i * (1 + (n % 3))) % 4]!, n * 7 + i));

describe("formats", () => {
  it("are the five sizes, each with a name of its own", () => {
    expect(FORMATS.map((f) => f.size)).toEqual([1, 2, 3, 4, 5]);
    for (const f of FORMATS) expect([f.id, formatById(f.id)]).toEqual([`${f.size}v${f.size}`, f]);
    expect(new Set(FORMATS.map((f) => f.name)).size).toBe(5);
    expect(formatById("6v6")).toBeUndefined();
  });
  it("put everybody in a seat, at full strength, by ranked rules", () => {
    const setup = teamFight([team(3, 1), team(3, 2)]);
    expect(setup.mode).toBe("ranked");
    expect(setup.fighters.map((f) => f.id)).toEqual(["a1", "a2", "a3", "b1", "b2", "b3"]);
    expect(setup.fighters.map((f) => f.side)).toEqual([0, 0, 0, 1, 1, 1]);
    for (const f of setup.fighters) expect([f.poise, f.rally, f.heavy, f.boss, f.combo]).toEqual([undefined, undefined, undefined, undefined, true]);
  });
  it("need the same number on both sides, and no more than five", () => {
    expect(() => teamFight([team(2, 1), team(3, 1)])).toThrow(/No format/);
    expect(() => teamFight([team(6, 1), team(6, 1)])).toThrow(/No format/);
    expect(() => teamFight([[], []])).toThrow(/No format/);
  });
  it("leave a duel as it was: no rows, and the same fighters as always", () => {
    const one = member("edge", 3), setup = teamFight([[one], [member("veil", 5)]]);
    expect(setup.fighters[0]).toEqual({ ...playerFighter(one, one.name), id: "a1", controller: "ai" });
  });
  it("respect a chosen formation, and refuse one without anybody in front", () => {
    const at = (...rows: ("front" | "back")[]) => teamFight([rows.map((row, i) => member("warden", i, { row })), team(rows.length, 1)]);
    expect(at("back", "front").fighters.slice(0, 2).map((f) => f.row)).toEqual(["back", "front"]);
    expect(() => createBattle(at("back", "back"), seededRng(1))).toThrow(/in front/);
  });
  it("always finish well before the limit, whoever takes part", () => {
    for (const { size } of FORMATS) for (let n = 0; n < 60; n++) {
      const end = autoBattle(teamFight([team(size, n), team(size, n + 2)]), seededRng(n));
      expect([0, 1]).toContain(end.winner);
      expect(end.seq).toBeLessThan(RULES.actionLimit);
    }
  });
  it("never offer the AI more choices than it has luck for", () => {
    const setup = teamFight([team(5, 0), team(5, 1)]), { state } = createBattle(setup, seededRng(1));
    for (const f of state.fighters) Object.assign(f, { chakra: 100, gauge: 100 });
    for (const f of setup.fighters) expect(legalActions(setup, { ...state, active: f.id }).length).toBeLessThan(128);
  });
});

describe("the suggested formation", () => {
  const rows = (...d: Discipline[]) => suggestRows(d).map((r) => r[0]).join("");
  it("sends whoever can take a beating to the front", () => {
    expect(rows("veil", "warden", "edge")).toBe("bfb");
    expect(rows("warden", "veil", "warden", "edge", "weaver")).toBe("fbfbb");
  });
  it("never sends more than half of a team", () => {
    expect(rows("warden", "warden")).toBe("fb");
    expect(rows("warden", "warden", "warden", "warden", "warden")).toBe("fffbb");
  });
  it("finds somebody in a team without such a fighter: one, or two in a big team", () => {
    expect(rows("veil", "edge", "weaver")).toBe("bfb");
    expect(rows("veil", "edge", "weaver", "veil", "veil")).toBe("bffbb");
  });
});

describe("rivals for practice", () => {
  const dice = (seed: number) => { const rng = seededRng(seed); let i = 0; return (n: number) => rng.combat(i++) % n; };
  it("are as many, with as many Taijutsu fighters, and nobody is there twice", () => {
    for (let n = 0; n < 200; n++) {
      const own = team(1 + (n % 5), n).map((m, i) => (i ? { ...m, name: PARTNERS[(n + i) % PARTNERS.length]! } : m)), rivals = sparringTeam(own, dice(n));
      const wardens = (t: readonly Member[]) => t.filter((m) => m.discipline === "warden").length;
      expect([rivals.length, wardens(rivals)]).toEqual([own.length, wardens(own)]);
      expect(new Set([...own, ...rivals].map((m) => m.name)).size).toBe(own.length * 2);
      for (const r of rivals) { expect(r.controller).toBe("ai"); expect(PARTNERS).toContain(r.name); expect(r.elements[0]).not.toBe(r.elements[1]); }
      createBattle(teamFight([own, rivals]), seededRng(n));
    }
  });
  it("are not always the same", () => {
    const own = team(3, 2), all = Array.from({ length: 40 }, (_, n) => JSON.stringify(sparringTeam(own, dice(n))));
    expect(new Set(all).size).toBeGreaterThan(38);
  });
  it("choose the place: the one where the first of them learned", () => {
    const at = (element: Element) => placeOf("3v3", teamFight([team(3, 1), [member("edge", 0, { elements: [element, element === "ember" ? "tide" : "ember"] }), ...team(2, 2)]]).fighters);
    expect(new Set(ELEMENTS.map(at)).size).toBe(ELEMENTS.length);
  });
  it("leave a name to a player who has it, in every format", () => {
    const own = [member("edge", 0, { name: "Aoi" }), ...PARTNERS.slice(1, 5).map((name) => member("veil", 1, { name }))];
    for (let n = 0; n < 50; n++) expect(sparringTeam(own, dice(n)).map((r) => r.name)).not.toContain("Aoi");
  });
});

/**
 * The end of 104 fights from the time before there were teams. Whatever is added for teams must leave duels and
 * missions exactly as they are. If you meant to change them: raise ENGINE_VERSION for a rule, or
 * CONTENT_VERSION for a number, and write the new value here.
 */
it("duels and missions still end exactly as recorded", () => {
  const ends = [
    ...MISSIONS.flatMap((m, i) => DISCIPLINES.map((d, j) => autoBattle(missionSetup(m, m.stages.length - 1, d, PAIRS[(i * 3 + j) % 20]!), seededRng(i * 50 + j)))),
    ...Array.from({ length: 48 }, (_, n) => autoBattle({
      mode: "ranked",
      fighters: [playerFighter({ discipline: DISCIPLINES[n % 4]!, elements: PAIRS[n % 20]! }, "A"), { ...playerFighter({ discipline: DISCIPLINES[(n >> 2) % 4]!, elements: PAIRS[(n * 7) % 20]! }, "B"), id: "rival", side: 1 }],
    }, seededRng(n))),
  ];
  expect(ends).toHaveLength(104);
  expect(createHash("sha256").update(JSON.stringify(ends)).digest("hex").slice(0, 16)).toBe("52444fe53cbc6288");
});
