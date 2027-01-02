import { describe, expect, it } from "vitest";
import { DISCIPLINES, ENCOUNTERS, MISSIONS, actionsFor, missionFight, playerFighter } from "@bell/content";
import { ELEMENTS } from "@bell/engine";
import type { ActionDef, Element } from "@bell/engine";
import { ALL, bookOf, keyOf } from "../src/fx/books.ts";
import type { Tone } from "../src/fx/books.ts";
import { TONES } from "../src/fx/brush.ts";
import type { Ink } from "../src/fx/brush.ts";
import { LONGEST, shelve } from "../src/fx/press.ts";
import { LOOKS, cuesOf, lookOf, sheetsOf, toneOf } from "../src/stage/looks.ts";
import type { Look } from "../src/stage/looks.ts";

const pairs = ELEMENTS.flatMap((a) => ELEMENTS.filter((b) => b !== a).map((b): [Element, Element] => [a, b]));
const players = DISCIPLINES.flatMap((discipline) => pairs.map((elements) => ({ discipline, elements, actions: actionsFor(discipline, elements) })));
const jutsu = new Map(players.flatMap((p) => p.actions.filter((a) => a.kind === "jutsu").map((a) => [a.id, a])));
const foes = ENCOUNTERS.flatMap((e) => Array.from({ length: 20 }, (_, i) => e.enemies({ discipline: "edge", elements: ["ember", "tide"] } as never, (n) => i % n))).flat();
/** Everybody whose attacks nobody else has. */
const beasts = MISSIONS.flatMap((m) => m.stages.flatMap((_, i) => missionFight(m, i, playerFighter({ discipline: "edge", elements: ["ember", "tide"] }, "Test")).fighters.filter((f) => f.side === 1 && f.id !== "rei")));
const theirs = [...new Map(beasts.flatMap((f) => f.actions.filter((a) => a.kind === "jutsu" || a.kind === "windup" || a.kind === "heavy").map((a) => [a.id, a] as const))).values()].filter((a) => !jutsu.has(a.id));
const everything: ActionDef[] = [...players, ...foes, ...beasts].flatMap((p) => [...p.actions]);
/** What is seen, whatever its colours are. */
const picture = (l: Look) => [...new Set(cuesOf(l).map((c) => c.book))].sort().join(" ") + (l.doubles ? " doubles" : "");

describe("The look of every jutsu", () => {
  it("is its own, for all 26 of them", () => {
    expect(jutsu.size).toBe(26);
    for (const id of jutsu.keys()) expect(LOOKS, id).toHaveProperty(id);
    // Nothing is left over from a jutsu that no longer exists
    for (const id of Object.keys(LOOKS)) expect(jutsu.has(id) || theirs.some((a) => a.id === id) || id === "final-toll", id).toBe(true);
  });

  it("is its own for every attack of a foe too, and unlike any jutsu of a player", () => {
    expect(theirs.length).toBeGreaterThanOrEqual(17);
    const seen = new Map([...jutsu.values()].map((a) => [picture(lookOf(a)), a.id]));
    for (const a of theirs) { expect(LOOKS, a.id).toHaveProperty(a.id); const p = picture(lookOf(a)); expect(seen.get(p), `${a.id} looks like ${seen.get(p)}`).toBeUndefined(); seen.set(p, a.id); }
  });

  it("is never the same as that of another jutsu, not even in other colours", () => {
    for (const { actions, discipline, elements } of players) {
      const seen = new Map<string, string>();
      for (const a of actions.filter((x) => x.kind === "jutsu")) { const p = picture(lookOf(a)); expect(seen.get(p), `${a.id} looks like ${seen.get(p)} for ${discipline} with ${elements.join(" and ")}`).toBeUndefined(); seen.set(p, a.id); }
    }
    expect(new Set([...jutsu.values()].map((a) => picture(lookOf(a)))).size).toBe(26);
  });

  it("exists for everything that anybody can do", () => {
    for (const a of everything) for (const key of sheetsOf(a)) expect(() => bookOf(key), `${a.id}: ${key}`).not.toThrow();
    for (const a of everything.filter((x) => x.target === "enemy")) expect(lookOf(a).hit?.length, a.id).toBeGreaterThan(0);
  });

  it("does not slow the fight down", () => {
    for (const a of everything) {
      const l = lookOf(a);
      expect(l.arrive ?? 200, a.id).toBeLessThanOrEqual(450);
      for (const c of cuesOf(l)) {
        const book = bookOf(keyOf(c.book, c.tone ?? toneOf(a)));
        if (book.loop || book.frames === 1) expect(c.ms, `${a.id}: ${c.book} would never end`).toBeGreaterThan(0);
        expect((c.after ?? 0) + (c.ms ?? (book.frames / book.fps) * 1000), `${a.id}: ${c.book}`).toBeLessThanOrEqual(1250);
      }
    }
  });

  it("leaves whoever is struck visible", () => {
    // These fill their middle, so they belong behind the figure
    const full = ["burst", "rise", "sweep", "seal", "moon", "palm", "peak", "gate", "anvil"];
    for (const a of everything) for (const c of lookOf(a).hit ?? []) if (full.includes(c.book)) expect(c.layer, `${a.id}: ${c.book}`).toMatch(/back|ground/);
  });

  it("is still told apart in calm fights", () => {
    const calm = (l: Look): Look => ({ ...l, cast: l.cast?.filter((c) => !c.more) ?? [], travel: l.travel?.filter((c) => !c.more) ?? [], hit: l.hit?.filter((c) => !c.more) ?? [] });
    expect(new Set([...jutsu.values()].map((a) => picture(calm(lookOf(a))))).size).toBe(26);
  });
});

