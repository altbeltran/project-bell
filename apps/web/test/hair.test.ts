import { describe, expect, it } from "vitest";
import { APPEARANCE, DEFAULT_APPEARANCE } from "@bell/content";
import { BACK, BELL_TAILS, CROWN, FRINGE, drawLocks, hairPaint, lockPath, onLock } from "../src/art/hair.ts";
import type { Lock } from "../src/art/hair.ts";
import { HAIR } from "../src/art/palette.ts";
import { Pen, short } from "../src/art/pen.ts";
import { LAYERS, drawPerson, playerLook } from "../src/art/person.ts";

const STYLES = APPEARANCE.hair, steps = Array.from({ length: 41 }, (_, i) => i / 40);
/** How far a place lies outside a lock. Below 0 it is covered. */
const away = (lock: Lock, x: number, y: number) => Math.min(...steps.map((t) => { const { at, half } = onLock(lock, t); return Math.hypot(at[0] - x, at[1] - y) - half; }));

describe("hair", () => {
  it("leaves the eyes free, whatever the style", () => {
    for (const style of STYLES) for (const lock of [...CROWN[style], ...FRINGE[style]]) for (const [x, y] of [[236, 172], [280, 175]] as const) expect(away(lock, x, y), `${style}: ${lock.join(" ")}`).toBeGreaterThan(4);
  });
  it("covers the top of the forehead, so that nobody has a bald spot above the nose", () => {
    for (const style of STYLES.filter((s) => s !== "topknot")) expect(Math.min(...FRINGE[style].map((l) => away(l, 256, 116))), style).toBeLessThan(6);
  });
  it("has an outline of its own for every style, and no two locks of a style are the same", () => {
    expect(new Set(STYLES.map((s) => [...CROWN[s], ...FRINGE[s], ...BACK[s]].map((l) => lockPath(l)).join("")))).toHaveLength(STYLES.length);
    for (const style of STYLES) { const all = [...CROWN[style], ...FRINGE[style], ...BACK[style]].map((l) => lockPath(l)); expect(new Set(all).size, style).toBe(all.length); }
  });
  it("runs out into points: a lock is widest on its way and has no width at its tip", () => {
    for (const lock of [...BELL_TAILS, ...FRINGE.mane, ...CROWN.windswept]) { const at = (t: number) => onLock(lock, t).half; expect(at(1)).toBeCloseTo(0, 6); expect(at(0.9)).toBeLessThan(at(0.4)); expect(onLock(lock, 1).at).toEqual([lock[6], lock[7]]); }
  });
  it("is drawn in every colour, with a shade that is darker and a light that is brighter than the hair", () => {
    const sum = (c: string) => [1, 3, 5].reduce((n, i) => n + parseInt(c.slice(i, i + 2), 16), 0);
    for (const [name, colour] of Object.entries(HAIR)) {
      const paint = hairPaint(colour); expect(sum(paint.deep), name).toBeLessThan(sum(paint.shade)); expect(sum(paint.shade), name).toBeLessThan(sum(colour)); expect(sum(paint.shine), name).toBeGreaterThan(sum(colour));
      for (const style of STYLES) { const p = new Pen("h"); drawLocks(p, [...CROWN[style], ...FRINGE[style]], paint, { free: CROWN[style].length }); expect(p.art, `${style} ${name}`).not.toMatch(/undefined|NaN|e-\d/); }
    }
  });
  it("stays light: nobody weighs more than 160 KB, whatever their hair, clothes and build", () => {
    for (const frame of APPEARANCE.frame) for (const outfit of APPEARANCE.outfit) for (const hair of STYLES) {
      const all = drawPerson(playerLook({ ...DEFAULT_APPEARANCE, frame, outfit, hair, aura: "echoes", back: "cape", neck: "scarf" }, "edge", ["ember", "tide"]));
      expect(LAYERS.reduce((n, k) => n + all[k].length, 0), `${frame} ${outfit} ${hair}`).toBeLessThan(160_000);
    }
  });
});
describe("a number", () => {
  it("is written short and stays the same number", () => { for (const v of [0, 0.5, -0.5, 1, -1, 10.5, -10.5, 0.1, -0.1, 100, 20.05]) expect(Number(short(v))).toBe(v); expect([short(0.5), short(-0.5), short(10.5), short(0)]).toEqual([".5", "-.5", "10.5", "0"]); });
});
