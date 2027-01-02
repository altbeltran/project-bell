import { Town } from "./town.ts";
import { dark, mix } from "./brush.ts";
import { walkAlong } from "../apps/web/src/art/kagaribi.ts";

// What lies and grows between the houses: water, roads, bridges, gardens, and everything that people have put down somewhere.

type Pt = readonly [number, number];
const n = (x: number) => String(Math.round(x * 10) / 10), r = (x: number) => String(Math.round(x));

/** A round line through all points. With `closed` it comes back to the first one. */
export function curve(pts: readonly Pt[], closed = false): string {
  const at = (i: number): Pt => (closed ? pts[(i + pts.length) % pts.length]! : pts[Math.max(0, Math.min(pts.length - 1, i))]!), last = closed ? pts.length : pts.length - 1;
  let d = `M${n(pts[0]![0])} ${n(pts[0]![1])}`;
  for (let i = 0; i < last; i++) { const [a, b, c, e] = [at(i - 1), at(i), at(i + 1), at(i + 2)]; d += `C${n(b[0] + (c[0] - a[0]) / 6)} ${n(b[1] + (c[1] - a[1]) / 6)} ${n(c[0] - (e[0] - b[0]) / 6)} ${n(c[1] - (e[1] - b[1]) / 6)} ${n(c[0])} ${n(c[1])}`; }
  return d + (closed ? "Z" : "");
}
export interface Way { points: readonly Pt[]; width: number; closed?: true }

export class Ground extends Town {
  /** Something that stands upright casts its shadow to the left and a little towards the viewer. */
  private fall(x: number, y: number, w: number, h: number, strength = 0.26): this { return this.path(`M${n(x - w / 2)} ${n(y)}l${n(-h * 0.6)} ${n(h * 0.1)}h${n(w)}L${n(x + w / 2)} ${n(y)}Z`, this.mood.shadow, strength); }

  /** Roads with kerbs and worn stones. All kerbs come first, so that crossings stay open. */
  roads(ways: readonly Way[], color: string): this {
    const lines = ways.map((w) => [curve(w.points, w.closed), w.width] as const);
    for (const [d, w] of lines) this.line(d, w + 11, mix("#6f8a3c", this.mood.shadow, 0.2), 0.55);
    for (const [d, w] of lines) this.line(d, w + 5, this.shade(color, 0.34));
    for (const [d, w] of lines) this.line(d, w, color);
    for (const [d, w] of lines) this.line(d, w * 0.5, this.lit(color, 0.5), 0.4);
    let deep = "", pale = "";
    for (const { points, width, closed } of ways) for (const q of walkAlong(points, 15, closed)) for (let i = 0; i < 2; i++) {
      const k = this.random(-0.44, 0.44) * width, s = this.random(3.4, 7.4), x = q.x - q.dy * k + this.random(-6, 6), y = q.y + q.dx * k + this.random(-3, 3), stone = `M${r(x)} ${r(y)}q${n(s * 0.2)} ${n(-s * 0.55)} ${n(s)} ${n(-s * 0.5)}t${n(s * 0.9)} ${n(s * 0.55)}q${n(-s * 0.3)} ${n(s * 0.5)} ${n(-s)} ${n(s * 0.45)}t${n(-s * 0.9)} ${n(-s * 0.5)}Z`;
      if (this.random() < 0.5) deep += stone; else pale += stone;
    }
    return this.path(deep, this.shade(color, 0.26), 0.55).path(pale, this.lit(color, 0.75), 0.75);
  }
  /** A round place of flagstones, laid in rings. */
  plaza(x: number, y: number, rx: number, ry: number, color: string, mark = ""): this {
    const oval = (k: number) => `M${n(x - rx * k)} ${n(y)}a${n(rx * k)} ${n(ry * k)} 0 1 0 ${n(rx * k * 2)} 0a${n(rx * k)} ${n(ry * k)} 0 1 0 ${n(-rx * k * 2)} 0Z`;
    this.path(oval(1.06), this.shade(color, 0.4)).path(oval(1), color);
    let joints = [0.78, 0.54, 0.3].map(oval).join("");
    [[1, 0.78, 22], [0.78, 0.54, 16], [0.54, 0.3, 11]].forEach(([a, b, k], j) => { for (let i = 0; i < k!; i++) { const t = ((i + j * 0.4) / k!) * Math.PI * 2, c = Math.cos(t), v = Math.sin(t); joints += `M${r(x + c * rx * a!)} ${r(y + v * ry * a!)}L${r(x + c * rx * b!)} ${r(y + v * ry * b!)}`; } });
    this.line(joints, 1.5, this.shade(color, 0.36), 0.6).path(`M${n(x)} ${n(y - ry)}a${n(rx)} ${n(ry)} 0 0 1 0 ${n(ry * 2)}q${n(rx * 0.5)} ${n(-ry)} 0 ${n(-ry * 2)}Z`, this.lit(color, 0.6), 0.4);
    return mark ? this.bellMark(x, y, ry * 0.34, mark) : this;
  }

