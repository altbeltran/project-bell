import type { Graphics } from "pixi.js";
import type { Element } from "@bell/engine";
import { ELEMENT_COLOR } from "../art/palette.ts";

// What each element looks like when it strikes. Every effect is a function of time, drawn fresh each frame.

export const COLOR = Object.fromEntries(Object.entries(ELEMENT_COLOR).map(([e, hex]) => [e, parseInt(hex.slice(1), 16)])) as Record<Element, number>;
const INK = 0x1b1226, WHITE = 0xfffaf0;

/** `k` runs from 0 to 1. */
export type Paint = (g: Graphics, k: number) => void;
export interface Spot {
  x: number;
  y: number;
  /** The ground under this place. */
  feet: number;
  /** Stage scale, so that effects fit the figures. */
  s: number;
}

const rand = (a: number, b: number) => a + Math.random() * (b - a);
const many = <T>(n: number, make: (i: number) => T): T[] => Array.from({ length: n }, (_, i) => make(i));
const out = (t: number) => 1 - (1 - t) ** 3;
const after = (k: number, start: number) => Math.max(0, (k - start) / (1 - start));

function tongue(g: Graphics, x: number, y: number, w: number, h: number, sway: number) {
  return g.moveTo(x - w, y).quadraticCurveTo(x - w * 1.25, y - h * 0.5, x + sway, y - h).quadraticCurveTo(x + w * 1.25, y - h * 0.45, x + w, y).quadraticCurveTo(x, y + w * 0.7, x - w, y).closePath();
}
function jagged(g: Graphics, ax: number, ay: number, bx: number, by: number, bends: readonly number[]) {
  g.moveTo(ax, ay);
  bends.forEach((b, i) => { const t = (i + 1) / (bends.length + 1); g.lineTo(ax + (bx - ax) * t + b, ay + (by - ay) * t + b * 0.4); });
  return g.lineTo(bx, by);
}
/** A blade of air: a thin crescent that points along `angle`. */
function crescent(g: Graphics, x: number, y: number, r: number, angle: number, thin = 0.35) {
  const p = (a: number, q: number): [number, number] => [x + Math.cos(angle + a) * q, y + Math.sin(angle + a) * q];
  const [a1, a2] = p(-1.15, r), [b1, b2] = p(1.15, r), [c1, c2] = p(0, r * 1.75), [d1, d2] = p(0, r * (1.75 - thin * 2));
  return g.moveTo(a1, a2).quadraticCurveTo(c1, c2, b1, b2).quadraticCurveTo(d1, d2, a1, a2).closePath();
}

