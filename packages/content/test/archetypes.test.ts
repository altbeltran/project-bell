import { describe, expect, it } from "vitest";
import { ELEMENTS } from "@bell/engine";
import { seededRng } from "@bell/engine/testing";
import { APPEARANCE_KEYS, ARCHETYPES, DEFAULT_APPEARANCE, DISCIPLINES, DRESS_KEYS, EVERYTHING, dressAs, partOf, pieceOf, randomAppearance, refusal, unlocked } from "../src/index.ts";
import type { Appearance, AppearanceKey, Progress } from "../src/index.ts";

const beginner = (element: (typeof ELEMENTS)[number]): Progress => ({ level: 1, elements: [element], done: () => false, owned: [] });

describe("the archetypes", () => {
  it("are eight, with one for every element and one or more for every discipline", () => {
    expect(ARCHETYPES).toHaveLength(8);
    expect(new Set(ARCHETYPES.map((a) => a.id)).size).toBe(8);
    expect(ARCHETYPES.flatMap((a) => a.element ?? []).sort()).toEqual([...ELEMENTS].sort());
    expect(new Set(ARCHETYPES.flatMap((a) => a.discipline ?? []))).toEqual(new Set(DISCIPLINES));
  });
  it("are made of pieces that exist and go together", () => {
    for (const a of ARCHETYPES) {
      for (const [key, id] of Object.entries(a.look)) expect(pieceOf(key as AppearanceKey, id), `${a.name}: ${key} ${id}`).toBeDefined();
      const { look, later } = dressAs(a, DEFAULT_APPEARANCE, EVERYTHING);
      expect(later, a.name).toEqual([]);
      expect(look, a.name).toMatchObject(a.look);
      expect(refusal(look, EVERYTHING), a.name).toBeNull();
    }
  });
  it("can be chosen by a beginner, who is told exactly what is missing", () => {
    const seen = new Set<string>();
    for (const a of ARCHETYPES) for (const e of a.element ? [a.element] : ELEMENTS) {
      const p = beginner(e), { look, later } = dressAs(a, DEFAULT_APPEARANCE, p);
      expect(refusal(look, p), a.name).toBeNull();
      expect(later, a.name).toEqual(Object.entries(a.look).filter(([key, id]) => !unlocked(key as AppearanceKey, id, p)).map(([key, id]) => ({ key, id })).sort((x, y) => DRESS_KEYS.indexOf(x.key as AppearanceKey) - DRESS_KEYS.indexOf(y.key as AppearanceKey)));
      seen.add(DRESS_KEYS.map((key) => look[key]).join());
    }
    // Even without the missing pieces nobody looks like somebody else
    expect(seen.size).toBe(8);
  });
  it("never touch what makes a player recognisable, and leave nothing of the old clothes behind", () => {
    const own = APPEARANCE_KEYS.filter((key) => ["body", "face", "hair"].includes(partOf(key).group));
    expect([...own, ...DRESS_KEYS].sort()).toEqual([...APPEARANCE_KEYS].sort());
    for (let seed = 0; seed < 40; seed++) {
      const rng = seededRng(seed); let i = 0;
      const who = randomAppearance(EVERYTHING, (n) => rng.ai(i++) % n), pick = (look: Appearance, keys: readonly AppearanceKey[]) => keys.map((key) => look[key]);
      for (const a of ARCHETYPES) {
        const { look } = dressAs(a, who, EVERYTHING);
        expect(pick(look, own)).toEqual(pick(who, own));
        expect(pick(look, DRESS_KEYS)).toEqual(pick(dressAs(a, DEFAULT_APPEARANCE, EVERYTHING).look, DRESS_KEYS));
      }
    }
  });
  it("say so when the game has no rules for what they look like", () => {
    for (const a of ARCHETYPES) expect(!!a.note, a.name).toBe(!a.element && !a.discipline);
  });
});