  // ───────────── Water ─────────────

  /** A canal between two edges of stone. The points say how wide it is. */
  canal(points: readonly (readonly [number, number, number])[]): this {
    const side = (k: number, more: number): Pt[] => points.map(([x, y, w]) => [x + k * (w / 2 + more), y]), strip = (a: number, b: number, from: -1 | 1, to: -1 | 1) => { const back = curve([...side(to, b)].reverse()); return `${curve(side(from, a))}L${back.slice(1)}Z`; };
    this.path(strip(13, 13, -1, 1), this.shade("#8aa04a", 0.3), 0.6).obj(strip(8, 8, -1, 1), "#d3c6ad", [], 2.4);
    let joints = "";
    for (const k of [-1, 1] as const) for (const q of walkAlong(side(k, 4), 17)) joints += `M${r(q.x - 6)} ${r(q.y)}h11`;
    this.line(joints, 1.6, this.shade("#d3c6ad", 0.42), 0.8);
    this.path(strip(0, 0, -1, 1), this.linear([[0, "#8fdbe0"], [0.4, "#4fb6c9"], [1, "#2c86ad"]]));
    // The bank to the right stands in its own shadow, and the sky lies on the water beside it
    const ribbon = (a: number, b: number) => { const l = points.map(([x, y, w]): Pt => [x + w * a, y]), m = points.map(([x, y, w]): Pt => [x + w * b, y]); return `${curve(l)}L${curve([...m].reverse()).slice(1)}Z`; };
    this.path(ribbon(0.3, 0.5), "#1f5f8c", 0.5).path(ribbon(-0.5, -0.38), "#ffffff", 0.35).path(ribbon(-0.12, 0.08), "#c9f4f0", 0.24);
    let shine = "", deep = "";
    for (const [i, q] of walkAlong(points.map(([x, y]): Pt => [x, y]), 13).entries()) { const w = 36 + (q.y - 256) * 0.045, x = q.x + this.random(-0.34, 0.24) * w, l = this.random(5, 13), d = `M${r(x - l / 2)} ${r(q.y)}q${n(l / 2)} ${n(-3)} ${n(l)} 0q${n(-l / 2)} ${n(-0.6)} ${n(-l)} 0Z`; if (i % 3) shine += d; else deep += d; }
    return this.path(deep, "#1f6f96", 0.6).path(shine, "#f2fffb", 0.85);
  }
  /** Leaves of the lotus, one of them in flower. */
  lotus(x: number, y: number, s: number, count = 4): this {
    for (let i = 0; i < count; i++) { const a = x + this.random(-1.6, 1.6) * s, b = y + this.random(-1, 1) * s, k = s * this.random(0.5, 0.9); this.oval(a - 1.5, b + 2, k, k * 0.5, "#1f5f7c", 0.5).path(`M${n(a)} ${n(b)}L${n(a + k)} ${n(b - k * 0.2)}A${n(k)} ${n(k * 0.52)} 0 1 1 ${n(a + k * 0.7)} ${n(b + k * 0.36)}Z`, i % 2 ? "#6fb05a" : "#8cc765"); }
    for (const [dx, c] of [[-0.42, "#e97f9e"], [0.42, "#e97f9e"], [-0.2, "#ffb3c6"], [0.2, "#ffb3c6"], [0, "#ffe1e8"]] as const) this.path(`M${n(x)} ${n(y)}q${n(s * (dx - 0.24))} ${n(-s * 0.34)} ${n(s * dx)} ${n(-s * 0.72)}q${n(s * 0.24)} ${n(s * 0.38)} ${n(-s * dx)} ${n(s * 0.72)}Z`, c);
    return this;
  }
  /** A red bridge that arches from bank to bank, seen a little from above. */
  bridge(x: number, y: number, w: number, rise: number, color = "#d8452c"): this {
    const deep = w * 0.24, arc = (dy: number, k = 1) => `M${n(x - (w / 2) * k)} ${n(y + dy)}Q${n(x)} ${n(y + dy - rise * 2 * k)} ${n(x + (w / 2) * k)} ${n(y + dy)}`, on = (t: number, dy: number): Pt => [x - w / 2 + w * t, y + dy - rise * 4 * t * (1 - t)];
    const rail = (dy: number, tall: number) => { for (const t of [0, 0.25, 0.5, 0.75, 1]) { const [px, py] = on(t, dy); this.line(`M${n(px)} ${n(py)}v${n(-tall)}`, 7.4).line(`M${n(px)} ${n(py)}v${n(-tall)}`, 4, color).oval(px, py - tall - 1, 3.2, 2.8, "#e9b04a"); } this.line(arc(dy - tall * 0.72), 6.4).line(arc(dy - tall * 0.72), 3.4, this.lit(color, 0.2)); };
    this.path(`M${n(x - w * 0.42)} ${n(y + deep)}Q${n(x - w * 0.1)} ${n(y + deep * 1.9)} ${n(x + w * 0.34)} ${n(y + deep * 1.5)}L${n(x + w * 0.4)} ${n(y + deep * 0.6)}Z`, "#123f66", 0.45);
    rail(-deep * 0.5, w * 0.13);
    const deck = `${arc(-deep * 0.5)}L${n(x + w / 2)} ${n(y + deep * 0.5)}Q${n(x)} ${n(y + deep * 0.5 - rise * 2)} ${n(x - w / 2)} ${n(y + deep * 0.5)}Z`;
    this.obj(deck, "#c98d58", [], 2.6).line(Array.from({ length: 13 }, (_, i) => { const t = (i + 1) / 14, a = on(t, -deep * 0.5), b = on(t, deep * 0.5); return `M${n(a[0])} ${n(a[1])}L${n(b[0])} ${n(b[1])}`; }).join(""), 1.6, this.shade("#c98d58", 0.46), 0.8).path(`${arc(-deep * 0.3)}L${n(x + w / 2)} ${n(y - deep * 0.1)}Q${n(x)} ${n(y - deep * 0.1 - rise * 2)} ${n(x - w / 2)} ${n(y - deep * 0.1)}Z`, "#ffe9b8", 0.35);
    this.obj(`${arc(deep * 0.5)}l0 ${n(rise * 0.6)}Q${n(x)} ${n(y + deep * 0.5 - rise * 1.2)} ${n(x - w / 2)} ${n(y + deep * 0.5 + rise * 0.6)}Z`, this.shade(color, 0.3), [], 2.4);
    rail(deep * 0.56, w * 0.1);
    return this;
  }

