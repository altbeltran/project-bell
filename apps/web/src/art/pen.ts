// Small tools for drawing in SVG. Every picture in the game shares this line, this shadow and this light.

export const INK = "#1d0f22";
export const GOLD = "#e2a740";
export const PAPER = "#f3e9d5";

type Rgb = [number, number, number];
const rgb = (hex: string): Rgb => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16)) as Rgb;
export const mix = (a: string, b: string, t: number): string => {
  const x = rgb(a), y = rgb(b);
  return "#" + x.map((v, i) => Math.round(v + (y[i]! - v) * t).toString(16).padStart(2, "0")).join("");
};
/** The one hard shadow of the style: cold and violet, never grey. */
export const dark = (c: string, t = 0.42) => mix(c, "#1a0f33", t);
export const light = (c: string, t = 0.3) => mix(c, "#ffe9c4", t);

export type Point = readonly [number, number];

/** A curve through values that never swings past them: between two widths a limb is never thinner than both or thicker than both. */
export function steady(at: readonly number[], values: readonly number[]): (x: number) => number {
  const n = at.length - 1, slope = Array.from({ length: n }, (_, i) => (values[i + 1]! - values[i]!) / (at[i + 1]! - at[i]!));
  const turn = values.map((_, i) => { const a = slope[i - 1] ?? slope[0] ?? 0, b = slope[i] ?? slope[n - 1] ?? 0; return a * b <= 0 ? 0 : i === 0 || i === n ? a : (2 * a * b) / (a + b); });
  return (x) => {
    let i = 0; while (i < n - 1 && x > at[i + 1]!) i++;
    if (!n) return values[0]!;
    const l = at[i + 1]! - at[i]!, t = Math.max(0, Math.min(1, (x - at[i]!) / l)), u = t * t, w = u * t;
    return (2 * w - 3 * u + 1) * values[i]! + (w - 2 * u + t) * l * turn[i]! + (3 * u - 2 * w) * values[i + 1]! + (w - u) * l * turn[i + 1]!;
  };
}
/** A number without the 0 before its point. Thousands of them make up a person. */
export const short = (v: number): string => (v > -1 && v < 1 && v ? (v > 0 ? String(v).slice(1) : `-${String(v).slice(2)}`) : String(v));
const text = ([x, y]: Point): string => `${Math.round(x * 10) / 10} ${Math.round(y * 10) / 10}`;
/** Draws a row of corners as one round line. Corners that change nothing are left out, which halves what a limb weighs. */
function rounded(points: readonly Point[]): string {
  const kept: Point[] = [];
  points.forEach((q, i) => {
    const a = kept[kept.length - 1], b = points[i + 1]; if (!a || !b) { kept.push(q); return; }
    const dx = b[0] - a[0], dy = b[1] - a[1], l = dx * dx + dy * dy, off = dx * (q[1] - a[1]) - dy * (q[0] - a[0]); if (l > 1000 || off * off > 0.14 * l) kept.push(q);
  });
  if (kept.length < 3) return `L${text(points.at(-1)!)}`;
  // Every point is counted in tenths from the one before: shorter than places on the sheet, and nothing adds up
  let x = Math.round(kept[0]![0] * 10), y = Math.round(kept[0]![1] * 10), d = "q";
  const put = (a: number, b: number) => { if (d.length > 1 && a >= 0) d += " "; d += `${short(a / 10)}${b < 0 ? "" : " "}${short(b / 10)}`; };
  for (let i = 1; i < kept.length - 1; i++) {
    const c = kept[i]!, next = kept[i + 1]!, end = i === kept.length - 2, px = Math.round((end ? next[0] : (c[0] + next[0]) / 2) * 10), py = Math.round((end ? next[1] : (c[1] + next[1]) / 2) * 10);
    put(Math.round(c[0] * 10) - x, Math.round(c[1] * 10) - y); put(px - x, py - y); x = px; y = py;
  }
  return d;
}

/**
 * A limb, sleeve or tail along any number of points, with a width at each.  It can swell and
 * narrow, so that a calf, a baggy knee or a gathered cuff each keep their own shape.
 * `round` says how far each end bulges, as a shoulder, a hip or an elbow does.
 */