const HIT: Record<Element | "none", (at: Spot, heavy: boolean) => Paint> = {
  ember: (at, heavy) => {
    const flames = many(heavy ? 10 : 7, () => ({ x: rand(-52, 52), h: rand(70, heavy ? 190 : 130), w: rand(12, 24), late: rand(0, 0.28), sway: rand(-16, 16) }));
    return (g, k) => {
      for (const [size, color] of [[1, 0xd8431f], [0.72, 0xff8a3d], [0.42, 0xffe09a]] as const) for (const f of flames) {
        const t = after(k, f.late);
        if (t > 0 && t < 1) tongue(g, at.x + f.x * at.s, at.feet - t * 34 * at.s, f.w * size * at.s * (1 - t * 0.4), f.h * size * at.s * Math.sin(t * Math.PI) ** 0.7, f.sway * at.s).fill({ color, alpha: 1 - t * t });
      }
    };
  },
  tide: (at, heavy) => {
    const jets = many(heavy ? 13 : 9, (i) => ({ a: -Math.PI * (0.1 + (0.8 * i) / (heavy ? 12 : 8)) + rand(-0.08, 0.08), l: rand(90, heavy ? 190 : 140), w: rand(9, 17) }));
    return (g, k) => {
      const t = out(k);
      for (let i = 0; i < 3; i++) g.ellipse(at.x, at.feet, (30 + t * 110 - i * 24) * at.s, (8 + t * 22 - i * 5) * at.s).stroke({ width: 5 * (1 - k) + 0.5, color: i % 2 ? 0xdff6ff : COLOR.tide, alpha: 1 - k });
      for (const j of jets) {
        const l = j.l * at.s * t, w = j.w * at.s * (1 - k * 0.7), dx = Math.cos(j.a), dy = Math.sin(j.a), drop = 130 * k * k * at.s;
        const bx = at.x + dx * 14 * at.s, by = at.feet, tx = at.x + dx * l, ty = by + dy * l + drop, mx = at.x + dx * l * 0.45, my = by + dy * l * 0.85;
        g.moveTo(bx - w, by).quadraticCurveTo(mx - w, my, tx, ty).quadraticCurveTo(mx + w, my, bx + w, by).closePath().fill({ color: COLOR.tide, alpha: 0.85 * (1 - k * k) });
        g.moveTo(bx, by).quadraticCurveTo(mx, my, tx, ty).stroke({ width: Math.max(1, w * 0.4), color: 0xdff6ff, alpha: 1 - k });
        g.circle(tx + dx * 9 * at.s, ty - 5 * at.s, w * 0.45).fill({ color: 0xdff6ff, alpha: 1 - k });
      }
    };
  },
  storm: (at, heavy) => {
    let step = -1, bends: number[] = [], forks: { a: number; l: number; b: number[] }[] = [];
    const from = at.x + rand(-60, 60) * at.s;
    return (g, k) => {
      if (Math.floor(k * 7) !== step) { step = Math.floor(k * 7); bends = many(7, () => rand(-26, 26) * at.s); forks = many(heavy ? 7 : 4, () => ({ a: rand(0, Math.PI * 2), l: rand(50, 110), b: many(3, () => rand(-12, 12) * at.s) })); }
      const alpha = 1 - k ** 3;
      for (const [w, color, a] of [[heavy ? 26 : 18, COLOR.storm, 0.35], [heavy ? 12 : 8, 0xd9ccff, 0.9], [heavy ? 5 : 3, 0xffffff, 1]] as const) {
        jagged(g, from, -30, at.x, at.y, bends).stroke({ width: w * (1 - k * 0.6), color, alpha: a * alpha, join: "round", cap: "round" });
        for (const f of forks) jagged(g, at.x, at.y, at.x + Math.cos(f.a) * f.l * at.s, at.y + Math.sin(f.a) * f.l * at.s, f.b).stroke({ width: w * 0.32 * (1 - k * 0.6), color, alpha: a * alpha, join: "round", cap: "round" });
      }
      g.ellipse(at.x, at.feet, 90 * at.s * out(k), 16 * at.s * out(k)).stroke({ width: 3, color: COLOR.storm, alpha });
    };
  },
  stone: (at, heavy) => {
    const spikes = many(heavy ? 7 : 5, (i) => ({ x: (i - (heavy ? 3 : 2)) * 27 + rand(-7, 7), h: rand(70, heavy ? 170 : 120), w: rand(13, 22), lean: rand(-14, 14), late: Math.abs(i - (heavy ? 3 : 2)) * 0.05 }));
    const shards = many(heavy ? 14 : 9, () => ({ vx: rand(-260, 260), vy: rand(-560, -240), r: rand(5, 13), spin: rand(-9, 9), sides: many(5, () => rand(0.7, 1.15)) }));
    const cracks = many(6, (i) => ({ a: (i / 6) * Math.PI * 2 + rand(-0.3, 0.3), b: many(2, () => rand(-8, 8) * at.s) }));
    return (g, k) => {
      for (const c of cracks) jagged(g, at.x, at.feet, at.x + Math.cos(c.a) * 120 * at.s * out(k), at.feet + Math.sin(c.a) * 22 * at.s * out(k), c.b).stroke({ width: 5 * at.s * (1 - k) + 0.5, color: INK, alpha: 1 - k });
      for (const p of spikes) {
        const t = after(k, p.late), up = t < 0.25 ? out(t / 0.25) : 1 - ((t - 0.25) / 0.75) ** 2, h = p.h * at.s * up, w = p.w * at.s, x = at.x + p.x * at.s, tip = x + p.lean * at.s;
        if (t <= 0 || h < 1) continue;
        g.poly([x - w, at.feet + 5, tip, at.feet - h, x + w, at.feet + 5]).fill(0x9a835f).stroke({ width: 3 * at.s, color: INK, join: "round" });
        g.poly([x + w * 0.1, at.feet + 5, tip, at.feet - h, x + w, at.feet + 5]).fill({ color: 0xe6d3b0, alpha: 0.7 });
      }
      const t = k * 0.75;
      for (const p of shards) {
        const x = at.x + p.vx * t * at.s, y = Math.min(at.feet, at.feet - 20 * at.s + (p.vy * t + 850 * t * t) * at.s);
        g.poly(p.sides.flatMap((r, i) => { const a = p.spin * t + (i / 5) * Math.PI * 2; return [x + Math.cos(a) * p.r * r * at.s, y + Math.sin(a) * p.r * r * at.s]; })).fill({ color: COLOR.stone, alpha: 1 - k ** 3 }).stroke({ width: 2, color: INK, alpha: 1 - k ** 3 });
      }
    };
  },
  thorn: (at, heavy) => {
    const blades = many(heavy ? 8 : 5, (i) => ({ y: rand(-85, 85), late: i * 0.075, r: rand(26, heavy ? 58 : 42), tilt: rand(-0.35, 0.35), way: i % 2 ? 1 : -1 }));
    return (g, k) => {
      for (let i = 0; i < 3; i++) {
        // A whirl that climbs around the target
        const t = after(k, i * 0.12), a = t * 9 + i * 2, y = at.feet - t * 190 * at.s - i * 18 * at.s, r = (34 + t * 52) * at.s;
        if (t > 0) g.moveTo(at.x + Math.cos(a) * r, y + Math.sin(a) * r * 0.26).ellipse(at.x, y, r, r * 0.26).stroke({ width: 4 * (1 - t) + 0.5, color: i ? COLOR.thorn : WHITE, alpha: 0.75 * (1 - t) });
      }
      for (const b of blades) {
        const t = after(k, b.late);
        if (t <= 0 || t >= 1) continue;
        const x = at.x + b.way * (-120 + out(t) * 240) * at.s, y = at.y + b.y * at.s + b.tilt * (x - at.x), angle = (b.way > 0 ? 0 : Math.PI) + b.tilt * b.way;
        crescent(g, x, y, b.r * at.s, angle).fill({ color: COLOR.thorn, alpha: 0.9 * Math.sin(t * Math.PI) });
        crescent(g, x, y, b.r * at.s * 0.92, angle, 0.16).fill({ color: WHITE, alpha: Math.sin(t * Math.PI) });
      }
    };
  },
  none: (at, heavy) => {
    const n = heavy ? 11 : 8, rays = many(n, (i) => ({ a: (i / n) * Math.PI * 2 + rand(-0.15, 0.15), l: rand(0.7, 1.2) }));
    return (g, k) => {
      const r = (heavy ? 112 : 74) * at.s * out(k);
      for (const [size, color] of [[1, 0xffb45c], [0.62, WHITE]] as const) {
        g.poly(rays.flatMap((q, i) => { const b = q.a + Math.PI / n, far = r * q.l * size, near = r * 0.34 * size * (1 - k); return i >= 0 ? [at.x + Math.cos(q.a) * far, at.y + Math.sin(q.a) * far, at.x + Math.cos(b) * near, at.y + Math.sin(b) * near] : []; })).fill({ color, alpha: (1 - k) ** 1.4 });
      }
    };
  },
};
export const hitEffect = (element: Element | null, at: Spot, heavy: boolean): Paint => HIT[element ?? "none"](at, heavy);

