import { ATTRIBUTES, DISCIPLINES, ITEMS, LEVEL_CAP, MAX_ENHANCEMENT, NO_POINTS, POINT_LIMIT, SLOTS, bonusOf, canWear, itemById, pointsAt, spent } from "@bell/content";
import type { Attributes, Character, OwnedItem } from "@bell/content";
import { describe, expect, it } from "vitest";
import { betterGear, outdoes, suggestPoints } from "../src/advice.ts";

describe("suggested points", () => {
  it("spend exactly what a level has earned, and never more than an attribute holds", () => {
    for (const discipline of DISCIPLINES) for (let level = 1; level <= LEVEL_CAP; level++) {
      const to = suggestPoints({ discipline, level }, NO_POINTS);
      expect(spent(to), `${discipline} ${level}`).toBe(Math.min(pointsAt(level), ATTRIBUTES.length * POINT_LIMIT));
      expect(Math.max(...Object.values(to))).toBeLessThanOrEqual(POINT_LIMIT);
    }
  });
  it("leave alone what somebody has already decided", () => {
    const from: Attributes = { ...NO_POINTS, swiftness: 30, resolve: 7 };
    for (const discipline of DISCIPLINES) {
      const to = suggestPoints({ discipline, level: LEVEL_CAP }, from);
      for (const a of ATTRIBUTES) expect(to[a]).toBeGreaterThanOrEqual(from[a]);
      expect(from).toEqual({ ...NO_POINTS, swiftness: 30, resolve: 7 });
    }
  });
  it("have nothing to add when nothing is left", () => {
    const from = suggestPoints({ discipline: "veil", level: 9 }, NO_POINTS);
    expect(suggestPoints({ discipline: "veil", level: 9 }, from)).toEqual(from);
  });
});

describe("better gear", () => {
  const all: OwnedItem[] = ITEMS.flatMap((def) => [0, 2, MAX_ENHANCEMENT].map((enhancement) => ({ id: `${def.id}+${enhancement}`, def: def.id, enhancement })));
  const bonus = (o: OwnedItem) => bonusOf(itemById(o.def)!, o.enhancement);

  it("is never worse in anything, whatever is worn", () => {
    for (const discipline of DISCIPLINES) for (const slot of SLOTS) for (const worn of all.filter((o) => itemById(o.def)!.slot === slot && canWear(itemById(o.def)!, discipline))) {
      for (const { slot: where, item } of betterGear({ discipline, gear: { [slot]: worn.id } } as Pick<Character, "discipline" | "gear">, all)) {
        expect(itemById(item.def)!.slot).toBe(where);
        expect(canWear(itemById(item.def)!, discipline)).toBe(true);
        if (where !== slot) continue;
        const a = bonus(item), b = bonus(worn);
        for (const k of Object.keys(a) as (keyof typeof a)[]) expect(a[k], `${item.id} for ${worn.id}`).toBeGreaterThanOrEqual(b[k]);
        expect(a).not.toEqual(b);
      }
    }
  });
  it("fills empty slots, and has nothing to say once it is worn", () => {
    for (const discipline of DISCIPLINES) {
      const found = betterGear({ discipline, gear: {} } as Pick<Character, "discipline" | "gear">, all);
      expect(found.map((f) => f.slot)).toEqual([...SLOTS]);
      const gear = Object.fromEntries(found.map((f) => [f.slot, f.item.id])) as Character["gear"];
      expect(betterGear({ discipline, gear }, all)).toEqual([]);
    }
  });
  it("leaves a choice between two different pieces to the player", () => {
    const piece = all[0]!;
    expect(outdoes(piece, piece)).toBe(false);
    expect(outdoes({ ...piece, enhancement: 1 }, piece)).toBe(true);
    expect(outdoes(piece, { ...piece, enhancement: 1 })).toBe(false);
  });
});