export function limb(points: readonly Point[], widths: readonly number[], round: readonly [start: number, end: number] = [0, 0]): string {
  const at = (i: number) => points[Math.max(0, Math.min(points.length - 1, i))]!, left: Point[] = [], right: Point[] = [], middle: [x: number, y: number, half: number][] = [], width = steady(widths.map((_, i) => i), widths);
  const ax = at(1)[0] - at(0)[0], ay = at(1)[1] - at(0)[1], first = Math.sqrt(ax * ax + ay * ay); let tight = false;
  for (let i = 0; i < points.length - 1; i++) {
    const p0 = at(i - 1), p1 = at(i), p2 = at(i + 1), p3 = at(i + 2), steps = Math.max(2, Math.min(4, Math.ceil(Math.hypot(p2[0] - p1[0], p2[1] - p1[1]) / 8)));
    // The curve through the points, as 1, t, t² and t³, and where it goes
    const of = (k: 0 | 1) => [2 * p1[k], p2[k] - p0[k], 2 * p0[k] - 5 * p1[k] + 4 * p2[k] - p3[k], 3 * p1[k] - p0[k] - 3 * p2[k] + p3[k]] as const, [x0, x1, x2, x3] = of(0), [y0, y1, y2, y3] = of(1);
    for (let s = i ? 1 : 0; s <= steps; s++) {
      const t = s / steps, x = (x0 + (x1 + (x2 + x3 * t) * t) * t) / 2, y = (y0 + (y1 + (y2 + y3 * t) * t) * t) / 2, dx = x1 + (2 * x2 + 3 * x3 * t) * t, dy = y1 + (2 * y2 + 3 * y3 * t) * t;
      const w = width(i + t) / 2, l = Math.sqrt(dx * dx + dy * dy) || 1, ox = (dy / l) * w, oy = (dx / l) * w;
      if (dx * ax + dy * ay < 0.75 * l * first) tight = true;
      left.push([x - ox, y + oy]); right.push([x + ox, y - oy]); middle.push([x, y, w]);
    }
  }
  // In a tight bend the inner edge would run through the limb itself and back. There it is one fold instead
  const folded = (edge: readonly Point[]): readonly Point[] => (!tight ? edge : edge.filter(([x, y], i) => {
    if (i > 0 && i < edge.length - 1) for (let j = 0; j < middle.length; j++) { const [mx, my, half] = middle[j]!; if ((i - j > 2 || j - i > 2) && (x - mx) ** 2 + (y - my) ** 2 < half * half * 0.85) return false; }
    return true;
  }));
  const cap = (i: number, j: number, by: number, from: Point, to: Point) => {
    if (!by) return `L${text(to)}`;
    const [x, y] = at(i), [bx, by2] = at(j), l = Math.hypot(x - bx, y - by2) || 1, dx = ((x - bx) / l) * by * 1.33, dy = ((y - by2) / l) * by * 1.33;
    return `C${text([from[0] + dx, from[1] + dy])} ${text([to[0] + dx, to[1] + dy])} ${text(to)}`;
  };
  const n = points.length - 1, front = folded(left), back = [...folded(right)].reverse();
  return `M${text(left[0]!)}${rounded(front)}${cap(n, n - 1, round[1], left.at(-1)!, back[0]!)}${rounded(back)}${round[0] ? cap(0, 1, round[0], back.at(-1)!, left[0]!) : ""}Z`;
}

/** Places on a limb, as `limb` draws it: `t` from 0 at the start to 1 at the end, `side` from -1 at the left edge to 1 at the right one. */
export function along(points: readonly Point[], widths: readonly number[]): (t: number, side: number) => Point {
  const at = (i: number) => points[Math.max(0, Math.min(points.length - 1, i))]!, n = points.length - 1, width = steady(widths.map((_, i) => i), widths);
  return (t, side) => {
    const i = Math.min(n - 1, Math.floor(t * n)), s = t * n - i, [p0, p1, p2, p3] = [at(i - 1), at(i), at(i + 1), at(i + 2)];
    const on = (k: 0 | 1) => 0.5 * (2 * p1[k] + (p2[k] - p0[k]) * s + (2 * p0[k] - 5 * p1[k] + 4 * p2[k] - p3[k]) * s * s + (3 * p1[k] - p0[k] - 3 * p2[k] + p3[k]) * s ** 3), to = (k: 0 | 1) => 0.5 * (p2[k] - p0[k] + 2 * (2 * p0[k] - 5 * p1[k] + 4 * p2[k] - p3[k]) * s + 3 * (3 * p1[k] - p0[k] - 3 * p2[k] + p3[k]) * s * s);
    const w = (width(i + s) / 2) * side, l = Math.hypot(to(0), to(1)) || 1;
    return [on(0) + (to(1) / l) * w, on(1) - (to(0) / l) * w];
  };
}
/** A fold in cloth: broad where the cloth is pulled together, pointed where it runs out. `bend` curves it to one side. */
export function fold([ax, ay]: Point, [bx, by]: Point, wide: number, bend = 0.14): string {
  const dx = bx - ax, dy = by - ay, l = Math.hypot(dx, dy) || 1, nx = (-dy / l) * wide, ny = (dx / l) * wide, mx = (ax + bx) / 2 - dy * bend, my = (ay + by) / 2 + dx * bend, n = (v: number) => v.toFixed(1);
  return `M${n(ax - nx / 2)} ${n(ay - ny / 2)}Q${n(mx - nx * 0.2)} ${n(my - ny * 0.2)} ${n(bx)} ${n(by)}Q${n(mx + nx * 0.55)} ${n(my + ny * 0.55)} ${n(ax + nx / 2)} ${n(ay + ny / 2)}Z`;
}

