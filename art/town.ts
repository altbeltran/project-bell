import { Scene } from "./brush.ts";
import type { Mood } from "./brush.ts";

// Buildings seen from above, as if from a hill outside the walls. Everything stands on real ground plans, so houses can be turned
// to any side. Positions are where something touches the ground in the picture.

type Pt = readonly [number, number];
/** How much of the ground's depth, and of anything's height, is left when looking down on it. */
const DEEP = 0.56, HIGH = 0.83;
const n = (x: number) => String(Math.round(x * 10) / 10), p = ([x, y]: Pt) => `${n(x)} ${n(y)}`;
/** Whole numbers are enough for hundreds of tiles and stones, and keep the file small. */
const r = ([x, y]: Pt) => `${Math.round(x)} ${Math.round(y)}`;
const mid = (a: Pt, b: Pt, t: number): Pt => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
const poly = (pts: readonly Pt[]) => `M${pts.map(p).join("L")}Z`;

/** One storey: walls, and the roof above them. */
export interface Storey {
  /** Width and depth. A round storey has a radius instead. */
  w?: number; d?: number; r?: number;
  h: number;
  roof: string;
  /** Height of its roof. */
  rise: number;
  eave?: number;
  lift?: number;
}
export interface House {
  turn?: number;
  storeys: readonly Storey[];
  wall?: string; wood?: string;
  noren?: string;
  lit?: number;
  /** Length of the ridge as a share of the width. */
  ridge?: number;
  /** Height of the stone footing. */
  footing?: number;
  /** Closed: shutters instead of windows. */
  shut?: boolean;
  /** Paper lanterns under the front eaves, this many. */
  lanterns?: number;
  /** Enlarges the whole building. */
  size?: number;
  crest?: string;
}

const ROUND = 10;
const rect = (w: number, d: number): Pt[] => [[-w / 2, d / 2], [w / 2, d / 2], [w / 2, -d / 2], [-w / 2, -d / 2]];
const ring = (r: number, k = ROUND): Pt[] => Array.from({ length: k }, (_, i): Pt => { const a = Math.PI / 2 + Math.PI / k - (i / k) * Math.PI * 2; return [Math.cos(a) * r, Math.sin(a) * r]; });
const planOf = (s: Storey, grow = 0): Pt[] => (s.r ? ring(s.r + grow) : rect(s.w! + grow * 2, s.d! + grow * 2));

export class Town extends Scene {
  constructor(seed: number, mood: Mood) { super(seed, mood); }

  /** Turns a plan and sets it down. */
  private lay(plan: readonly Pt[], x: number, y: number, turn: number): Pt[] {
    const a = (turn * Math.PI) / 180, c = Math.cos(a), s = Math.sin(a);
    return plan.map(([u, v]): Pt => [x + u * c - v * s, y + (u * s + v * c) * DEEP]);
  }
  /** The colour of a surface that looks towards (nx, ny). The sun stands to the right. */
  private light(color: string, a: Pt, b: Pt): string {
    const dx = b[0] - a[0], dy = (b[1] - a[1]) / DEEP, k = Math.hypot(dx, dy) || 1, l = (-dy / k) * 0.8 + (dx / k) * 0.25;
    return l > 0.4 ? this.lit(color, (l - 0.4) * 0.6) : l < 0.24 ? this.shade(color, Math.min(0.42, (0.24 - l) * 0.55)) : color;
  }
  /** The shadow of something as high as `h`, falling to the left. */
  shadowOf(pts: readonly Pt[], h: number, strength = 0.3): this {
    const all = [...pts, ...pts.map(([x, y]): Pt => [x - h * 0.62, y + h * 0.1])].sort((a, b) => a[0] - b[0] || a[1] - b[1]);
    const half = (list: readonly Pt[]) => { const out: Pt[] = []; for (const q of list) { while (out.length > 1 && (out.at(-1)![0] - out.at(-2)![0]) * (q[1] - out.at(-2)![1]) - (out.at(-1)![1] - out.at(-2)![1]) * (q[0] - out.at(-2)![0]) <= 0) out.pop(); out.push(q); } return out.slice(0, -1); };
    return this.path(poly([...half(all), ...half([...all].reverse())]), this.mood.shadow, strength);
  }

  // ───────────── Walls ─────────────

