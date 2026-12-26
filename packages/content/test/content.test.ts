import { describe as group, expect, it } from "vitest";
import { ELEMENTS } from "@bell/engine";
import type { ActionDef, Element } from "@bell/engine";
import { autoBattle, seededRng } from "@bell/engine/testing";
import { DISCIPLINES, ENCOUNTERS, describe, playerFighter, setupEncounter } from "../src/index.ts";
import { fuzzFight } from "../../../scripts/fuzz.ts";

const builds = DISCIPLINES.flatMap((discipline) => ELEMENTS.flatMap((a) => ELEMENTS.filter((b) => b !== a).map((b) => ({ discipline, elements: [a, b] as [Element, Element] }))));
const everyFighter = [
  ...builds.map((b) => playerFighter(b, "Test")),
  ...ENCOUNTERS.flatMap((e) => Array.from({ length: 20 }, (_, i) => e.enemies(builds[0]!, (n) => i % n)).flat()),
];

group("content", () => {
  it("every build has eight jutsu, two basics and an ultimate, with unique ids", () => {
    for (const b of builds) {
      const { actions } = playerFighter(b, "Test");
      expect(actions.filter((a) => a.kind === "jutsu")).toHaveLength(8);
      expect(actions).toHaveLength(11);
      expect(new Set(actions.map((a) => a.id)).size).toBe(11);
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
  it("bosses can perform what they announce", () => {
    for (const f of everyFighter) if (f.boss) {
      expect(f.actions.find((a) => a.id === f.boss!.heavy)?.kind).toBe("heavy");
      expect(f.actions.find((a) => a.id === f.boss!.windup)?.effects).toContainEqual({ type: "announce", action: f.boss.heavy });
    }
  });
  it("every encounter finishes for every build", () => {
    for (const e of ENCOUNTERS) for (const b of builds) expect(autoBattle(setupEncounter(e, b, "Test", (n) => n - 1), seededRng(1)).winner).not.toBeNull();
  });
  it("3,000 random fights break no rule (npm run fuzz plays 100,000)", () => {
    for (let seed = 0; seed < 3000; seed++) expect(fuzzFight(seed).error).toBeNull();
  });
});
