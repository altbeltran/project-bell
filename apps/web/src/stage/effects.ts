import type { Graphics } from "pixi.js";
import type { Element } from "@bell/engine";

// What each element looks like when it strikes. Every effect is a function of time, drawn fresh each frame,
// with the same dark outline as the people it hits, so that it reads on a sunny road as well as in a dark forge.

/** Stronger than on paper, because these colours are seen for a third of a second. */
export const COLOR: Record<Element, number> = { ember: 0xff6a2a, thorn: 0x4fd08a, stone: 0xc99a5c, storm: 0x9a7bff, tide: 0x2fb4ea };
export const INK = 0x2b1628, WHITE = 0xfffaf0;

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
    const puffs = many(heavy ? 11 : 7, (i) => ({ a: (i / (heavy ? 11 : 7)) * Math.PI * 2 + rand(-0.2, 0.2), d: rand(0.55, 1), r: rand(0.75, 1.15) })), size0 = (heavy ? 62 : 40) * at.s;
    const flames = many(heavy ? 10 : 7, () => ({ x: rand(-52, 52), h: rand(70, heavy ? 190 : 130), w: rand(12, 24), late: rand(0, 0.28), sway: rand(-16, 16) }));
    return (g, k) => {
      // The ball of fire: round clouds that swell and then thin out
      const swell = out(Math.min(1, k * 2.2)), left = k < 0.35 ? 1 : 1 - (k - 0.35) / 0.65;
      if (left > 0) for (const [grow, shrink, color] of [[3.5 * at.s, 1, INK], [0, 1, 0xd8431f], [0, 0.76, 0xff8a3d], [0, 0.46, 0xffe9a8]] as const) for (const p of puffs)
        g.circle(at.x + Math.cos(p.a) * p.d * size0 * swell, at.y + Math.sin(p.a) * p.d * size0 * swell * 0.85, Math.max(0, p.r * size0 * 0.62 * swell * shrink * left + grow * left)).fill({ color, alpha: Math.min(1, left * 1.6) });
      for (const [size, color] of [[1.16, INK], [1, 0xd8431f], [0.72, 0xff8a3d], [0.42, 0xffe09a]] as const) for (const f of flames) {
        const t = after(k, f.late);
        if (t > 0 && t < 1) tongue(g, at.x + f.x * at.s, at.feet - t * 34 * at.s, f.w * size * at.s * (1 - t * 0.4), f.h * size * at.s * Math.sin(t * Math.PI) ** 0.7, f.sway * at.s).fill({ color, alpha: (1 - t * t) * (color === INK ? 0.75 : 1) });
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
        g.moveTo(bx - w, by).quadraticCurveTo(mx - w, my, tx, ty).quadraticCurveTo(mx + w, my, bx + w, by).closePath().fill({ color: COLOR.tide, alpha: 0.95 * (1 - k * k) }).stroke({ width: 3 * at.s, color: 0x174a78, alpha: 1 - k, join: "round" });
        g.moveTo(bx, by).quadraticCurveTo(mx, my, tx, ty).stroke({ width: Math.max(1, w * 0.4), color: 0xdff6ff, alpha: 1 - k });
        g.circle(tx + dx * 9 * at.s, ty - 5 * at.s, w * 0.5).fill({ color: 0xdff6ff, alpha: 1 - k }).stroke({ width: 2.5 * at.s, color: 0x174a78, alpha: 1 - k });
      }
    };
  },
  storm: (at, heavy) => {
    let step = -1, bends: number[] = [], forks: { a: number; l: number; b: number[] }[] = [];
    const from = at.x + rand(-60, 60) * at.s;
    return (g, k) => {
      if (Math.floor(k * 7) !== step) { step = Math.floor(k * 7); bends = many(7, () => rand(-26, 26) * at.s); forks = many(heavy ? 7 : 4, () => ({ a: rand(0, Math.PI * 2), l: rand(50, 110), b: many(3, () => rand(-12, 12) * at.s) })); }
      const alpha = 1 - k ** 3;
      for (const [w, color, a] of [[heavy ? 30 : 21, 0x3a1f86, 0.55], [heavy ? 18 : 12, COLOR.storm, 0.95], [heavy ? 8 : 5, 0xfff3b8, 1], [heavy ? 4 : 2.5, 0xffffff, 1]] as const) {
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
        if (t > 0) g.moveTo(at.x + Math.cos(a) * r, y + Math.sin(a) * r * 0.26).ellipse(at.x, y, r, r * 0.26).stroke({ width: 8 * at.s * (1 - t) + 0.5, color: 0x1d5a48, alpha: 0.5 * (1 - t) }).ellipse(at.x, y, r, r * 0.26).stroke({ width: 4.5 * at.s * (1 - t) + 0.5, color: i ? COLOR.thorn : WHITE, alpha: 0.95 * (1 - t) });
      }
      for (const b of blades) {
        const t = after(k, b.late);
        if (t <= 0 || t >= 1) continue;
        const x = at.x + b.way * (-120 + out(t) * 240) * at.s, y = at.y + b.y * at.s + b.tilt * (x - at.x), angle = (b.way > 0 ? 0 : Math.PI) + b.tilt * b.way;
        crescent(g, x, y, b.r * at.s, angle).fill({ color: COLOR.thorn, alpha: 0.95 * Math.sin(t * Math.PI) }).stroke({ width: 3 * at.s, color: 0x1d5a48, alpha: Math.sin(t * Math.PI), join: "round" });
        crescent(g, x, y, b.r * at.s * 0.92, angle, 0.16).fill({ color: WHITE, alpha: Math.sin(t * Math.PI) });
      }
    };
  },
  none: (at, heavy) => {
    // A comic-book burst with a hard edge, which pops up and then closes
    const n = heavy ? 11 : 9, rays = many(n, (i) => ({ a: (i / n) * Math.PI * 2 + rand(-0.12, 0.12), l: rand(0.78, 1.2) }));
    return (g, k) => {
      const r = (heavy ? 118 : 80) * at.s * out(Math.min(1, k * 3)) * (k < 0.5 ? 1 : 1 - ((k - 0.5) / 0.5) ** 2);
      if (r > 1) for (const [size, color] of [[1.14, INK], [1, 0xff9a2e], [0.74, 0xffdf6b], [0.44, WHITE]] as const)
        g.poly(rays.flatMap((q) => { const b = q.a + Math.PI / n, far = r * q.l * size, near = r * 0.52 * size; return [at.x + Math.cos(q.a) * far, at.y + Math.sin(q.a) * far, at.x + Math.cos(b) * near, at.y + Math.sin(b) * near]; })).fill(color);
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
        for (const [w, color, b] of [[20, 0x3a1f86, bends], [13, COLOR.storm, bends], [6, 0xfff3b8, bends2], [3, 0xffffff, bends]] as const) jagged(g, from.x, from.y, from.x + (to.x - from.x) * Math.min(1, k * 1.6), from.y + (to.y - from.y) * Math.min(1, k * 1.6), b).stroke({ width: w * size * 0.8, color, alpha: 1 - k * 0.6, join: "round", cap: "round" });
        return;
      case "tide": {
        const path = (w: number, color: number, alpha: number) => { g.moveTo(...at(Math.max(0, k - 0.55))); for (let i = 1; i <= 10; i++) { const t = Math.max(0, k - 0.55) + (k - Math.max(0, k - 0.55)) * (i / 10), [px, py] = at(t); g.lineTo(px, py + Math.sin(t * 16) * 9 * size); } g.stroke({ width: w * size, color, alpha, join: "round", cap: "round" }); };
        path(27, 0x174a78, 1); path(20, COLOR.tide, 1); path(6, 0xdff6ff, 0.95);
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
        for (let i = 0; i < 3; i++) { const [bx, by] = at(Math.max(0, k - i * 0.13)); crescent(g, bx, by + (i - 1) * 17 * size, 27 * size, way > 0 ? 0 : Math.PI).fill({ color: i === 1 ? WHITE : COLOR.thorn, alpha: 0.95 - i * 0.2 }).stroke({ width: 3 * from.s, color: 0x1d5a48, alpha: 0.95 - i * 0.2, join: "round" }); }
        return;
      case "ember":
        for (let i = 6; i >= 0; i--) { const [tx, ty] = at(Math.max(0, k - i * 0.055)); g.circle(tx, ty + Math.sin(i * 2 + k * 20) * 4, (22.5 - i * 2) * size).fill({ color: INK, alpha: 0.85 - i * 0.1 }); }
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

/**
 * What a shield looks like while it holds: rocks for those who command Earth, paper wards for everybody else.
 */
export function ward(g: Graphics, at: Spot, tall: number, time: number, element: Element | null) {
  const rx = 74 * at.s, stone = element === "stone", n = stone ? 6 : 7;
  g.ellipse(at.x, at.y, rx, tall * 0.6).fill({ color: element ? COLOR[element] : 0x9fd4ff, alpha: 0.13 }).stroke({ width: 3, color: WHITE, alpha: 0.6 + Math.sin(time * 3) * 0.2 });
  for (let i = 0; i < n; i++) {
    const a = time * 1.3 + (i / n) * Math.PI * 2, x = at.x + Math.cos(a) * rx * 1.05, y = at.y + Math.sin(a) * tall * 0.13 + Math.sin(time * 2 + i * 2) * 5 * at.s, near = 0.75 + 0.25 * Math.sin(a), w = 9 * at.s * near * (0.35 + 0.65 * Math.abs(Math.sin(a))), h = 17 * at.s * near;
    if (stone) {
      const r = 14 * at.s * near;
      g.poly([x - r, y + r * 0.3, x - r * 0.5, y - r * 0.9, x + r * 0.5, y - r, x + r, y - r * 0.1, x + r * 0.5, y + r * 0.9, x - r * 0.5, y + r * 0.8]).fill(0xb08a58).stroke({ width: 2.5 * at.s, color: INK, join: "round" }).poly([x - r * 0.4, y - r * 0.7, x + r * 0.4, y - r * 0.8, x + r * 0.7, y - r * 0.1, x, y - r * 0.2]).fill({ color: 0xf0d8a8, alpha: 0.8 });
    } else g.poly([x - w * 0.8, y - h * 1.2, x + w * 0.8, y - h * 1.2, x + w * 0.8, y + h * 1.2, x - w * 0.8, y + h * 1.2]).fill(0xffd75e).stroke({ width: 2.5 * at.s, color: INK, join: "round" })
      // The bell of the village, and a line of writing under it
      .poly([x - w * 0.5, y - h * 0.2, x - w * 0.34, y - h * 0.7, x, y - h * 0.9, x + w * 0.34, y - h * 0.7, x + w * 0.5, y - h * 0.2]).fill(0xc2321f).moveTo(x, y + h * 0.1).lineTo(x, y + h * 0.95).moveTo(x - w * 0.45, y + h * 0.3).lineTo(x + w * 0.45, y + h * 0.3).moveTo(x - w * 0.4, y + h * 0.65).lineTo(x + w * 0.4, y + h * 0.65).stroke({ width: 1.8 * at.s, color: 0xc2321f });
  }
}

/** Dust from under somebody's feet. */
export function dust(at: Spot, wide = 1): Paint {
  const puffs = many(7, (i) => ({ x: (i - 3) * 20 * wide + rand(-6, 6), r: rand(11, 20), up: rand(4, 22) }));
  return (g, k) => { for (const p of puffs) g.circle(at.x + p.x * at.s * (0.55 + 0.6 * out(k)), at.feet - p.up * at.s * out(k), p.r * at.s * (1 - k * 0.6)).fill({ color: 0xf0dcb8, alpha: 0.75 * (1 - k) }); };
}

/** The small pieces that fly off when an element strikes. White, so that a tint gives them their colour. */
export type Shape = "dot" | "flame" | "drop" | "bolt" | "rock" | "leaf";
export const SHAPES: Record<Shape, (g: Graphics) => Graphics> = {
  dot: (g) => g.circle(8, 8, 8).fill(0xffffff),
  flame: (g) => g.moveTo(12, 2).quadraticCurveTo(24, 14, 20, 24).quadraticCurveTo(12, 34, 4, 24).quadraticCurveTo(1, 16, 12, 2).fill(0xffffff).stroke({ width: 3, color: INK, join: "round" }),
  drop: (g) => g.moveTo(10, 2).quadraticCurveTo(20, 16, 18, 22).quadraticCurveTo(10, 32, 2, 22).quadraticCurveTo(0, 16, 10, 2).fill(0xffffff).stroke({ width: 3, color: INK, join: "round" }),
  bolt: (g) => g.poly([14, 2, 3, 18, 11, 18, 6, 34, 22, 13, 13, 13, 19, 2]).fill(0xffffff).stroke({ width: 3, color: INK, join: "round" }),
  rock: (g) => g.poly([3, 14, 8, 3, 21, 2, 28, 12, 22, 24, 8, 23]).fill(0xffffff).stroke({ width: 3, color: INK, join: "round" }),
  leaf: (g) => g.moveTo(2, 12).quadraticCurveTo(14, -4, 32, 12).quadraticCurveTo(16, 24, 2, 12).fill(0xffffff).stroke({ width: 3, color: INK, join: "round" }),
};
export const DEBRIS: Record<Element, Shape> = { ember: "flame", tide: "drop", storm: "bolt", stone: "rock", thorn: "leaf" };