  private wall(a: Pt, b: Pt, z0: number, z1: number, o: { wall: string; wood: string; lit: number; noren?: string | undefined; shut: boolean }): this {
    const at = (t: number, z: number): Pt => { const q = mid(a, b, t); return [q[0], q[1] - z * HIGH]; }, long = Math.hypot(b[0] - a[0], (b[1] - a[1]) / DEEP), h = z1 - z0;
    const quad = (t0: number, t1: number, y0: number, y1: number) => `M${r(at(t0, y0))}L${r(at(t1, y0))}L${r(at(t1, y1))}L${r(at(t0, y1))}Z`;
    this.obj(quad(0, 1, z0, z1), this.light(o.wall, a, b), [], 2.6);
    this.path(quad(0, 1, z1 - h * 0.26, z1), this.mood.shadow, 0.26).path(quad(0, 1, z0, z0 + Math.min(6, h * 0.16)), this.light(o.wood, a, b));
    const bays = Math.max(1, Math.round(long / 34)), door = o.noren ? Math.floor(bays / 2) : -1, wide = 1 / bays;
    let glow = "", paper = "", bars = "", open = "", cloth = "", posts = "";
    for (let i = 0; i < bays; i++) {
      const t0 = (i + 0.17) * wide, t1 = (i + 0.83) * wide, y0 = z0 + h * 0.26, y1 = z0 + h * 0.74;
      if (i) posts += `M${r(at(i * wide, z0))}L${r(at(i * wide, z1))}`;
      if (i === door) {
        open += quad(t0, t1, z0, z0 + h * 0.76);
        for (let k = 0; k < 3; k++) { const u = t0 + ((t1 - t0) * k) / 3; cloth += quad(u + 0.006, u + (t1 - t0) / 3 - 0.006, z0 + h * 0.42, z0 + h * 0.78); }
        continue;
      }
      if (this.random() < o.lit) glow += quad(t0, t1, y0, y1); else paper += quad(t0, t1, y0, y1);
      bars += `${quad(t0, t1, y0, y1)}M${r(at((t0 + t1) / 2, y0))}L${r(at((t0 + t1) / 2, y1))}M${r(at(t0, (y0 + y1) / 2))}L${r(at(t1, (y0 + y1) / 2))}`;
    }
    if (glow) this.path(glow, o.shut ? "#8f6a4c" : "#ffcf6e");
    if (paper) this.path(paper, o.shut ? "#7d5a42" : this.light("#fff1d2", a, b));
    if (open) this.path(open, "#3a1c2c").path(cloth, o.noren!);
    return this.line(bars, 1.7, this.shade(o.wood, 0.25)).line(posts, 3, this.light(o.wood, a, b)).line(`M${p(at(0, z1 - 2))}L${p(at(1, z1 - 2))}`, 3.4, this.light(o.wood, a, b));
  }

  // ───────────── Roofs ─────────────

