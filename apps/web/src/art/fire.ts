// Fire, as a field of heat: how hot it is at a place and a moment. Where it is hotter than a limit, the next colour begins.
// The graphics card works it out for every point of a living flame (stage/fire.ts), and here it is worked out once for a
// picture that stands still. Both read the same table, so both burn alike. One unit is a hundred points of the grid of the
// characters, `x` counts from the middle of the feet to the right and `h` from the ground upwards.

/** The table is this wide and high, and repeats in both directions. */
export const SIDE = 128;
const fade = (t: number) => t * t * t * (t * (t * 6 - 15) + 10);
/** Soft hills and valleys without a seam, as many in a row as `cells` says. */
function hills(cells: number, seed: number): Float64Array {
  const out = new Float64Array(SIDE * SIDE), slopes = Array.from({ length: cells * cells }, (_, i) => { const n = Math.sin((i % cells) * 127.1 + Math.floor(i / cells) * 311.7 + seed * 74.7) * 43758.5453, s = (n - Math.floor(n)) * Math.PI * 2; return [Math.cos(s), Math.sin(s)] as const; });
  for (let j = 0; j < SIDE; j++) for (let i = 0; i < SIDE; i++) {
    const x = (i / SIDE) * cells, y = (j / SIDE) * cells, a = Math.floor(x), b = Math.floor(y), u = x - a, v = y - b, at = (p: number, q: number) => { const s = slopes[((b + q) % cells) * cells + ((a + p) % cells)]!; return s[0] * (u - p) + s[1] * (v - q); };
    const top = at(0, 0) + (at(1, 0) - at(0, 0)) * fade(u), low = at(0, 1) + (at(1, 1) - at(0, 1)) * fade(u); out[j * SIDE + i] = top + (low - top) * fade(v);
  }
  return out;
}
let known: Uint8Array | null = null;
/** Two landscapes in the first two of four channels, from 0 to 255 and with 128 as the middle. */
export function table(): Uint8Array {
  if (known) return known;
  const out = new Uint8Array(SIDE * SIDE * 4);
  for (const c of [0, 1]) { const big = hills(8, 3 + c * 5), small = hills(16, 11 + c * 7); for (let i = 0; i < SIDE * SIDE; i++) out[i * 4 + c] = Math.max(0, Math.min(255, Math.round(128 + (big[i]! + small[i]! * 0.35) * 150))); }
  for (let i = 0; i < SIDE * SIDE; i++) out[i * 4 + 3] = 255;
  return (known = out);
}

// ───────────── The fire itself, as in stage/fire.ts ─────────────