/** Collects shapes. Each may carry shadows and patterns that are cut to its outline. */
export class Pen {
  out = "";
  /** The heavy contour around everything in this drawing. It lies behind all of it, so the lines inside stay thin. */
  private rim = "";
  private clips = 0;
  private readonly name: string;
  private readonly fine: number;
  /** Layers are also put together in one picture, so the names inside them must not repeat. `fine` makes all lines thinner. */
  constructor(name = "p", fine = 1) { this.name = name; this.fine = fine; }

  /**
   * `inside` is drawn within the shape, under its outline. The outline is a dark copy that lies a little lower
   * and to the left, so the line is thick in the shade and thin in the light, as if drawn with a brush.
   * Whatever is large enough also gets a hard shadow on its left and a thin edge of sun on its right.
   */
  shape(d: string, fill: string, inside: readonly (readonly [d: string, fill: string, opacity?: number])[] = [], width = 3.2, line = INK): this {
    const round = VOLUME.find(([from]) => width >= from);
    if (width) this.out += `<path d="${d}" transform="translate(-.5 .6)" fill="${line}" stroke="${line}" stroke-width="${(width * 0.98 * this.fine).toFixed(1)}" stroke-linejoin="round"/>`;
    if (round) this.rim += `<path d="${d}"/>`;
    this.out += `<path d="${d}" fill="${fill}"/>`;
    if (inside.length || round) {
      const id = `${this.name}${this.clips++}`, edge = (by: string, color: string, wide: number, o: number) => `<path d="${d}" transform="translate(${by})" fill="none" stroke="${color}" stroke-width="${wide}" opacity="${o}"/>`;
      this.out += `<clipPath id="${id}"><path d="${d}"/></clipPath><g clip-path="url(#${id})">${inside.map(([p, f, o = 1]) => `<path d="${p}" fill="${f}"${o < 1 ? ` opacity="${o}"` : ""}/>`).join("")}`;
      if (round) { const [, shade, sun] = round; this.out += edge(`${shade / 2} ${-shade / 3}`, "#2b1250", shade, 0.26) + edge(`${-sun / 2} ${sun * 0.44}`, fill[0] === "#" ? light(fill, 0.46) : "#fff3cf", sun, 0.9); }
      this.out += "</g>";
    }
    if (width) this.out += `<path d="${d}" fill="none" stroke="${line}" stroke-width="${(width * 0.44 * this.fine).toFixed(1)}" stroke-linejoin="round"/>`;
    return this;
  }
  line(d: string, width = 2.4, color = INK, opacity = 1): this {
    this.out += `<path d="${d}" fill="none" stroke="${color}" stroke-width="${width}" stroke-linecap="round" stroke-linejoin="round"${opacity < 1 ? ` opacity="${opacity}"` : ""}/>`;
    return this;
  }
  dot(x: number, y: number, rx: number, fill: string, ry = rx, width = 0): this {
    this.out += `<ellipse cx="${x}" cy="${y}" rx="${rx}" ry="${ry}" fill="${fill}"${width ? ` stroke="${INK}" stroke-width="${width}"` : ""}/>`;
    return this;
  }
  add(svg: string): this { this.out += svg; return this; }
  /** Everything drawn by `draw`, moved, turned or scaled together. */
  group(transform: string, draw: () => void): this {
    const before = this.out, rim = this.rim;
    this.out = this.rim = "";
    draw();
    this.out = `${before}<g transform="${transform}">${this.out}</g>`;
    this.rim = this.rim ? `${rim}<g transform="${transform}">${this.rim}</g>` : rim;
    return this;
  }
  /** Hair and other drawings that bring their own lines still belong to the contour. */
  behind(d: string, sharp = false): this { this.rim += `<path d="${d}"${sharp ? ' stroke-linejoin="miter" stroke-miterlimit="5"' : ""}/>`; return this; }
  /** The same for a shape that is drawn as large as its contour. Its points stay as sharp as they are. */
  around(d: string): this { this.rim += `<path d="${d}" stroke="none"/>`; return this; }
  /** The finished drawing with its contour. The line swells on the side away from the sun. */
  get art(): string { return this.rim ? `<g class="rim" transform="translate(-1 1.2)" fill="${INK}" stroke="${INK}" stroke-width="${(5.2 * this.fine).toFixed(1)}" stroke-linejoin="round">${this.rim}</g>${this.out}` : this.out; }
}
/** For outlines of at least this width: how wide the shadow and the edge of sun are. */
const VOLUME = [[3.3, 15, 5.5], [2.9, 10, 4.2], [2.6, 6, 3]] as const;

export const GRID = { width: 480, height: 720 } as const;

/** `zoom` sets the size in pixels, for pictures that are turned into textures. No filters: Safari draws them as coarse as a mosaic. */
export const svg = (inner: string, view = `0 0 ${GRID.width} ${GRID.height}`, zoom = 1): string => {
  const [, , w = 0, h = 0] = view.split(" ").map(Number);
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${view}" width="${w * zoom}" height="${h * zoom}">${inner}</svg>`;
};

export const dataUrl = (source: string): string => `data:image/svg+xml,${encodeURIComponent(source)}`;