  /** One slope of a tiled roof, from the eaves (a to b) up to the ridge or the next wall (d to c). It is left out when it faces away. */
  private slope(a: Pt, b: Pt, c: Pt, d: Pt, z0: number, z1: number, color: string, lift: number): this {
    const at = (t: number, s: number): Pt => { const q = mid(mid(a, b, t), mid(d, c, t), s); return [q[0], q[1] - (z0 + (z1 - z0) * s ** 1.5 + lift * Math.abs(2 * t - 1) ** 2.6 * (1 - s) ** 2) * HIGH]; };
    const flat = [at(0, 0), at(1, 0), at(1, 1), at(0, 1)], area = flat.reduce((sum, q, i) => { const e = flat[(i + 1) % 4]!; return sum + q[0] * e[1] - e[0] * q[1]; }, 0);
    if (area > -30) return this;
    const steps = [0, 0.14, 0.32, 0.5, 0.68, 0.86, 1], eave = steps.map((t) => at(t, 0)), up = [0.25, 0.5, 0.75, 1], tone = this.light(color, a, b), thick = 5;
    if (b[0] > a[0]) this.obj(`M${eave.map(p).join("L")}L${[...eave].reverse().map(([x, y]) => p([x, y + thick])).join("L")}Z`, this.shade(color, 0.6), [], 2.4);
    this.obj(`M${eave.map(p).join("L")}L${up.map((s) => p(at(1, s))).join("L")}L${[...up].reverse().map((s) => p(at(0, s))).join("L")}Z`, tone, [], 2.6);
    const long = Math.hypot(b[0] - a[0], (b[1] - a[1]) / DEEP), k = Math.max(3, Math.round(long / 11));
    this.line(Array.from({ length: k - 1 }, (_, i) => { const t = (i + 1) / k; return `M${r(at(t, 0.02))}Q${r(at(t, 0.55))} ${r(at(t, 0.97))}`; }).join(""), 1.5, this.shade(tone, 0.42), 0.8);
    // The rows of the tiles, a band of light where the slope is steepest, and the round ends of the tiles
    if (this.away < 0.05 && long > 60) this.line([0.2, 0.4, 0.6].map((s) => `M${r(at(0, s))}L${r(at(0.14, s))}Q${r(at(0.5, s))} ${r(at(0.86, s))}L${r(at(1, s))}`).join(""), 1.3, this.shade(tone, 0.4), 0.45);
    this.path(`M${steps.map((t) => p(at(t, 0.62))).join("L")}L${[...steps].reverse().map((t) => p(at(t, 0.8))).join("L")}Z`, this.lit(tone, 0.4), 0.32);
    return this.line(`M${eave.map(([x, y]) => p([x, y + 1])).join("L")}`, 2.6, this.lit(tone, 0.34));
  }
  private roofOver(low: readonly Pt[], high: readonly Pt[], z0: number, z1: number, color: string, lift: number): this {
    const k = low.length, order = low.map((_, i) => i).sort((i, j) => low[i]![1] + low[(i + 1) % k]![1] - low[j]![1] - low[(j + 1) % k]![1]);
    for (const i of order) { const j = (i + 1) % k; this.slope(low[i]!, low[j]!, high[j]!, high[i]!, z0, z1, color, lift); }
    // Caps along the hips
    let hips = "";
    if (k === 4) for (let i = 0; i < k; i++) { const a = low[i]!, b = high[i]!; if (a[1] < Math.min(...low.map((q) => q[1])) + 1) continue; const s = (t: number): Pt => { const q = mid(a, b, t); return [q[0], q[1] - (z0 + (z1 - z0) * t ** 1.5 + lift * (1 - t) ** 2) * HIGH]; }; hips += `M${p(s(0))}Q${p(s(0.5))} ${p(s(1))}`; }
    return hips ? this.line(hips, 5.5).line(hips, 3, this.lit(color, 0.2)) : this;
  }

  // ───────────── Whole buildings ─────────────

