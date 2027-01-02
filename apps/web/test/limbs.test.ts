import { describe, expect, it } from "vitest";
import { APPEARANCE, DEFAULT_APPEARANCE } from "@bell/content";
import { FOREARM, SHIN, THIGH, UPPER_ARM, formOf } from "../src/art/limbs.ts";
import { limb, steady } from "../src/art/pen.ts";
import { LAYERS, drawPerson, playerLook } from "../src/art/person.ts";

describe("arms and legs", () => {
  it("swell and narrow without waves: between two measures, a width never leaves them", () => {
    for (const shape of [UPPER_ARM, FOREARM, THIGH, SHIN]) for (const side of [1, 2] as const) {
      const at = shape.map(([t]) => t), v = shape.map((s) => s[side]), width = steady(at, v);
      for (let i = 0; i < 200; i++) { const t = i / 199, k = Math.max(0, at.findLastIndex((x) => x <= t)), [a, b] = [v[k]!, v[k + 1] ?? v[k]!]; expect(width(t)).toBeGreaterThanOrEqual(Math.min(a, b) - 1e-6); expect(width(t)).toBeLessThanOrEqual(Math.max(a, b) + 1e-6); }
    }
  });
  it("are built like ours: a calf at the back, a slim ankle and wrist, and thigh and shin that meet in the knee", () => {
    const wide = (shape: typeof SHIN, t: number) => steady(shape.map(([x]) => x), shape.map(([, a, b]) => a + b))(t), back = steady(SHIN.map(([t]) => t), SHIN.map(([, b]) => b)), front = steady(SHIN.map(([t]) => t), SHIN.map(([, , f]) => f));
    expect(back(0.35)).toBeGreaterThan(front(0.35) * 1.5); expect(wide(SHIN, 0.35)).toBeGreaterThan(wide(SHIN, 0.9) * 1.7);
    expect(wide(FOREARM, 0.25)).toBeGreaterThan(wide(FOREARM, 1) * 1.5); expect(wide(THIGH, 1)).toBeCloseTo(wide(SHIN, 0), 5);
  });
  it("carry what is worn on them: a boot or a guard is always wider than the leg inside it", () => {
    const leg = formOf([0, 0], [0, 120], SHIN, 1, 0.3, 1), boot = formOf([0, 0], [0, 120], SHIN, 1, 0.3, 1, 3);
    boot.widths.forEach((w, i) => expect(w - leg.widths[i]!).toBeCloseTo(6, 5));
  });
  it("have one fold on the inside of a tight bend, and no loop", () => {
    const d = limb([[0, 0], [0, 30], [0, 52], [20, 50], [50, 44]], [40, 40, 38, 34, 28]), ends: [number, number][] = []; let x = 0, y = 0;
    for (const [, kind, list] of d.matchAll(/([MLq])([^a-zA-Z]*)/g)) {
      const v = list!.match(/-?[\d.]+/g)!.map(Number);
      if (kind !== "q") { [x, y] = [v[0]!, v[1]!]; ends.push([x, y]); } else for (let i = 0; i < v.length; i += 4) { x += v[i + 2]!; y += v[i + 3]!; ends.push([x, y]); }
    }
    expect(ends.length).toBeGreaterThan(8);
    // The middle line stays inside: no point of the edge comes near it, except at the open ends
    for (const [x, y] of ends) for (const [mx, my] of [[0, 15], [0, 30], [1, 45], [20, 50]] as const) expect(Math.hypot(x - mx, y - my), `${x} ${y}`).toBeGreaterThan(12);
  });
  it("are drawn whole in every outfit and in all shoes", () => {
    for (const outfit of APPEARANCE.outfit) for (const shoes of APPEARANCE.shoes) { const l = drawPerson(playerLook({ ...DEFAULT_APPEARANCE, outfit, shoes }, "edge", ["ember"], 2)); expect(LAYERS.map((k) => l[k]).join(""), `${outfit}, ${shoes}`).not.toMatch(/NaN|undefined|Infinity/); }
  });
});
