import { describe, expect, it } from "vitest";
import { Pen } from "../src/art/pen.ts";
import { AURAS } from "../src/art/auras.ts";
import { FIRE, FLOW, LIMITS, SIDE, stillFire, table } from "../src/art/fire.ts";

/** The corners of every line of a path, and how much it covers. */
const lines = (d: string): [number, number][][] => d.split("M").slice(1).map((l) => { const n = l.match(/-?\d+(\.\d+)?/g)!.map(Number), at: [number, number][] = []; for (let i = 0; i < n.length; i += 2) at.push([n[i]!, n[i + 1]!]); return at; });
/** Holes run the other way round, so they are taken away by themselves. */
const covers = (d: string) => Math.abs(lines(d).reduce((sum, p) => sum + p.reduce((s, [x, y], i) => { const [a, b] = p[(i + 1) % p.length]!; return s + x * b - a * y; }, 0) / 2, 0));

describe("fire", () => {
  it("comes from a table without a seam, so it can burn for ever", () => {
    const t = table(), at = (x: number, y: number, c: number) => t[((y % SIDE) * SIDE + (x % SIDE)) * 4 + c]!; expect(t.length).toBe(SIDE * SIDE * 4);
    for (const c of [0, 1]) {
      let inside = 0, seam = 0, low = 255, high = 0;
      for (let i = 0; i < SIDE; i++) { for (let j = 0; j < SIDE - 1; j++) { inside = Math.max(inside, Math.abs(at(i, j, c) - at(i, j + 1, c)), Math.abs(at(j, i, c) - at(j + 1, i, c))); low = Math.min(low, at(i, j, c)); high = Math.max(high, at(i, j, c)); } seam = Math.max(seam, Math.abs(at(i, SIDE - 1, c) - at(i, SIDE, c)), Math.abs(at(SIDE - 1, i, c) - at(SIDE, i, c))); }
      expect(seam).toBeLessThanOrEqual(inside + 2); expect(low).toBeLessThan(70); expect(high).toBeGreaterThan(185);
    }
    // What is small flies faster than what is big
    expect([...FLOW]).toEqual([...FLOW].sort((a, b) => a - b));
  });
  it("gets hotter from the rim to the middle, in as many colours as there are limits", () => {
    const { body, ring } = stillFire(); expect(body.length).toBe(LIMITS.length); expect(FIRE.length).toBe(LIMITS.length); expect([...LIMITS]).toEqual([...LIMITS].sort((a, b) => a - b));
    for (const shapes of [body, ring]) for (let i = 1; i < shapes.length; i++) expect(covers(shapes[i]!)).toBeLessThan(covers(shapes[i - 1]!));
    // Around the whole body and higher than the head, which ends 610 above the ground
    expect(covers(body[0]!)).toBeGreaterThan(120_000); expect(Math.min(...lines(body[0]!).flat().map(([, y]) => y))).toBeLessThan(-610);
  });
  it("stays on the canvas of a character, and is light enough for every button that shows it", () => {
    const { body, ring } = stillFire();
    for (const d of [...body, ...ring]) for (const [x, y] of lines(d).flat()) expect(x > -248 && x < 232 && y > -700 && y < 50, `${x} ${y}`).toBe(true);
    const p = new Pen("a"); AURAS.flames.behind(p); AURAS.flames.before!(p); expect(p.art.length).toBeLessThan(30_000);
    expect(stillFire()).toBe(stillFire());
  });
});