  building(x: number, y: number, o: House): this {
    const k = o.size ?? 1, storeys = o.storeys.map((s): Storey => ({ ...s, ...(s.r ? { r: s.r * k } : { w: s.w! * k, d: s.d! * k }), h: s.h * k, rise: s.rise * k, eave: (s.eave ?? 14) * k, lift: (s.lift ?? 7) * k }));
    const turn = o.turn ?? 0, first = storeys[0]!, look = { wall: o.wall ?? "#fbe9c6", wood: o.wood ?? "#7a4a30", lit: o.lit ?? 0.5, shut: o.shut ?? false };
    let z = o.footing ?? 5;
    const total = storeys.reduce((sum, s) => sum + s.h + s.rise, z), foot = this.lay(planOf(first, 7), x, y, turn);
    this.shadowOf(foot, total * 0.8);
    this.eachWall(foot, (a, b) => this.obj(`M${p(a)}L${p(b)}L${p([b[0], b[1] - z * HIGH])}L${p([a[0], a[1] - z * HIGH])}Z`, this.light("#b9ad9c", a, b), [], 2.2));
    this.path(poly(foot.map(([fx, fy]): Pt => [fx, fy - z * HIGH])), "#d8ccb8");
    storeys.forEach((s, i) => {
      const walls = this.lay(planOf(s), x, y, turn), above = storeys[i + 1], eave = s.eave!;
      this.eachWall(walls, (a, b) => this.wall(a, b, z, z + s.h, { ...look, noren: i === 0 && Math.abs(b[0] - a[0]) > Math.abs(b[1] - a[1]) ? o.noren : undefined }));
      z += s.h;
      const low = this.lay(planOf(s, eave), x, y, turn), rw = s.r ? 0 : s.w! * (o.ridge ?? 0.5), high = this.lay(above ? planOf(above, 1) : s.r ? ring(2) : rect(rw, 0.1), x, y, turn);
      this.roofOver(low, high, z - 5, z + s.rise, s.roof, s.lift!);
      // The storey above throws its shadow on this roof
      if (above) { const top = this.lay(planOf(above, 1), x, y, turn), out = this.lay(planOf(above, above.eave! * 0.9), x - 4, y + 3, turn); this.eachWall(top.map((_, i) => i).map((i) => top[i]!), (a, b) => { const i = top.indexOf(a), j = top.indexOf(b), c = out[i]!, d = out[j]!; this.path(`M${r([a[0], a[1] - (z + s.rise) * HIGH])}L${r([b[0], b[1] - (z + s.rise) * HIGH])}L${r([d[0], d[1] - (z + s.rise * 0.45) * HIGH])}L${r([c[0], c[1] - (z + s.rise * 0.45) * HIGH])}Z`, this.mood.shadow, 0.24); }); }
      if (i === 0 && o.lanterns) { const [a, b] = low as [Pt, Pt], hang = z - 5; for (let k = 0; k < o.lanterns; k++) { const q = mid(a, b, (k + 0.5) / o.lanterns); this.lantern(q[0], q[1] - hang * HIGH + 13, 6.4 * Math.sqrt(o.size ?? 1), "#f0602f", 0.4); } }
      z += s.rise;
      if (!above) this.crown(high, z, s, o.crest ?? "#e9b04a");
    });
    return this;
  }
  private eachWall(pts: readonly Pt[], draw: (a: Pt, b: Pt) => void): this {
    pts.map((a, i) => [a, pts[(i + 1) % pts.length]!] as const).filter(([a, b]) => b[0] > a[0] + 0.5).sort((q, e) => q[0][1] + q[1][1] - e[0][1] - e[1][1]).forEach(([a, b]) => draw(a, b));
    return this;
  }
  /** What sits on top: a ridge with raised ends, or a golden ball. */
  private crown(high: readonly Pt[], z: number, s: Storey, color: string): this {
    const up = ([x, y]: Pt, more = 0): Pt => [x, y - (z + more) * HIGH];
    if (s.r) { const [x, y] = up(high.reduce((a, b): Pt => [a[0] + b[0], a[1] + b[1]], [0, 0]).map((v) => v / high.length) as unknown as Pt); return this.line(`M${n(x)} ${n(y + 4)}V${n(y - 20)}`, 5).line(`M${n(x)} ${n(y + 4)}V${n(y - 20)}`, 2.4, color).obj(`M${n(x - 6)} ${n(y - 8)}a6 6 0 1 1 12 0a6 6 0 1 1 -12 0Z`, color, [], 2).obj(`M${n(x - 4)} ${n(y - 19)}a4 4 0 1 1 8 0a4 4 0 1 1 -8 0Z`, color, [], 2); }
    const a = up(high[0]!), b = up(high[1]!), d = `M${p([a[0] - 5, a[1] - 8])}Q${p([a[0] - 1, a[1] - 1])} ${p(mid(a, b, 0.12))}L${p(mid(a, b, 0.88))}Q${p([b[0] + 1, b[1] - 1])} ${p([b[0] + 5, b[1] - 8])}`;
    return this.line(d, 9).line(d, 5, this.lit(s.roof, 0.24)).line(`M${p(mid(a, b, 0.1))}L${p(mid(a, b, 0.9))}`, 1.6, "#fff0c4", 0.7);
  }
  /** A small townhouse, one of many. */
  hut(x: number, y: number, roof: string, turn = 0, size = 1, floors = 1): this {
    const w = 78 * size, d = 54 * size;
    return this.building(x, y, { turn, noren: this.random() < 0.5 ? "#3f6f9a" : "#c4492d", lit: 0.35, storeys: floors > 1 ? [{ w, d, h: 28 * size, roof, rise: 11 * size, eave: 10 }, { w: w * 0.72, d: d * 0.7, h: 20 * size, roof, rise: 24 * size, eave: 10, lift: 5 }] : [{ w, d, h: 28 * size, roof, rise: 27 * size, eave: 11, lift: 5 }] });
  }

  // ───────────── Walls around the town ─────────────