  // ───────────── What grows ─────────────

  /** Grass with a soft edge, tufts in it, and here and there a flower. */
  meadow(x: number, y: number, w: number, h: number, color: string, flowers: readonly string[] = []): this {
    const k = 11, start = this.random(0, 6), edge = Array.from({ length: k }, (_, i): Pt => { const a = start + (i / k) * Math.PI * 2, q = this.random(0.82, 1.06); return [x + (Math.cos(a) * w * q) / 2, y + (Math.sin(a) * h * q) / 2]; });
    this.path(curve(edge, true), color, 0.85);
    let deep = "", pale = "";
    for (let i = 0; i < (w * h) / 900; i++) { const a = this.random(0, 6.28), q = Math.sqrt(this.random()) * 0.46, gx = x + Math.cos(a) * w * q, gy = y + Math.sin(a) * h * q, s = this.random(4, 8), d = `M${r(gx)} ${r(gy)}l${n(-s * 0.6)} ${n(-s * 0.8)}l${n(s * 0.6)} ${n(s * 0.3)}l${n(s * 0.1)} ${n(-s * 0.9)}l${n(s * 0.3)} ${n(s * 0.8)}l${n(s * 0.6)} ${n(-s * 0.5)}l${n(-s * 0.5)} ${n(s * 1.1)}Z`; if (i % 2) deep += d; else pale += d; }
    this.path(deep, this.shade(color, 0.32), 0.8).path(pale, this.lit(color, 0.45), 0.9);
    return flowers.length ? this.flowers(x, y, w * 0.8, h * 0.7, flowers, Math.round((w * h) / 1100)) : this;
  }
  flowers(x: number, y: number, w: number, h: number, colors: readonly string[], count: number): this {
    const d = colors.map(() => ""), dots: string[] = [];
    for (let i = 0; i < count; i++) { const a = this.random(0, 6.28), q = Math.sqrt(this.random()) * 0.5, fx = x + Math.cos(a) * w * q, fy = y + Math.sin(a) * h * q, s = this.random(1.7, 2.9), j = i % colors.length; for (const [u, v] of [[-1, 0], [1, 0], [0, -0.9], [0, 0.9]] as const) d[j] += `M${n(fx + u * s - s)} ${n(fy + v * s)}a${n(s)} ${n(s * 0.9)} 0 1 0 ${n(s * 2)} 0a${n(s)} ${n(s * 0.9)} 0 1 0 ${n(-s * 2)} 0Z`; dots.push(`M${n(fx - s * 0.5)} ${n(fy)}h${n(s)}`); }
    colors.forEach((c, j) => this.path(d[j]!, c));
    return this.line(dots.join(""), 2.4, "#ffe08a");
  }
  /** A willow. Its branches hang down like a curtain. */
  willow(x: number, y: number, h: number, color = "#8fbf5a"): this {
    this.cast(x, y, h * 0.6).obj(`M${n(x - h * 0.05)} ${n(y)}Q${n(x - h * 0.02)} ${n(y - h * 0.3)} ${n(x - h * 0.06)} ${n(y - h * 0.62)}L${n(x + h * 0.05)} ${n(y - h * 0.62)}Q${n(x + h * 0.04)} ${n(y - h * 0.3)} ${n(x + h * 0.06)} ${n(y)}Z`, "#6b4a36", [[`M${n(x - h)} ${n(y)}V${n(y - h)}H${n(x - h * 0.01)}V${n(y)}Z`, this.shade("#6b4a36", 0.4)]], 2.4);
    this.foliage(x, y - h * 0.7, h * 0.34, h * 0.25, color);
    let back = "", front = "", pale = "";
    for (let i = 0; i < 26; i++) { const t = i / 25 - 0.5, sx = x + t * h * 0.68, sy = y - h * (0.66 + 0.16 * Math.cos(t * 3)), l = h * this.random(0.3, 0.56) * (1 - Math.abs(t) * 0.5), w = h * 0.02, bow = t * h * 0.16, d = `M${n(sx - w)} ${n(sy)}q${n(bow - w)} ${n(l * 0.5)} ${n(bow + w)} ${n(l)}q${n(w * 1.6)} ${n(-l * 0.5)} ${n(w * 1.4 - bow)} ${n(-l)}Z`; if (i % 3 === 0) back += d; else if (i % 3 === 1) front += d; else pale += d; }
    return this.path(back, this.shade(color, 0.42)).path(front, color).path(pale, this.lit(color, 0.4));
  }
  /** A clipped hedge from point to point. */
  hedge(x1: number, y1: number, x2: number, y2: number, h: number, color: string): this {
    this.path(`M${n(x1)} ${n(y1)}L${n(x2)} ${n(y2)}l${n(-h * 0.7)} ${n(h * 0.2)}L${n(x1 - h * 0.7)} ${n(y1 + h * 0.2)}Z`, this.mood.shadow, 0.28);
    const k = Math.max(2, Math.round(Math.hypot(x2 - x1, y2 - y1) / (h * 1.1)));
    for (let i = 0; i <= k; i++) this.foliage(x1 + ((x2 - x1) * i) / k, y1 + ((y2 - y1) * i) / k - h * 0.45, h * 0.66, h * 0.54, color, 8);
    return this;
  }
  /** Rows of vegetables. */
  field(x: number, y: number, w: number, h: number, rows: number, colors: readonly string[]): this {
    const lean = w * 0.12;
    this.obj(`M${n(x)} ${n(y)}h${n(w)}l${n(lean)} ${n(-h)}h${n(-w)}Z`, "#8a5f3f", [], 2);
    for (let i = rows - 1; i >= 0; i--) { const t = (i + 0.4) / rows, ry = y - h * t, rx = x + lean * t; this.line(`M${n(rx + 5)} ${n(ry + 3)}h${n(w - 10)}`, 3, "#5c3a2e", 0.6); let d = ""; const c = colors[i % colors.length]!; for (let u = 9; u < w - 4; u += 10) d += `M${n(rx + u - 5)} ${n(ry + 1)}q${n(-1)} ${n(-7)} ${n(5)} ${n(-8)}q${n(6)} ${n(1)} ${n(5)} ${n(8)}Z`; this.path(d, this.shade(c, 0.25)).path(d.replaceAll("q-1 -7 5 -8q6 1 5 8Z", "m2 -2q0 -5 4 -5q3 1 3 4Z"), this.lit(c, 0.3)); }
    return this;
  }