/** A seal opens on the ground under whoever is casting. */
export function castEffect(element: Element | null, at: Spot): Paint {
  const color = element ? COLOR[element] : 0xe2a740;
  return (g, k) => {
    const open = out(Math.min(1, k * 1.8)), fade = k < 0.6 ? 1 : 1 - (k - 0.6) / 0.4, rx = 86 * at.s * open, ry = rx * 0.27, point = (a: number, q: number): [number, number] => [at.x + Math.cos(a) * rx * q, at.feet + Math.sin(a) * ry * q];
    for (let i = 3; i > 0; i--) g.poly([at.x - rx * 0.8, at.feet, at.x - rx * 0.62, at.feet - 90 * i * at.s * open, at.x + rx * 0.62, at.feet - 90 * i * at.s * open, at.x + rx * 0.8, at.feet]).fill({ color, alpha: 0.055 * fade });
    g.ellipse(at.x, at.feet, rx, ry).fill({ color, alpha: 0.16 * fade }).stroke({ width: 3.5, color, alpha: fade });
    g.ellipse(at.x, at.feet, rx * 0.74, ry * 0.74).stroke({ width: 2, color: WHITE, alpha: 0.8 * fade });
    for (let i = 0; i < 10; i++) { const a = k * 2.4 + (i / 10) * Math.PI * 2; g.moveTo(...point(a, 0.78)).lineTo(...point(a, 0.96)).stroke({ width: 3, color: WHITE, alpha: 0.8 * fade }); }
    for (let i = 0; i < 5; i++) { const a = -k * 1.8 + (i / 5) * Math.PI * 2; g.moveTo(...point(a, 0.72)).lineTo(...point(a + Math.PI * 0.8, 0.72)).stroke({ width: 1.6, color, alpha: fade }); }
  };
}