  /** A stone wall with a tiled top, from point to point, left to right. */
  rampart(points: readonly Pt[], h: number, stone: string, tiles: string): this {
    for (let i = 0; i + 1 < points.length; i++) {
      const a = points[i]!, b = points[i + 1]!, at = (t: number, z: number): Pt => { const q = mid(a, b, t); return [q[0], q[1] - z * HIGH]; }, long = Math.hypot(b[0] - a[0], b[1] - a[1]), tone = this.light(stone, a, b);
      this.obj(`M${p(at(0, 0))}L${p(at(1, 0))}L${p(at(1, h))}L${p(at(0, h))}Z`, tone, [], 2.6);
      let joints = "";
      const rows = Math.max(2, Math.round(h / 14));
      for (let i = 1; i < rows; i++) joints += `M${r(at(0, (h * i) / rows))}L${r(at(1, (h * i) / rows))}`;
      for (let i = 0; i < rows; i++) for (let u = (i % 2 ? 0.5 : 1) * 30; u < long; u += 30) joints += `M${r(at(u / long, (h * i) / rows))}L${r(at(u / long, (h * (i + 1)) / rows))}`;
      this.line(joints, 1.5, this.shade(tone, 0.4), 0.7).path(`M${p(at(0, h * 0.72))}L${p(at(1, h * 0.72))}L${p(at(1, h))}L${p(at(0, h))}Z`, this.mood.shadow, 0.28);
      const low = (t: number): Pt => { const q = at(t, h - 2); return [q[0], q[1] + 5]; }, top = (t: number) => at(t, h + 13), roof = this.light(tiles, a, b);
      this.obj(`M${p(low(0))}L${p(low(1))}L${p(top(1))}L${p(top(0))}Z`, roof, [], 2.6);
      const k = Math.round(long / 12);
      this.line(Array.from({ length: k }, (_, j) => `M${r(low((j + 0.5) / k))}L${r(top((j + 0.5) / k))}`).join(""), 1.5, this.shade(roof, 0.4), 0.8).line(`M${p(top(0))}L${p(top(1))}`, 5).line(`M${p(top(0))}L${p(top(1))}`, 2.8, this.lit(roof, 0.4));
    }
    return this;
  }

  // ───────────── The arena ─────────────

  /** A round arena, open to the sky, with sand in the middle. */
  arena(x: number, y: number, r: number, roof: string, cloth: string, flags = true): this {
    const k = 22, wallHigh = r * 0.27, crest = wallHigh + r * 0.12, circle = (q: number) => this.lay(ring(q, k), x, y, 0), outer = circle(r), eave = circle(r + 11), ridge = circle(r * 0.88), inner = circle(r * 0.74);
    const oval = (q: number, z = 0) => `M${n(x - q)} ${n(y - z * HIGH)}a${n(q)} ${n(q * DEEP)} 0 1 0 ${n(q * 2)} 0a${n(q)} ${n(q * DEEP)} 0 1 0 ${n(-q * 2)} 0Z`;
    this.shadowOf(outer, crest * 1.5).path(oval(r + 16), "#cfc2ac");
    this.obj(oval(r * 0.76, 4), "#f2d9a0", [[`M${n(x - r)} ${n(y - r * 0.5)}H${n(x - r * 0.1)}Q${n(x - r * 0.3)} ${n(y)} ${n(x - r * 0.1)} ${n(y + r)}H${n(x - r)}Z`, this.shade("#f2d9a0", 0.22)]], 2);
    for (const [q, w, c] of [[0.52, 5, "#fff6dc"], [0.46, 2, "#b98a52"], [0.2, 2, "#b98a52"]] as const) this.line(oval(r * q, 4), w, c, 0.9);
    this.bellMark(x, y - 2, r * 0.1, "#c9653a");
    // The far side, seen from within: rows of benches under the roof
    const far = inner.map((_, i) => i).filter((i) => inner[(i + 1) % k]![0] < inner[i]![0] - 0.5);
    for (const i of far) {
      const a = inner[(i + 1) % k]!, b = inner[i]!, face = (z0: number, z1: number) => `M${p([a[0], a[1] - z0 * HIGH])}L${p([b[0], b[1] - z0 * HIGH])}L${p([b[0], b[1] - z1 * HIGH])}L${p([a[0], a[1] - z1 * HIGH])}Z`;
      this.obj(face(4, wallHigh), "#8a5438", [], 1.6).path(face(wallHigh * 0.45, wallHigh * 0.62), "#c98d55").path(face(wallHigh * 0.8, wallHigh), "#3a1c2c", 0.55);
      if (i % 2) this.path(face(6, wallHigh * 0.42), cloth);
    }
    for (const i of far) { const j = (i + 1) % k; this.slope(inner[j]!, inner[i]!, ridge[i]!, ridge[j]!, wallHigh - 3, crest, roof, 0); }
    // The near side, seen from outside
    this.eachWall(outer, (a, b) => this.wall(a, b, 3, wallHigh, { wall: "#fbe9c6", wood: "#8a4a30", lit: 0.7, shut: false }));
    eave.map((_, i) => i).filter((i) => eave[(i + 1) % k]![0] > eave[i]![0] - 2).sort((i, j) => eave[i]![1] - eave[j]![1]).forEach((i) => { const j = (i + 1) % k; this.slope(eave[i]!, eave[j]!, ridge[j]!, ridge[i]!, wallHigh - 4, crest, roof, 0); });
    const cap = `M${ridge.map(([u, v]) => p([u, v - crest * HIGH])).join("L")}Z`;
    this.line(cap, 7).line(cap, 4, this.lit(roof, 0.3));
    // Flags around the ridge, or only their poles
    for (let i = 0; i < k; i += 2) { const [u, v] = ridge[i]!, t = v - crest * HIGH; this.line(`M${n(u)} ${n(t)}v${n(-r * 0.16)}`, 3); if (flags) this.path(`M${n(u)} ${n(t - r * 0.16)}l${n(-r * 0.1)} ${n(r * 0.03)}l${n(r * 0.1)} ${n(r * 0.04)}Z`, i % 4 ? cloth : "#f2b33d"); }
    return this;
  }

