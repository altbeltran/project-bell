import { describe, expect, it } from "vitest";
import { seededRng } from "@bell/engine/testing";
import { APPEARANCE, APPEARANCE_KEYS, DEFAULT_APPEARANCE, ELEMENT_NAMES, EVERYTHING, GROUPS, LAYERS, LEVEL_CAP, MISSIONS, clashesOf, completeAppearance, cosmeticId, howToEarn, partOf, pieceOf, placesIn, randomAppearance, refusal, settle, unlocked } from "../src/index.ts";
import type { Appearance, Group, Progress } from "../src/index.ts";

const NEW: Progress = { level: 1, elements: ["ember"], done: () => false, owned: [] };
const pieces = APPEARANCE_KEYS.flatMap((key) => APPEARANCE[key].map((id) => ({ key, id, piece: pieceOf(key, id)! })));
const chance = (seed: number) => { const rng = seededRng(seed); let i = 0; return (n: number) => rng.ai(i++) % n; };

describe("the wardrobe", () => {
  it("offers at least what was promised, without counting empty places", () => {
    const count = (...keys: (keyof Appearance)[]) => pieces.filter((p) => keys.includes(p.key) && p.id !== "none" && p.id !== "own").length;
    expect(count("frame")).toBeGreaterThanOrEqual(2);
    expect(count("skin")).toBeGreaterThanOrEqual(5);
    expect(count("eyeShape")).toBeGreaterThanOrEqual(6);
    expect(count("hair")).toBeGreaterThanOrEqual(8);
    expect(count("hairColor")).toBeGreaterThanOrEqual(6);
    expect(count("outfit")).toBeGreaterThanOrEqual(6);
    expect(count("lower")).toBeGreaterThanOrEqual(6);
    expect(count("shoes")).toBeGreaterThanOrEqual(6);
    expect(count("headwear")).toBeGreaterThanOrEqual(5);
    expect(count("neck", "shoulders", "arms", "waist", "legs", "back", "ears", "mask")).toBeGreaterThanOrEqual(8);
    expect(count("weapon")).toBeGreaterThanOrEqual(5);
    expect(count("aura")).toBeGreaterThanOrEqual(5);
  });
  it("puts every place in one group, and names only layers and pieces that exist", () => {
    expect((Object.keys(GROUPS) as Group[]).flatMap(placesIn).sort()).toEqual([...APPEARANCE_KEYS].sort());
    for (const { key, id, piece } of pieces) {
      expect(piece.name, `${key} ${id}`).toBeTruthy();
      for (const layer of piece.layers ?? partOf(key).layers) expect(LAYERS).toContain(layer);
      for (const clash of piece.clashes ?? []) for (const [other, ids] of [...Object.entries(clash.with), ...Object.entries(clash.only ?? {})]) for (const x of ids) expect(pieceOf(other as keyof Appearance, x), `${key} ${id} clashes with ${other} ${x}`).toBeDefined();
      // What is put on instead of a refused piece must never be refused itself
      if (id === "none" || id === APPEARANCE[key].find((x) => !pieceOf(key, x)!.unlock)) expect(piece.clashes, `${key} ${id}`).toBeUndefined();
    }
  });
  it("asks only for things a player can do, and says what they are", () => {
    for (const { key, id, piece: { unlock } } of pieces) {
      if (!unlock) continue;
      if (unlock.level) expect(unlock.level).toBeLessThanOrEqual(LEVEL_CAP);
      if (unlock.mission) expect(MISSIONS.map((m) => m.id)).toContain(unlock.mission);
      expect(howToEarn(unlock), `${key} ${id}`).not.toMatch(/undefined|^\W/);
      expect(unlocked(key, id, NEW) && unlock.element !== "ember", `${key} ${id} is open from the start`).toBe(false);
      expect(unlocked(key, id, EVERYTHING)).toBe(true);
    }
    expect(howToEarn({ element: "tide", level: 10 })).toBe(`Practise ${ELEMENT_NAMES.tide} or reach level 10`);
  });
  it("leaves every place with something free to wear", () => {
    for (const key of APPEARANCE_KEYS) expect(APPEARANCE[key].some((id) => !pieceOf(key, id)!.unlock), key).toBe(true);
    expect(refusal(DEFAULT_APPEARANCE, NEW)).toBeNull();
  });
});