/** A canvas that only checks that it is told sensible things. */
class Paper {
  drawn = 0;
  constructor() {
    return new Proxy(this, {
      get: (own, name) => (name === "drawn" ? own.drawn : (...args: unknown[]) => { own.drawn++; for (const a of args) if (typeof a === "number" && !Number.isFinite(a)) throw new Error(`${String(name)}(${args.join(", ")})`); }),
      set: () => true,
    });
  }
}

describe("The drawn effects", () => {
  it("can be drawn, frame by frame", () => {
    const kept = globalThis.Path2D;
    globalThis.Path2D = Paper as never;
    try {
      for (const key of ALL) {
        const b = bookOf(key), c = new Paper();
        for (let i = 0; i < b.frames; i++) { const k = b.loop ? i / b.frames : i / (b.frames - 1 || 1), t = TONES[key.split("/")[0] as Tone]; expect(() => { b.draw(c as unknown as Ink, k, t, i); b.veil?.(c as unknown as Ink, k, t, i); }, `${key}, frame ${i}`).not.toThrow(); }
        expect(c.drawn, key).toBeGreaterThan(0);
      }
    } finally { globalThis.Path2D = kept; }
  });

  it("look like a film: few frames, not too fast", () => {
    for (const key of ALL) { const b = bookOf(key); expect(b.frames, key).toBeLessThanOrEqual(12); expect(b.fps, key).toBeGreaterThanOrEqual(12); expect(b.fps, key).toBeLessThanOrEqual(18); }
  });

  it("fit the graphics chip", () => {
    // Even if every frame used all the room that its effect may take
    for (const key of ALL) {
      const { box: [, , w, h], frames } = bookOf(key), { w: wide, h: high, cells } = shelve(Array.from({ length: frames }, () => [0, 0, w, h] as const), 1);
      expect(wide, key).toBeLessThanOrEqual(LONGEST); expect(high, key).toBeLessThanOrEqual(LONGEST);
      // No frame lies on another, and none reaches over the edge
      for (const [i, a] of cells.entries()) {
        expect(a.x + a.w, key).toBeLessThanOrEqual(wide); expect(a.y + a.h, key).toBeLessThanOrEqual(high);
        for (const b of cells.slice(i + 1)) expect(a.x >= b.x + b.w || b.x >= a.x + a.w || a.y >= b.y + b.h || b.y >= a.y + a.h, key).toBe(true);
      }
    }
  });
});
