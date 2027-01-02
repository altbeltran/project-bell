import type { Element } from "@bell/engine";

// How effects are drawn: like the frames of a film, one after another, in flat tones. The outline is added afterwards
// around whatever is there, holes included, so nothing here has to care about it. It runs in a worker, away from the fight.

export type Ink = OffscreenCanvasRenderingContext2D | CanvasRenderingContext2D;
export type P = readonly [number, number];
export interface Tones { ink: string; deep: string; base: string; light: string; core: string }
export const TONES: Record<Element | "none", Tones> = {
  ember: { ink: "#3b1016", deep: "#cf3320", base: "#ff6f2c", light: "#ffb83f", core: "#fff4c9" },
  tide: { ink: "#143a66", deep: "#1f7cc8", base: "#40b9ef", light: "#a5e8fb", core: "#ffffff" },
  storm: { ink: "#2c1a6b", deep: "#6d49e3", base: "#a98dff", light: "#ffef96", core: "#ffffff" },
  stone: { ink: "#33231a", deep: "#83684a", base: "#b89868", light: "#e4cd9f", core: "#fff5dc" },
  thorn: { ink: "#14483b", deep: "#2f9f76", base: "#63d79c", light: "#c3f6d2", core: "#ffffff" },
  none: { ink: "#2b1628", deep: "#e8702a", base: "#ffab2e", light: "#ffe07a", core: "#fffaf0" },
};

/** One effect: its frames, and the space they need around the point they are placed by. */
export interface Book {
  /** Left, top, width and height, as seen from that point. A fighter is 240 tall. */
  box: readonly [x: number, y: number, w: number, h: number];
  frames: number;
  /** Frames a second. Twelve to fifteen look drawn, more look like a computer. */
  fps: number;
  loop?: boolean;
  /** Width of the outline. */
  line?: number;
  /** What lies under the drawing without an outline, such as the tint of clear water. */
  veil?(c: Ink, k: number, t: Tones, frame: number): void;
  /** `k` runs from 0 to 1, or once around if the book is a loop. */
  draw(c: Ink, k: number, t: Tones, frame: number): void;
}

/** Always the same numbers for the same seed, so that a shape keeps its character from frame to frame. */
export function dice(seed: number): (from?: number, to?: number) => number {
  let a = seed * 7919 + 17;
  return (from = 0, to = 1) => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return from + (((t ^ (t >>> 14)) >>> 0) / 4294967296) * (to - from);
  };
}
export const TAU = Math.PI * 2;
export const out = (t: number) => 1 - (1 - Math.min(1, Math.max(0, t))) ** 3;
export const into = (t: number) => Math.min(1, Math.max(0, t)) ** 2;
export const mix = (a: number, b: number, t: number) => a + (b - a) * t;
/** 0 before `from`, 1 after `to`. */
export const part = (k: number, from: number, to = 1) => Math.min(1, Math.max(0, (k - from) / (to - from)));
export const times = <T>(n: number, make: (i: number) => T): T[] => Array.from({ length: n }, (_, i) => make(i));
export const polar = (a: number, r: number, x = 0, y = 0): P => [x + Math.cos(a) * r, y + Math.sin(a) * r];