describe("the rules about looks", () => {
  it("opens a piece by level, mission, element or ownership", () => {
    expect(unlocked("arms", "guards", NEW)).toBe(false);
    expect(unlocked("arms", "guards", { ...NEW, level: 2 })).toBe(true);
    expect(unlocked("weapon", "katana", { ...NEW, done: (m) => m === "rivals-courtesy" })).toBe(true);
    expect([unlocked("aura", "flames", NEW), unlocked("aura", "sparks", NEW)]).toEqual([true, false]);
    expect(unlocked("outfit", "kilnfire", { ...NEW, owned: [cosmeticId("outfit", "kilnfire")] })).toBe(true);
    // Owning something in one place says nothing about another, and inherited names are not pieces
    expect(unlocked("outfit", "kilnfire", { ...NEW, owned: ["cloth.kilnfire"] })).toBe(false);
    expect([unlocked("outfit", "constructor", EVERYTHING), unlocked("hair", "__proto__", EVERYTHING)]).toEqual([false, false]);
  });
  it("lets the latest choice win when two pieces do not go together", () => {
    const armoured = { ...DEFAULT_APPEARANCE, outfit: "sentinel", shoulders: "plates" } as const;
    expect(clashesOf(armoured)).toHaveLength(1);
    expect(refusal(armoured, EVERYTHING)).toMatch(/shoulder armour/);
    expect(settle(armoured, EVERYTHING, "outfit")).toMatchObject({ outfit: "sentinel", shoulders: "none" });
    expect(settle(armoured, EVERYTHING, "shoulders")).toMatchObject({ outfit: "pathfinder", shoulders: "plates" });
  });
  it("knows that leg armour comes with the lower half of an outfit, not with the upper one", () => {
    const booted = { ...DEFAULT_APPEARANCE, outfit: "sentinel", shoes: "boots" } as const;
    expect(refusal(booted, EVERYTHING)).toMatch(/leg armour/);
    expect(refusal({ ...booted, lower: "close" }, EVERYTHING)).toBeNull();
    // Taking the wide trousers off for shin guards brings back the armour of the outfit, which then has to go as well
    const wide = { ...DEFAULT_APPEARANCE, outfit: "sentinel", lower: "wide", legs: "guards" } as const;
    expect(settle(wide, EVERYTHING, "legs")).toEqual({ ...DEFAULT_APPEARANCE, outfit: "pathfinder", lower: "own", legs: "guards" });
    expect(settle(wide, EVERYTHING)).toEqual({ ...wide, legs: "none" });
  });
  it("settles anything into looks that the server accepts", () => {
    for (let seed = 0; seed < 400; seed++) {
      const rng = chance(seed), wild = Object.fromEntries(APPEARANCE_KEYS.map((key) => [key, APPEARANCE[key][rng(APPEARANCE[key].length)]])) as Appearance;
      const who = seed % 2 ? NEW : { ...EVERYTHING, level: LEVEL_CAP };
      for (const keep of [undefined, ...APPEARANCE_KEYS]) expect(refusal(settle(wild, who, keep), who), `seed ${seed}, keeping ${keep}`).toBeNull();
    }
  });
  it("makes up valid looks by chance, and not always the same", () => {
    const seen = new Set<string>();
    for (let seed = 0; seed < 400; seed++) for (const who of [NEW, EVERYTHING]) {
      const look = randomAppearance(who, chance(seed));
      expect(refusal(look, who), JSON.stringify(look)).toBeNull();
      expect(completeAppearance(look)).toEqual(look);
      seen.add(JSON.stringify(look));
    }
    expect(seen.size).toBeGreaterThan(780);
  });
});

describe("reading saved looks", () => {
  it("keeps complete looks as they are", () => {
    for (let seed = 0; seed < 50; seed++) { const look = randomAppearance(EVERYTHING, chance(seed)); expect(completeAppearance(JSON.parse(JSON.stringify(look)))).toEqual(look); }
  });
  it("dresses characters from before the clothes came apart exactly as they were", () => {
    const { lower: _, lowerCloth: __, shoes: ___, ...before } = DEFAULT_APPEARANCE;
    for (const outfit of APPEARANCE.outfit) for (const legs of ["none", "guards", "boots"]) {
      const now = completeAppearance({ ...before, outfit, legs });
      expect(now).toEqual({ ...before, outfit, lower: "own", lowerCloth: "own", shoes: legs === "boots" ? "boots" : "sandals", legs: legs === "boots" ? "none" : legs });
      // Whatever could be worn then can be saved again now
      if (!["sentinel", "kilnfire"].includes(outfit)) expect(refusal(now, EVERYTHING)).toBeNull();
    }
  });
  it.each([["scarf", { neck: "scarf" }], ["half-mask", { mask: "half-mask" }], ["earrings", { ears: "bells" }], ["face-paint", { marks: "paint" }], ["none", {}]] as const)("turns the old accessory %s into its new place", (accessory, change) => {
    const { frame, skin, eyes, hair, hairColor, outfit, cloth } = DEFAULT_APPEARANCE, bare = { neck: "none", mask: "none", ears: "none", marks: "none" };
    expect(completeAppearance({ frame, skin, eyes, hair, hairColor, outfit, cloth, face: "bright", headband: "crest", accessory })).toEqual({ ...DEFAULT_APPEARANCE, headwear: "crest", ...bare, ...change, eyeShape: "bright", brows: "raised", mouth: "grin" });
  });
  it.each([[null], [undefined], ["ninja"], [{}], [[]], [{ hair: 7, outfit: "gone", aura: "constructor", extra: "x" }]])("makes something that can be drawn out of %j", (saved) => {
    const look = completeAppearance(saved);
    expect(Object.keys(look).sort()).toEqual([...APPEARANCE_KEYS].sort());
    for (const key of APPEARANCE_KEYS) expect(pieceOf(key, look[key]), key).toBeDefined();
    // Nobody wakes up wearing something they never chose
    expect(look).toMatchObject({ headwear: "none", neck: "none", aura: "none" });
  });
});
