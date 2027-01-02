import { describe as group, expect, it } from "vitest";
import { ELEMENTS } from "@bell/engine";
import type { ActionDef, Element } from "@bell/engine";
import { autoBattle, seededRng } from "@bell/engine/testing";
import { DISCIPLINES, ENCOUNTERS, GROUNDS, MISSIONS, PLACES, PLACE_LINES, describe, placeOf, playerFighter, setupEncounter } from "../src/index.ts";
import { fuzzFight } from "../../../scripts/fuzz.ts";
import { missionSetup } from "../../../scripts/typical.ts";

const builds = DISCIPLINES.flatMap((discipline) => ELEMENTS.flatMap((a) => ELEMENTS.filter((b) => b !== a).map((b) => ({ discipline, elements: [a, b] as [Element, Element] }))));
const everyFighter = [
  ...builds.map((b) => playerFighter(b, "Test")),
  ...ENCOUNTERS.flatMap((e) => Array.from({ length: 20 }, (_, i) => e.enemies(builds[0]!, (n) => i % n)).flat()),
];

const everyFoe = [...everyFighter.filter((f) => f.side === 1), ...MISSIONS.flatMap((m) => m.stages.flatMap((s) => s.foes()))];

group("places", () => {
  it("gives every element a home ground of its own, and every place a name and a line", () => {
    expect(new Set(ELEMENTS.map((e) => GROUNDS[e])).size).toBe(ELEMENTS.length);
    expect(Object.keys(PLACE_LINES).sort()).toEqual(Object.keys(PLACES).sort());
    expect(new Set(Object.values(PLACES)).size).toBe(Object.keys(PLACES).length);
  });
  it("meets a rival where they trained, and everybody else where the fight is set", () => {
    for (const e of ENCOUNTERS) for (let i = 0; i < 20; i++) {
      const { fighters } = setupEncounter(e, builds[0]!, "Test", (n) => i % n), foe = fighters.find((f) => f.side === 1)!;
      expect(placeOf(e.id, fighters)).toBe(e.away ? GROUNDS[foe.elements[0]!] : e.place);
    }
    for (const m of MISSIONS) for (const [i, s] of m.stages.entries()) expect(placeOf(`${m.id}/${i}`, [])).toBe(s.place);
    expect(placeOf("mirror-dojo")).toBe("old-dojo");
  });
  it("uses every place for at least one fight", () => {
    const used = new Set([...ENCOUNTERS.map((e) => e.place), ...Object.values(GROUNDS), ...MISSIONS.flatMap((m) => m.stages.map((s) => s.place))]);
    expect(Object.keys(PLACES).filter((p) => !used.has(p as never))).toEqual([]);
  });
});

group("content", () => {
  it("every build has eight jutsu, three basics and an ultimate, with unique ids", () => {
    for (const b of builds) {
      const { actions } = playerFighter(b, "Test");
      expect(actions.filter((a) => a.kind === "jutsu")).toHaveLength(8);
      expect(actions).toHaveLength(12);
      expect(new Set(actions.map((a) => a.id)).size).toBe(12);
    }
  });
  it("everyone always has a free action, so nobody can get stuck", () => {
    for (const f of everyFighter) expect(f.actions.some((a) => a.chakra <= 0 && a.cooldown === 0 && a.kind === "strike"), f.name).toBe(true);
  });
  it("numbers stay within sane limits", () => {
    for (const f of everyFighter) for (const a of f.actions as ActionDef[]) {
      expect(a.power, a.id).toBeLessThanOrEqual(300);
      expect(a.time, a.id).toBeGreaterThanOrEqual(50);
      expect(a.chakra, a.id).toBeLessThanOrEqual(60);
      expect(describe(a).length, a.id).toBeGreaterThan(5);
    }
  });
  it("whoever announces a great attack can perform it, and nobody has one that is never announced", () => {
    for (const f of everyFoe) {
      const heavies = f.actions.filter((a) => a.kind === "heavy").map((a) => a.id);
      expect(heavies, f.name).toEqual(f.heavy ? [f.heavy.attack] : []);
      if (f.heavy) expect(f.actions.find((a) => a.id === f.heavy!.windup)?.effects).toContainEqual({ type: "announce", action: f.heavy.attack });
    }
    expect(everyFoe.some((f) => f.heavy && !f.boss)).toBe(true);
  });
  it("gives every foe of the story a stance to break and a second wind that does something", () => {
    for (const f of everyFoe.filter((x) => x.id !== "rival")) {
      expect(f.poise, f.name).toBeGreaterThanOrEqual(20);
      expect(f.rally?.name, f.name).toBeTruthy();
      expect(f.rally!.effects.length, f.name).toBeGreaterThan(0);
      for (const e of f.rally!.effects) if (e.type === "announce") expect(f.heavy?.attack).toBe(e.action);
    }
    // A duel by ranked rules is even: nobody has a stance or a second wind there
    for (const e of ENCOUNTERS.filter((x) => x.mode === "ranked")) for (const f of setupEncounter(e, builds[0]!, "Test", () => 0).fighters) expect([f.poise, f.rally, f.heavy, f.combo]).toEqual([undefined, undefined, undefined, true]);
  });
  it("takes a while: no fight of the story is over in a moment, and none drags on", () => {
    for (const m of MISSIONS) for (const stage of m.stages.keys()) {
      const turns = DISCIPLINES.flatMap((d) => Array.from({ length: 12 }, (_, n) => autoBattle(missionSetup(m, stage, d, builds[n * 5]!.elements), seededRng(n * 7 + stage)).fighters[0]!.turns)).sort((a, b) => a - b);
      expect(turns[turns.length >> 1], `${m.id}/${stage}`).toBeGreaterThanOrEqual(9);
      expect(turns[turns.length >> 1], `${m.id}/${stage}`).toBeLessThanOrEqual(m.category === "boss" ? 32 : 22);
    }
  });
  it("every encounter finishes for every build", () => {
    for (const e of ENCOUNTERS) for (const b of builds) expect(autoBattle(setupEncounter(e, b, "Test", (n) => n - 1), seededRng(1)).winner).not.toBeNull();
  });
  it("3,000 random fights break no rule (npm run fuzz plays 100,000)", () => {
    for (let seed = 0; seed < 3000; seed++) expect(fuzzFight(seed).error).toBeNull();
  });
});