/** A soft closed shape through all points. */
export function blob(points: readonly P[], path = new Path2D()): Path2D {
  const n = points.length, at = (i: number) => points[(i + n) % n]!;
  path.moveTo(...at(0));
  for (let i = 0; i < n; i++) {
    const [a, b, c, d] = [at(i - 1), at(i), at(i + 1), at(i + 2)];
    path.bezierCurveTo(b[0] + (c[0] - a[0]) / 6, b[1] + (c[1] - a[1]) / 6, c[0] - (d[0] - b[0]) / 6, c[1] - (d[1] - b[1]) / 6, c[0], c[1]);
  }
  path.closePath();
  return path;
}
/** A shape with hard corners. */
export function shard(points: readonly P[], path = new Path2D()): Path2D {
  points.forEach((p, i) => (i ? path.lineTo(...p) : path.moveTo(...p)));
  path.closePath();
  return path;
}
/** A stroke of the brush along a curve. `width` says how wide it is on the way from 0 to 1. */
export function stroke(points: readonly P[], width: (t: number) => number, path = new Path2D(), steps = 5): Path2D {
  const n = points.length, at = (i: number) => points[Math.max(0, Math.min(n - 1, i))]!, left: P[] = [], right: P[] = [];
  for (let i = 0; i < n - 1; i++) for (let s = i ? 1 : 0; s <= steps; s++) {
    const t = s / steps, [a, b, c, d] = [at(i - 1), at(i), at(i + 1), at(i + 2)];
    const on = (q: 0 | 1) => 0.5 * (2 * b[q] + (c[q] - a[q]) * t + (2 * a[q] - 5 * b[q] + 4 * c[q] - d[q]) * t * t + (3 * b[q] - a[q] - 3 * c[q] + d[q]) * t ** 3);
    const to = (q: 0 | 1) => 0.5 * (c[q] - a[q] + 2 * (2 * a[q] - 5 * b[q] + 4 * c[q] - d[q]) * t + 3 * (3 * b[q] - a[q] - 3 * c[q] + d[q]) * t * t);
    const dx = to(0), dy = to(1), l = Math.hypot(dx, dy) || 1, w = width((i + t) / (n - 1)) / 2, x = on(0), y = on(1);
    left.push([x - (dy / l) * w, y + (dx / l) * w]); right.push([x + (dy / l) * w, y - (dx / l) * w]);
  }
  return shard([...left, ...right.reverse()], path);
}
/** Thin at both ends. `belly` is where it is widest. */
export const taper = (w: number, belly = 0.5) => (t: number) => w * Math.sin(Math.PI * (t < belly ? (t / belly) * 0.5 : 0.5 + ((t - belly) / (1 - belly)) * 0.5)) ** 0.8;
/** Wide where it starts, with a point at the end. */
export const tail = (w: number) => (t: number) => w * (1 - t) ** 0.85;