  // ───────────── What people put there ─────────────

  /** A fence of posts and two rails, along any line. */
  railing(points: readonly Pt[], h = 15, color = "#a5683f"): this {
    const posts = points.slice(0, -1).flatMap((a, i): Pt[] => { const b = points[i + 1]!, k = Math.max(1, Math.round(Math.hypot(b[0] - a[0], b[1] - a[1]) / 22)); return Array.from({ length: k }, (_, j): Pt => [a[0] + ((b[0] - a[0]) * j) / k, a[1] + ((b[1] - a[1]) * j) / k]); }).concat([points.at(-1)!]);
    const post = posts.map(([x, y]) => `M${n(x)} ${n(y)}v${n(-h)}`).join(""), rails = [0.4, 0.8].map((t) => `M${posts.map(([x, y]) => `${n(x)} ${n(y - h * t)}`).join("L")}`).join("");
    return this.line(posts.map(([x, y]) => `M${n(x)} ${n(y)}l${n(-h * 0.6)} ${n(h * 0.1)}`).join(""), 4, this.mood.shadow, 0.24).line(rails, 5).line(rails, 2.6, this.lit(color, 0.2)).line(post, 6.4).line(post, 3.6, color);
  }
  /** A lantern on a post, beside a road. */
  lamp(x: number, y: number, h: number, color = "#f0602f"): this {
    return this.fall(x, y, 4, h).line(`M${n(x)} ${n(y)}V${n(y - h)}h${n(h * 0.24)}`, 6).line(`M${n(x)} ${n(y)}V${n(y - h)}h${n(h * 0.24)}`, 3.2, "#8a5438").lantern(x + h * 0.2, y - h * 0.78, h * 0.13, color, 0.34);
  }
  /** Washing on a line between two poles. */
  washing(x1: number, y1: number, x2: number, y2: number, h: number, colors: readonly string[]): this {
    const poles = `M${n(x1)} ${n(y1)}v${n(-h)}M${n(x2)} ${n(y2)}v${n(-h)}`;
    this.fall((x1 + x2) / 2, (y1 + y2) / 2, x2 - x1, h * 0.8, 0.16).line(poles, 5.4).line(poles, 2.8, "#a5683f").line(`M${n(x1)} ${n(y1 - h)}Q${n((x1 + x2) / 2)} ${n((y1 + y2) / 2 - h * 0.86)} ${n(x2)} ${n(y2 - h)}`, 2);
    colors.forEach((c, i) => { const k = colors.length, t = (i + 0.5) / k, w = ((x2 - x1) / k) * 0.36, x = x1 + (x2 - x1) * t, y = y1 + (y2 - y1) * t - h * (1 - 0.28 * t * (1 - t) * 2), l = h * this.random(0.42, 0.6); this.obj(`M${n(x - w)} ${n(y)}h${n(w * 2)}l${n(w * 0.3)} ${n(l)}q${n(-w * 0.8)} ${n(-l * 0.1)} ${n(-w * 1.1)} 0t${n(-w * 1.1)} ${n(-l * 0.02)}Z`, c, [[`M${n(x - w)} ${n(y)}h${n(w * 0.7)}v${n(l * 1.2)}h${n(-w)}Z`, this.shade(c, 0.26)]], 2); });
    return this;
  }
  /** A hand cart with something on it. */
  cart(x: number, y: number, s: number, load: readonly string[]): this {
    this.fall(x, y, s * 1.6, s * 0.5);
    this.line(`M${n(x + s * 0.7)} ${n(y - s * 0.44)}L${n(x + s * 1.5)} ${n(y - s * 0.2)}`, 5.4).line(`M${n(x + s * 0.7)} ${n(y - s * 0.44)}L${n(x + s * 1.5)} ${n(y - s * 0.2)}`, 2.8, "#a5683f");
    load.forEach((c, i) => this.oval(x - s * 0.5 + (i / Math.max(1, load.length - 1)) * s, y - s * (i % 2 ? 0.92 : 0.8), s * 0.25, s * 0.22, this.mood.ink).oval(x - s * 0.5 + (i / Math.max(1, load.length - 1)) * s, y - s * (i % 2 ? 0.92 : 0.8), s * 0.21, s * 0.18, c));
    this.obj(`M${n(x - s * 0.84)} ${n(y - s * 0.8)}H${n(x + s * 0.84)}L${n(x + s * 0.72)} ${n(y - s * 0.36)}H${n(x - s * 0.72)}Z`, "#b9824e", [[`M${n(x - s)} ${n(y - s * 0.62)}h${n(s * 2)}v${n(s * 0.06)}h${n(-s * 2)}Z`, "#7a4a30"], [`M${n(x - s)} ${n(y)}V${n(y - s)}h${n(s * 0.5)}V${n(y)}Z`, this.shade("#b9824e", 0.3), 0.6]], 2.4);
    this.oval(x, y - s * 0.32, s * 0.36, s * 0.36, this.mood.ink).oval(x, y - s * 0.32, s * 0.29, s * 0.29, "#d9a45c").oval(x, y - s * 0.32, s * 0.2, s * 0.2, this.shade("#8a5438", 0.3));
    return this.line([0, 1, 2].map((i) => { const a = (i / 3) * Math.PI + 0.3, c = Math.cos(a) * s * 0.3, v = Math.sin(a) * s * 0.3; return `M${n(x - c)} ${n(y - s * 0.32 - v)}L${n(x + c)} ${n(y - s * 0.32 + v)}`; }).join(""), 2.6, "#d9a45c").oval(x, y - s * 0.32, s * 0.07, s * 0.07, "#e9b04a");
  }
  /** Split wood, stacked. */
  firewood(x: number, y: number, w: number, rows: number): this {
    const s = 5.2;
    this.fall(x + w / 2, y, w, rows * s * 2);
    for (let j = 0; j < rows; j++) for (let u = (j % 2) * s; u + s * 2 <= w + (j % 2) * s; u += s * 2) this.oval(x + u + s, y - s - j * s * 1.7, s + 0.9, s + 0.9, this.mood.ink).oval(x + u + s, y - s - j * s * 1.7, s, s, (j + Math.round(u)) % 3 ? "#e0b27a" : "#c98d58").oval(x + u + s, y - s - j * s * 1.7, s * 0.4, s * 0.4, "#a5683f");
    return this;
  }
  /** A hide stretched between poles to dry. */
  hide(x: number, y: number, h: number, color: string): this {
    const poles = `M${n(x - h * 0.42)} ${n(y)}L${n(x - h * 0.34)} ${n(y - h)}M${n(x + h * 0.42)} ${n(y)}L${n(x + h * 0.34)} ${n(y - h)}M${n(x - h * 0.46)} ${n(y - h * 0.92)}h${n(h * 0.92)}`;
    this.fall(x, y, h * 0.8, h * 0.8).line(poles, 5.4).line(poles, 2.8, "#8a5438");
    return this.obj(`M${n(x - h * 0.28)} ${n(y - h * 0.84)}Q${n(x)} ${n(y - h * 0.74)} ${n(x + h * 0.28)} ${n(y - h * 0.84)}Q${n(x + h * 0.16)} ${n(y - h * 0.5)} ${n(x + h * 0.3)} ${n(y - h * 0.18)}Q${n(x + h * 0.08)} ${n(y - h * 0.24)} ${n(x)} ${n(y - h * 0.1)}Q${n(x - h * 0.08)} ${n(y - h * 0.24)} ${n(x - h * 0.3)} ${n(y - h * 0.18)}Q${n(x - h * 0.16)} ${n(y - h * 0.5)} ${n(x - h * 0.28)} ${n(y - h * 0.84)}Z`, color, [[`M${n(x - h)} ${n(y)}V${n(y - h)}h${n(h * 0.88)}V${n(y)}Z`, this.shade(color, 0.3)]], 2.4);
  }
  /** Shelves of new pots, put out to dry. */
  potRack(x: number, y: number, w: number, colors: readonly string[]): this {
    const h = w * 0.62, k = colors.length / 2;
    this.fall(x + w / 2, y, w, h).line(`M${n(x)} ${n(y)}v${n(-h)}M${n(x + w)} ${n(y)}v${n(-h)}`, 6).line(`M${n(x)} ${n(y)}v${n(-h)}M${n(x + w)} ${n(y)}v${n(-h)}`, 3.2, "#8a5438");
    for (const row of [1, 0]) { const base = y - h * (0.2 + row * 0.48); for (let i = 0; i < k; i++) this.pot(x + (w * (i + 0.5)) / k, base, w * 0.14, colors[(i + row * k) % colors.length]!); this.box(x - 3, base, w + 6, 5, "#a5683f", 2); }
    return this;
  }
  /** Where water comes through a wall. */
  culvert(x: number, y: number, w: number, h: number): this {
    this.obj(`M${n(x - w / 2 - 7)} ${n(y + 2)}V${n(y - h * 0.6)}Q${n(x)} ${n(y - h * 1.5)} ${n(x + w / 2 + 7)} ${n(y - h * 0.6)}V${n(y + 2)}Z`, "#d3c6ad", [], 2.6).path(`M${n(x - w / 2)} ${n(y + 2)}V${n(y - h * 0.5)}Q${n(x)} ${n(y - h * 1.2)} ${n(x + w / 2)} ${n(y - h * 0.5)}V${n(y + 2)}Z`, dark("#24507a", 0.35));
    return this.line([-0.25, 0, 0.25].map((t) => `M${n(x + w * t)} ${n(y - 2)}V${n(y - h * 0.78)}`).join(""), 3, "#3d2838").path(`M${n(x - w / 2)} ${n(y + 2)}v${n(-h * 0.24)}h${n(w)}v${n(h * 0.24)}Z`, "#8fdbe0", 0.9);
  }
}