/** What travels from the one who casts to the one who is struck. */
export function flight(element: Element | null, from: Spot, to: Spot, heavy: boolean): Paint {
  const size = (heavy ? 1.55 : 1) * from.s, bends = many(6, () => rand(-24, 24) * from.s), bends2 = many(6, () => rand(-24, 24) * from.s);
  const at = (t: number): [number, number] => [from.x + (to.x - from.x) * t, from.y + (to.y - from.y) * t - Math.sin(t * Math.PI) * 30 * from.s];
  const way = Math.sign(to.x - from.x) || 1;
  return (g, k) => {
    const [x, y] = at(k);
    switch (element) {
      case "storm":
        for (const [w, color, b] of [[14, COLOR.storm, bends], [7, 0xd9ccff, bends2], [3, 0xffffff, bends]] as const) jagged(g, from.x, from.y, from.x + (to.x - from.x) * Math.min(1, k * 1.6), from.y + (to.y - from.y) * Math.min(1, k * 1.6), b).stroke({ width: w * size * 0.8, color, alpha: 1 - k * 0.6, join: "round", cap: "round" });
        return;
      case "tide": {
        const path = (w: number, color: number, alpha: number) => { g.moveTo(...at(Math.max(0, k - 0.55))); for (let i = 1; i <= 10; i++) { const t = Math.max(0, k - 0.55) + (k - Math.max(0, k - 0.55)) * (i / 10), [px, py] = at(t); g.lineTo(px, py + Math.sin(t * 16) * 9 * size); } g.stroke({ width: w * size, color, alpha, join: "round", cap: "round" }); };
        path(24, 0x2a7f9e, 0.8); path(16, COLOR.tide, 1); path(6, 0xdff6ff, 0.95);
        g.circle(x, y + Math.sin(k * 16) * 9 * size, 14 * size).fill(COLOR.tide).circle(x + 3 * way, y - 4 * size + Math.sin(k * 16) * 9 * size, 6 * size).fill(0xdff6ff);
        return;
      }
      case "stone": {
        const spin = k * 9;
        g.poly(many(7, (i) => { const a = spin + (i / 7) * Math.PI * 2, r = (i % 2 ? 24 : 19) * size; return [x + Math.cos(a) * r, y + Math.sin(a) * r]; }).flat()).fill(0x9a835f).stroke({ width: 3, color: INK });
        g.poly(many(4, (i) => { const a = spin + (i / 7) * Math.PI * 2, r = (i % 2 ? 19 : 14) * size; return [x + Math.cos(a) * r, y + Math.sin(a) * r]; }).flat()).fill({ color: 0xe6d3b0, alpha: 0.7 });
        return;
      }
      case "thorn":
        for (let i = 0; i < 3; i++) { const [bx, by] = at(Math.max(0, k - i * 0.13)); crescent(g, bx, by + (i - 1) * 17 * size, 27 * size, way > 0 ? 0 : Math.PI).fill({ color: i === 1 ? WHITE : COLOR.thorn, alpha: 0.95 - i * 0.2 }); }
        return;
      case "ember":
        for (let i = 6; i >= 0; i--) { const [tx, ty] = at(Math.max(0, k - i * 0.055)); g.circle(tx, ty + Math.sin(i * 2 + k * 20) * 4, (19 - i * 2) * size).fill({ color: i > 3 ? 0xd8431f : 0xff7a3d, alpha: 0.85 - i * 0.1 }); }
        g.circle(x, y, 13 * size).fill(0xffd27a).circle(x + 3 * way, y - 2, 7 * size).fill(0xfff6da);
        return;
      default:
        g.circle(x, y, 18 * size).fill({ color: 0xe2a740, alpha: 0.3 }).circle(x, y, 10 * size).fill(0xf3e9d5).circle(x, y, 5 * size).fill(WHITE);
    }
  };
}

/** Lines of speed behind somebody who closes the distance in one step. */
export function rush(from: Spot, to: Spot, color: number): Paint {
  const lines = many(8, () => ({ y: rand(-95, 80), a: rand(0, 0.3), w: rand(2, 6) }));
  return (g, k) => {
    for (const l of lines) {
      const head = Math.min(1, k * 1.7 + l.a), tail = Math.max(0, k * 1.5 - 0.35 + l.a * 0.5), y = from.y + l.y * from.s;
      if (tail < head) g.moveTo(from.x + (to.x - from.x) * tail, y).lineTo(from.x + (to.x - from.x) * head, y).stroke({ width: l.w * (1 - k) + 0.5, color: l.w > 4 ? color : WHITE, alpha: 0.75 * (1 - k), cap: "round" });
    }
  };
}