const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v)), smooth = (a: number, b: number, v: number) => { const t = clamp((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
/** One place in the table, with everything between its points. */
function hill(x: number, y: number): [number, number] {
  const t = table(), u = (x - Math.floor(x)) * SIDE - 0.5, v = (y - Math.floor(y)) * SIDE - 0.5, i = Math.floor(u), j = Math.floor(v), at = (p: number, q: number, c: number) => t[(((j + q + SIDE) % SIDE) * SIDE + ((i + p + SIDE) % SIDE)) * 4 + c]! / 255 - 0.5;
  const mix = (c: number) => { const a = at(0, 0, c) + (at(1, 0, c) - at(0, 0, c)) * (u - i), b = at(0, 1, c) + (at(1, 1, c) - at(0, 1, c)) * (u - i); return a + (b - a) * (v - j); };
  return [mix(0), mix(1)];
}
const crest = (v: number) => 1 - Math.min(1, Math.sqrt(v * v + 0.0009) * 4);
/** How fast the three layers of the table run upwards. Small things are faster than big ones. */
export const FLOW = [0.1, 0.27, 0.6] as const;
/** Where the next colour begins: the rim, orange, yellow, and the hottest. */
export const LIMITS = [0, 0.1, 0.27, 0.5] as const;
export const FIRE = ["#cc2e1c", "#ff6921", "#ffb038", "#ffe08a"] as const;

/** How hot it is around a body. */
function body(px: number, h: number, t: number, power: number): number {
  const k = clamp(h / (6.5 + 2.5 * power), 0, 1.25), a = hill(px * 0.05 + 0.37, h * 0.04 - t * FLOW[0]), b = hill(px * 0.13 + 0.1 + a[0] * 0.14, h * 0.045 - t * FLOW[1] + a[1] * 0.14), c = hill(px * 0.27 + b[0] * 0.12, h * 0.075 - t * FLOW[2] + b[1] * 0.12);
  const x = px + a[0] * (0.1 + 1.4 * k) + b[0] * (0.15 + 0.9 * k), wide = (0.95 + 1.3 * Math.sin(3.14 * Math.min(1, k * 0.92 + 0.13))) * (1 - 0.66 * smooth(0.4, 1.05, k)) * (0.82 + 0.18 * power), d = 1 - Math.abs(x) / wide;
  return Math.min(d, 0.42 + 0.3 * d) + (crest(b[1]) - 0.58) * (0.3 + 0.8 * k) + (crest(c[1]) - 0.55) * (0.16 + 0.24 * k) + a[1] * 0.4 * k - 0.85 * k ** 3;
}
/** And in the low ring in front of the feet. */
function ring(px: number, h: number, t: number, power: number): number {
  const side = px / (1.75 + 0.15 * power), k = (h + 0.3 * Math.sqrt(Math.max(0, 1 - side * side))) / (0.42 + 0.7 * power) / (0.55 + 0.6 * side * side), b = hill(px * 0.2 + 0.6, h * 0.11 - t * FLOW[1] * 2), c = hill(px * 0.42 + b[0] * 0.15, h * 0.2 - t * FLOW[2] * 2 + b[1] * 0.15);
  return 0.34 * (1 - side ** 4) + (crest(b[1]) - 0.5) * 0.62 + (crest(c[1]) - 0.55) * 0.34 - 0.62 * k - 6 * Math.max(0, -k) - 3 * Math.max(0, Math.abs(side) - 0.92);
}

/** The lines along which `heat` has one value, as the outline of a shape with holes. Places are in units, the path is in points from the middle of the feet. */
function outline(heat: (x: number, h: number) => number, [left, right, low, high]: readonly [number, number, number, number], step: number): (limit: number) => string {
  const cols = Math.round((right - left) / step) + 1, rows = Math.round((high - low) / step) + 1;
  // Nothing burns on the rim of the picture, so every line comes back to where it began
  const grid = Array.from({ length: cols * rows }, (_, n) => { const i = n % cols, j = Math.floor(n / cols); return i && j && i < cols - 1 && j < rows - 1 ? heat(left + i * step, low + j * step) : -9; });
  return (limit) => {
    const from = new Map<number, [next: number, x: number, h: number]>(), v = (i: number, j: number) => grid[j * cols + i]! - limit;
    /** Every edge of the grid has a number: twice its first corner, and one more if it goes up. */
    const cut = (i: number, j: number, upward: number): [number, number, number] => { const a = v(i, j), b = upward ? v(i, j + 1) : v(i + 1, j), q = clamp(a / (a - b), 0.04, 0.96); return [(j * cols + i) * 2 + upward, left + (i + (upward ? 0 : q)) * step, low + (j + (upward ? q : 0)) * step]; };
    for (let j = 0; j < rows - 1; j++) for (let i = 0; i < cols - 1; i++) {
      const c = [v(i, j) > 0, v(i + 1, j) > 0, v(i + 1, j + 1) > 0, v(i, j + 1) > 0], sides = [() => cut(i, j, 0), () => cut(i + 1, j, 1), () => cut(i, j + 1, 0), () => cut(i, j, 1)], ins: number[] = [], outs: number[] = [];
      for (let s = 0; s < 4; s++) { const a = c[s]!, b = c[(s + 1) % 4]!; if (a && !b) outs.push(s); else if (!a && b) ins.push(s); }
      for (const s of outs) { const e = ins.length > 1 ? ins.find((x) => x === (s + 1) % 4) ?? ins[0]! : ins[0]!, [n, x, h] = sides[s]!(); from.set(n, [sides[e]!()[0], x, h]); }
    }
    let d = "";
    while (from.size) {
      const start = from.keys().next().value!, line: [number, number][] = [];
      for (let n = start, one = from.get(n); one; n = one[0], one = from.get(n)) { from.delete(n); line.push([one[1] * 100, one[2] * -100]); }
      const points = thin(line); if (points.length < 4 || size(points) < 90) continue;
      // Round through the middle of every stretch
      const mid = (i: number) => { const [a, b] = points[i % points.length]!, [x, y] = points[(i + 1) % points.length]!; return `${((a + x) / 2).toFixed(1)} ${((b + y) / 2).toFixed(1)}`; };
      d += `M${mid(0)}${points.map((_, i) => { const [x, y] = points[(i + 1) % points.length]!; return `Q${x.toFixed(1)} ${y.toFixed(1)} ${mid(i + 1)}`; }).join("")}Z`;
    }
    return d;
  };
}
const size = (p: readonly [number, number][]) => Math.abs(p.reduce((s, [x, y], i) => { const [a, b] = p[(i + 1) % p.length]!; return s + x * b - a * y; }, 0)) / 2;
/** Without the points that nobody would miss. */
function thin(line: [number, number][], by = 1.1): [number, number][] {
  if (line.length < 5) return line;
  const keep = new Set([0, line.length - 1]), look = (a: number, z: number): void => {
    const [ax, ay] = line[a]!, [zx, zy] = line[z]!, long = Math.hypot(zx - ax, zy - ay); let far = 0, at = -1;
    for (let i = a + 1; i < z; i++) { const [x, y] = line[i]!, d = long < 1e-6 ? Math.hypot(x - ax, y - ay) : Math.abs((zx - ax) * (ay - y) - (ax - x) * (zy - ay)) / long; if (d > far) { far = d; at = i; } }
    if (far > by) { keep.add(at); look(a, at); look(at, z); }
  };
  look(0, line.length - 1);
  return line.filter((_, i) => keep.has(i));
}

/** A moment of the fire for a picture that stands still: one shape for each colour, from the rim to the hottest. */
export interface StillFire { body: readonly string[]; ring: readonly string[] }
let still: StillFire | null = null;
export function stillFire(): StillFire {
  if (still) return still;
  const t = 3.2, power = 0.6, around = outline((x, h) => body(x, h, t, power) - 2.2 * Math.max(0, h - 6.2) ** 2, [-2.44, 2.28, -0.02, 6.98], 0.07), front = outline((x, h) => ring(x, h, t, power), [-2.1, 2.1, -0.4, 1.1], 0.05);
  return (still = { body: LIMITS.map(around), ring: LIMITS.map(front) });
}