/** A tongue of fire: a round foot and a tip that curls to one side. */
export function tongue(x: number, y: number, w: number, h: number, lean: number, path = new Path2D()): Path2D {
  path.moveTo(x - w * 0.5, y);
  path.bezierCurveTo(x - w * 0.95, y - h * 0.34, x - w * 0.2 + lean * 0.1, y - h * 0.52, x + lean, y - h);
  path.bezierCurveTo(x + lean * 0.45 + w * 0.12, y - h * 0.66, x + w * 0.98, y - h * 0.42, x + w * 0.5, y);
  path.quadraticCurveTo(x, y + w * 0.42, x - w * 0.5, y);
  path.closePath();
  return path;
}
/** The same, pointing away from the middle at any angle. */
export function lick(angle: number, near: number, far: number, w: number, curl: number, x = 0, y = 0, path = new Path2D()): Path2D {
  const [bx, by] = polar(angle, near, x, y), [mx, my] = polar(angle + curl * 0.35, (near + far) / 2, x, y), [tx, ty] = polar(angle + curl, far, x, y);
  return stroke([[bx, by], [mx, my], [tx, ty]], (t) => w * (t < 0.25 ? 0.7 + t * 1.2 : 1 - ((t - 0.25) / 0.75) ** 1.3), path);
}
/** A blade of light or air, bent around the origin. */
export function crescent(r: number, thick: number, from: number, to: number, x = 0, y = 0, path = new Path2D(), belly = 0.5): Path2D {
  return stroke(times(9, (i) => polar(mix(from, to, i / 8), r, x, y)), taper(thick, belly), path, 4);
}
/** A flash with long and short points and hollow sides. */
export function star(n: number, r: number, inner: number, roll: (a?: number, b?: number) => number, x = 0, y = 0, turn = 0, flat = 1, path = new Path2D()): Path2D {
  const tips = times(n, (i) => polar(turn + (i / n) * TAU + roll(-0.1, 0.1), r * (i % 2 ? roll(0.55, 0.75) : roll(0.85, 1.12)))), dips = times(n, (i) => polar(turn + ((i + 0.5) / n) * TAU, r * inner));
  const put = ([a, b]: P): P => [x + a, y + b * flat];
  path.moveTo(...put(tips[0]!));
  tips.forEach((_, i) => { const [dx, dy] = put(dips[i]!), [tx, ty] = put(tips[(i + 1) % n]!); path.quadraticCurveTo(dx, dy, tx, ty); });
  path.closePath();
  return path;
}
/** Lightning from one place to another: hard corners, thinner and thinner. */
export function bolt(from: P, to: P, w: number, roll: (a?: number, b?: number) => number, wild = 0.16, corners = 6, path = new Path2D()): { path: Path2D; at: P[] } {
  const [dx, dy] = [to[0] - from[0], to[1] - from[1]], l = Math.hypot(dx, dy) || 1, at = times(corners + 1, (i): P => {
    const t = i / corners, off = i && i < corners ? (i % 2 ? 1 : -1) * roll(0.35, 1) * wild * l : 0;
    return [from[0] + dx * t - (dy / l) * off, from[1] + dy * t + (dx / l) * off];
  });
  const side = (s: number) => at.map(([x, y], i): P => { const t = i / corners, q = (w * (i === corners ? 0 : 1 - t * 0.6) * s) / 2; return [x - (dy / l) * q, y + (dx / l) * q]; });
  return { path: shard([...side(1), ...side(-1).reverse()], path), at };
}
/** Water drops, sparks and other small round things. */
export function drops(c: Ink, color: string, list: readonly (readonly [x: number, y: number, r: number])[]) {
  c.fillStyle = color; c.beginPath();
  for (const [x, y, r] of list) if (r > 0.4) { c.moveTo(x + r, y); c.arc(x, y, r, 0, TAU); }
  c.fill();
}
export function fill(c: Ink, color: string, ...paths: Path2D[]) { c.fillStyle = color; for (const p of paths) c.fill(p); }
/** Only where something has been drawn already: shadows and lights that never leave their shape. */
export function inside(c: Ink, draw: () => void) { c.save(); c.globalCompositeOperation = "source-atop"; draw(); c.restore(); }
/** Takes away what is there. The outline follows the hole. */
export function hole(c: Ink, ...paths: Path2D[]) { c.save(); c.globalCompositeOperation = "destination-out"; for (const p of paths) c.fill(p); c.restore(); }
/** A stone with a lit side and a dark one. */
export function rock(c: Ink, t: Tones, x: number, y: number, r: number, turn: number, seed: number) {
  if (r < 1) return;
  const roll = dice(seed), n = 7, points = times(n, (i) => polar(turn + (i / n) * TAU, r * roll(0.78, 1.14), x, y));
  fill(c, t.base, shard(points));
  // The light always comes from above on the left, however the stone turns
  const lit = [...points].sort((a, b) => a[0] + a[1] - b[0] - b[1]);
  c.save(); c.clip(shard(points));
  fill(c, t.light, shard([lit[0]!, polar(-2.2, r * 1.6, x, y), polar(-0.6, r * 1.5, x, y), [x + r * 0.28, y - r * 0.3], [x - r * 0.25, y + r * 0.12], polar(2.7, r * 1.5, x, y)]));
  fill(c, t.deep, shard([[x + r * 0.28, y - r * 0.3], polar(-0.2, r * 1.6, x, y), polar(1.2, r * 1.7, x, y), polar(2.2, r * 1.5, x, y), [x - r * 0.05, y + r * 0.45]]));
  c.restore();
}
