import { describe, expect, it } from "vitest";
import { BRIDGES, CANAL, PLACES, RING, ROADS, ROUTES, SQUARES, tallAt, walkAlong } from "../src/art/kagaribi.ts";
import { BONES } from "../src/art/rig.ts";
import { townMoves } from "../src/motion/clips/town.ts";
import { CHANNELS, sample } from "../src/motion/pose.ts";
import { ankleOf } from "../src/motion/skeleton.ts";
import { RAD, turned } from "../src/motion/bend.ts";

const roads = ROADS.map((r) => ({ width: r.width, line: walkAlong(r.points, 2, r.closed) })), water = walkAlong(CANAL.map(([x, y]) => [x, y] as const), 2);
const paved = (x: number, y: number, spare = 0) => roads.some((r) => r.line.some((p) => Math.hypot(p.x - x, p.y - y) <= r.width / 2 + spare)) || SQUARES.some((q) => ((x - q.x) / q.rx) ** 2 + ((y - q.y) / q.ry) ** 2 <= 1);
const wideAt = (y: number) => { const i = Math.max(1, CANAL.findIndex((c) => c[1] >= y)), [, a, v] = CANAL[i - 1]!, [, b, w] = CANAL[i]!; return v + ((w - v) * (y - a)) / (b - a); };
const wet = (x: number, y: number) => water.some((p) => Math.hypot(p.x - x, p.y - y) < wideAt(p.y) / 2);
const onBridge = (x: number, y: number) => BRIDGES.some((b) => Math.abs(x - b.x) < b.w / 2 + 4 && Math.abs(y - b.y) < 26);
const WAYS = [["ring", walkAlong(RING, 4, true)], ...Object.entries(ROUTES).map(([name, r]) => [name, walkAlong(r.way, 4)] as const)] as const;

describe("the village", () => {
  it("has a road under everybody who walks, except for the last steps to a door", () => {
    for (const [name, way] of WAYS) {
      const doors = name === "ring" ? [false, false] : ROUTES[name as keyof typeof ROUTES].doors;
      way.forEach((p, i) => { if ((doors[0] && i < 10) || (doors[1] && i > way.length - 11)) return; if (!paved(p.x, p.y, 3)) expect.fail(`${name} leaves the road at ${Math.round(p.x)}, ${Math.round(p.y)}`); });
    }
  });
  it("lets nobody walk through the water: they cross it on bridges", () => {
    let crossed = 0;
    for (const [name, way] of WAYS) for (const p of way) if (wet(p.x, p.y)) { crossed++; if (!onBridge(p.x, p.y)) expect.fail(`${name} is in the water at ${Math.round(p.x)}, ${Math.round(p.y)}`); }
    expect(crossed).toBeGreaterThan(20);
  });
  it("keeps leaders and player on dry, paved ground", () => {
    for (const [who, [x, y]] of Object.entries(PLACES)) { expect(wet(x, y), who).toBe(false); expect(paved(x, y, 12), who).toBe(true); }
    expect(tallAt(750)).toBeGreaterThan(tallAt(420));
  });
});

describe("a stroll", () => {
  const { walk, idle } = townMoves() as Required<ReturnType<typeof townMoves>>;
  it("never lets a foot slide", () => {
    const at = (t: number, side: "near" | "far", ball: boolean) => { const p = sample(walk, t), [foot, lift, heel] = side === "near" ? [p.footN, p.liftN, p.heelN] : [p.footF, p.liftF, p.heelF], [x] = ankleOf(foot, lift, heel, side); return { x: x + turned(ball ? 52 : -20, BONES.sole, heel * RAD)[0], lift, heel }; };
    // Over the whole time that a foot rests, and not only from one moment to the next: small errors would add up to a slide
    for (const side of ["near", "far"] as const) {
      const starts = Array.from({ length: 240 }, (_, i) => (i / 240) * walk.length).filter((t) => at(t, side, true).lift < 0.01);
      expect(starts.length, side).toBeGreaterThan(100);
      let slid = 0, slowest = Infinity, fastest = 0;
      for (const t of starts) {
        const end = t + walk.length / 24; if (end >= walk.length) continue;
        const ball = at(t, side, true).heel >= 0 && at(end, side, true).heel >= 0, now = at(t, side, ball), then = at(end, side, ball);
        if (then.lift >= 0.01 || (!ball && (now.heel > 0 || then.heel > 0))) continue;
        const speed = (now.x - then.x) / (end - t); slowest = Math.min(slowest, speed); fastest = Math.max(fastest, speed); slid++;
      }
      expect(slid, side).toBeGreaterThan(60);
      expect(slowest, side).toBeGreaterThan(walk.speed! * 0.96); expect(fastest, side).toBeLessThan(walk.speed! * 1.04);
    }
  });
  it("goes round without a jolt, and so does standing", () => {
    for (const clip of [walk, idle]) { const a = sample(clip, 0), b = { ...a }, c = sample(clip, clip.length); for (const k of CHANNELS) expect(Math.abs(b[k] - c[k]), k).toBeLessThan(1e-6); }
  });
});