  // ───────────── Things of Kagaribi ─────────────

  /** Kilns that climb a slope, each heated by the one below. */
  climbingKiln(x: number, y: number, count: number, dx: number, dy: number, size: number): this {
    const brick = "#c06a45";
    this.path(`M${n(x - size)} ${n(y + size * 0.3)}L${n(x + dx * count)} ${n(y + dy * count - size * 0.2)}L${n(x + dx * count + size)} ${n(y + dy * count + size * 0.3)}L${n(x + size * 1.3)} ${n(y + size * 0.62)}Z`, this.mood.shadow, 0.3);
    for (let i = count - 1; i >= 0; i--) {
      const s = size * (1 - i * 0.03), cx = x + dx * i, base = y + dy * i, dome = `M${n(cx - s)} ${n(base)}Q${n(cx - s * 1.02)} ${n(base - s * 1.1)} ${n(cx)} ${n(base - s * 1.12)}Q${n(cx + s * 1.02)} ${n(base - s * 1.1)} ${n(cx + s)} ${n(base)}Q${n(cx)} ${n(base + s * 0.42)} ${n(cx - s)} ${n(base)}Z`;
      this.obj(dome, brick, [[`M${n(cx - s)} ${n(base + s)}V${n(base - s * 1.2)}H${n(cx - s * 0.3)}Q${n(cx - s * 0.7)} ${n(base - s * 0.4)} ${n(cx - s * 0.2)} ${n(base + s)}Z`, this.shade(brick, 0.32)], [`M${n(cx + s * 0.2)} ${n(base - s * 1.1)}Q${n(cx + s * 0.9)} ${n(base - s * 0.9)} ${n(cx + s * 0.9)} ${n(base)}H${n(cx + s * 1.1)}V${n(base - s * 1.2)}Z`, this.lit(brick, 0.4)]], 2.8);
      this.line([0.3, 0.55, 0.8].map((t) => `M${n(cx - s * (1.02 - t * 0.25))} ${n(base - s * t)}Q${n(cx)} ${n(base - s * t + s * 0.3)} ${n(cx + s * (1.02 - t * 0.25))} ${n(base - s * t)}`).join(""), 1.6, this.shade(brick, 0.45), 0.6);
      const door = (k: number) => `M${n(cx - s * 0.3 * k)} ${n(base + s * 0.17)}V${n(base - s * 0.3 * k)}Q${n(cx)} ${n(base - s * 0.78 * k)} ${n(cx + s * 0.3 * k)} ${n(base - s * 0.3 * k)}V${n(base + s * 0.17)}Z`;
      this.obj(door(1.25), this.shade(brick, 0.3), [], 2).path(door(0.95), "#5a1c1c").path(door(0.8), "#ff8a2c").path(door(0.45), "#ffe08a").glow(cx, base - s * 0.1, s * 1.1, "#ff9a3c", 0.5);
    }
    return this;
  }
  /** The bell that the whole village hears, hanging in an open tower. */
  belfry(x: number, y: number, s: number, roof: string): this {
    const legs = this.lay(rect(s, s), x, y, 14), top = s * 1.5, low = this.lay(rect(s * 1.5, s * 1.5), x, y, 14), foot = this.lay(rect(s * 1.5, s * 1.5), x, y, 14);
    this.shadowOf(foot, top);
    this.eachWall(foot, (a, b) => this.obj(`M${p(a)}L${p(b)}L${p([b[0], b[1] - 16])}L${p([a[0], a[1] - 16])}Z`, this.light("#b9ad9c", a, b), [], 2.2)).path(poly(foot.map(([u, v]): Pt => [u, v - 16])), "#e2d8c6");
    const post = (i: number) => { const [u, v] = legs[i]!; this.line(`M${n(u)} ${n(v - 14)}V${n(v - top * HIGH)}`, 11).line(`M${n(u)} ${n(v - 14)}V${n(v - top * HIGH)}`, 6.5, "#c4492d"); };
    post(2); post(3);
    this.bell(x, y - s * 0.3, s * 0.42);
    post(0); post(1);
    return this.roofOver(low, this.lay(rect(2, 0.1), x, y, 14), top - 4, top + s * 0.62, roof, 9).crown([[x, y]], top + s * 0.62, { r: 1, h: 0, rise: 0, roof }, "#e9b04a");
  }
  /** A market stall under a striped awning. */
  stall(x: number, y: number, w: number, color: string, goods: readonly string[]): this {
    const h = w * 0.72;
    this.path(`M${n(x - w * 0.9)} ${n(y)}h${n(w * 1.4)}l${n(-w * 0.1)} ${n(w * 0.16)}h${n(-w * 1.4)}Z`, this.mood.shadow, 0.28).line(`M${n(x - w * 0.46)} ${n(y)}v${n(-h)}M${n(x + w * 0.46)} ${n(y)}v${n(-h)}`, 5).line(`M${n(x - w * 0.46)} ${n(y)}v${n(-h)}M${n(x + w * 0.46)} ${n(y)}v${n(-h)}`, 2.6, "#a5683f");
    this.box(x - w * 0.5, y - w * 0.3, w, w * 0.34, "#a5683f", 2.4);
    goods.forEach((c, i) => this.oval(x - w * 0.38 + (i / Math.max(1, goods.length - 1)) * w * 0.76, y - w * 0.36, w * 0.09, w * 0.08, c));
    const top = (t: number): Pt => [x + (t - 0.5) * w * 1.08, y - h - w * 0.16], low = (t: number): Pt => [x + (t - 0.5) * w * 1.3, y - h + w * 0.2];
    this.obj(`M${p(top(0))}L${p(top(1))}L${p(low(1))}L${p(low(0))}Z`, color, [], 2.6);
    for (let i = 1; i < 6; i += 2) this.path(`M${p(top(i / 6))}L${p(top((i + 1) / 6))}L${p(low((i + 1) / 6))}L${p(low(i / 6))}Z`, "#fff3d8");
    return this.line(`M${p(low(0))}L${p(low(1))}`, 2.4);
  }
  /** Poles and planks around something that is still being built. */
  scaffold(x: number, y: number, w: number, h: number): this {
    const d = [0, 1, 2, 3].map((i) => `M${n(x - w / 2 + (w * i) / 3)} ${n(y + (i % 2 ? 5 : 0))}v${n(-h)}`).join("") + [0.34, 0.68].map((t) => `M${n(x - w * 0.55)} ${n(y - h * t)}h${n(w * 1.1)}`).join("") + `M${n(x - w / 2)} ${n(y - h * 0.34)}L${n(x - w / 6)} ${n(y - h * 0.68)}M${n(x + w / 6)} ${n(y - h * 0.68)}L${n(x + w / 2)} ${n(y - h * 0.34)}`;
    return this.line(d, 7).line(d, 4, "#d9a45c");
  }
  /** Paved streets. All kerbs come first, so that crossings stay open. */
  streets(ways: readonly (readonly [d: string, width: number])[], color: string): this {
    for (const [d, w] of ways) this.line(d, w + 9, this.shade(color, 0.36));
    for (const [d, w] of ways) this.line(d, w, color);
    for (const [d, w] of ways) this.line(d, w * 0.44, this.lit(color, 0.4), 0.45);
    return this;
  }
  /** A small gable on the front of a roof, with the bell of Kagaribi on it. */
  dormer(x: number, y: number, w: number, roof: string, mark = "#f2b33d"): this {
    const h = w * 0.52, d = `M${n(x - w * 0.62)} ${n(y + 2)}Q${n(x - w * 0.22)} ${n(y - h * 0.3)} ${n(x)} ${n(y - h)}Q${n(x + w * 0.22)} ${n(y - h * 0.3)} ${n(x + w * 0.62)} ${n(y + 2)}`;
    return this.obj(`${d}L${n(x + w * 0.4)} ${n(y + w * 0.08)}H${n(x - w * 0.4)}Z`, "#fbe9c6", [[`M${n(x - w)} ${n(y - h)}H${n(x - w * 0.12)}V${n(y + 20)}H${n(x - w)}Z`, this.shade("#fbe9c6", 0.24)]], 2.4).line(d, 13).line(d, 8.5, roof).line(d, 2.4, this.lit(roof, 0.5)).bellMark(x, y - h * 0.2, w * 0.12, mark);
  }
  /** The skull and antlers of something large, over the door of the hunters. */
  trophy(x: number, y: number, s: number): this {
    for (const k of [-1, 1]) { const d = `M${n(x + k * s * 0.25)} ${n(y - s * 0.3)}Q${n(x + k * s * 1.1)} ${n(y - s * 0.5)} ${n(x + k * s * 1.15)} ${n(y - s * 1.5)}M${n(x + k * s * 0.85)} ${n(y - s * 0.72)}Q${n(x + k * s * 1.5)} ${n(y - s * 0.8)} ${n(x + k * s * 1.65)} ${n(y - s * 1.2)}M${n(x + k * s * 0.6)} ${n(y - s * 0.5)}Q${n(x + k * s * 0.66)} ${n(y - s)} ${n(x + k * s * 0.55)} ${n(y - s * 1.25)}`; this.line(d, s * 0.34).line(d, s * 0.2, "#f4e3c0"); }
    return this.obj(`M${n(x - s * 0.55)} ${n(y - s * 0.4)}Q${n(x)} ${n(y - s * 0.85)} ${n(x + s * 0.55)} ${n(y - s * 0.4)}Q${n(x + s * 0.5)} ${n(y + s * 0.1)} ${n(x + s * 0.26)} ${n(y + s * 0.3)}L${n(x + s * 0.18)} ${n(y + s * 0.8)}H${n(x - s * 0.18)}L${n(x - s * 0.26)} ${n(y + s * 0.3)}Q${n(x - s * 0.5)} ${n(y + s * 0.1)} ${n(x - s * 0.55)} ${n(y - s * 0.4)}Z`, "#fff1d2", [[`M${n(x - s)} ${n(y - s)}H${n(x - s * 0.1)}V${n(y + s)}H${n(x - s)}Z`, this.shade("#fff1d2", 0.24)]], 2.6)
      .path(`M${n(x - s * 0.4)} ${n(y - s * 0.22)}l${n(s * 0.3)} ${n(s * 0.12)}l${n(-s * 0.18)} ${n(s * 0.16)}ZM${n(x + s * 0.4)} ${n(y - s * 0.22)}l${n(-s * 0.3)} ${n(s * 0.12)}l${n(s * 0.18)} ${n(s * 0.16)}Z`, "#3a1c2c").line(`M${n(x - s * 0.06)} ${n(y + s * 0.5)}v${n(s * 0.14)}M${n(x + s * 0.06)} ${n(y + s * 0.5)}v${n(s * 0.14)}`, 2);
  }
  /** A round well with a little roof. */
  well(x: number, y: number, s: number, roof: string): this {
    return this.path(`M${n(x - s * 1.3)} ${n(y)}a${n(s)} ${n(s * 0.4)} 0 1 0 ${n(s * 2)} 0Z`, this.mood.shadow, 0.3).obj(`M${n(x - s * 0.7)} ${n(y - s * 0.5)}V${n(y)}Q${n(x)} ${n(y + s * 0.5)} ${n(x + s * 0.7)} ${n(y)}V${n(y - s * 0.5)}Z`, "#b9ad9c", [], 2.2).oval(x, y - s * 0.5, s * 0.7, s * 0.3, "#3a4a6c").line(`M${n(x - s * 0.62)} ${n(y - s * 0.4)}v${n(-s * 1.1)}M${n(x + s * 0.62)} ${n(y - s * 0.4)}v${n(-s * 1.1)}`, 4).line(`M${n(x - s * 0.62)} ${n(y - s * 0.4)}v${n(-s * 1.1)}M${n(x + s * 0.62)} ${n(y - s * 0.4)}v${n(-s * 1.1)}`, 2, "#a5683f").obj(`M${n(x - s)} ${n(y - s * 1.3)}L${n(x - s * 0.4)} ${n(y - s * 2)}H${n(x + s * 0.4)}L${n(x + s)} ${n(y - s * 1.3)}Z`, roof, [], 2.2);
  }
}
