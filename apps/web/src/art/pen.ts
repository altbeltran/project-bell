// Small tools for drawing in SVG. Every picture in the game shares this line, this shadow and this light.

export const INK = "#1b1226";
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

/** A bent limb or sleeve through three points, with a width at each. */
export function tube(points: readonly [Point, Point, Point], widths: readonly [number, number, number]): string {
  const normal = (a: Point, b: Point): Point => { const dx = b[0] - a[0], dy = b[1] - a[1], l = Math.hypot(dx, dy) || 1; return [-dy / l, dx / l]; };
  const [a, b, c] = points, n1 = normal(a, b), n3 = normal(b, c), l = Math.hypot(n1[0] + n3[0], n1[1] + n3[1]) || 1;
  const n2: Point = [(n1[0] + n3[0]) / l, (n1[1] + n3[1]) / l];
  const at = (p: Point, n: Point, w: number) => `${(p[0] + (n[0] * w) / 2).toFixed(1)} ${(p[1] + (n[1] * w) / 2).toFixed(1)}`;
  // The control point lies outside the joint, so that the curve passes through it
  const via = (side: number) => { const w = widths[1] * side, m = (i: 0 | 1) => 1.5 * (b[i] + (n2[i] * w) / 2) - 0.25 * (a[i] + (n1[i] * widths[0] * side) / 2) - 0.25 * (c[i] + (n3[i] * widths[2] * side) / 2); return `${m(0).toFixed(1)} ${m(1).toFixed(1)}`; };
  return `M${at(a, n1, widths[0])}Q${via(1)} ${at(c, n3, widths[2])}L${at(c, n3, -widths[2])}Q${via(-1)} ${at(a, n1, -widths[0])}Z`;
}

/** Collects shapes. Each may carry shadows and patterns that are cut to its outline. */
export class Pen {
  out = "";
  private clips = 0;
  private readonly name: string;
  /** Layers are also put together in one picture, so the names inside them must not repeat. */
  constructor(name = "p") { this.name = name; }

  /** `inside` is drawn within the shape, under its outline. */
  shape(d: string, fill: string, inside: readonly (readonly [d: string, fill: string, opacity?: number])[] = [], width = 3.2, line = INK): this {
    const edge = width ? `<path d="${d}" fill="none" stroke="${line}" stroke-width="${width}" stroke-linejoin="round"/>` : "";
    if (!inside.length) { this.out += `<path d="${d}" fill="${fill}"/>${edge}`; return this; }
    const id = `${this.name}${this.clips++}`;
    this.out += `<clipPath id="${id}"><path d="${d}"/></clipPath><path d="${d}" fill="${fill}"/><g clip-path="url(#${id})">${inside.map(([p, f, o = 1]) => `<path d="${p}" fill="${f}" opacity="${o}"/>`).join("")}</g>${edge}`;
    return this;
  }
  line(d: string, width = 2.4, color = INK, opacity = 1): this {
    this.out += `<path d="${d}" fill="none" stroke="${color}" stroke-width="${width}" stroke-linecap="round" stroke-linejoin="round" opacity="${opacity}"/>`;
    return this;
  }
  dot(x: number, y: number, rx: number, fill: string, ry = rx, width = 0): this {
    this.out += `<ellipse cx="${x}" cy="${y}" rx="${rx}" ry="${ry}" fill="${fill}"${width ? ` stroke="${INK}" stroke-width="${width}"` : ""}/>`;
    return this;
  }
  add(svg: string): this { this.out += svg; return this; }
  /** Everything drawn by `draw`, moved, turned or scaled together. */
  group(transform: string, draw: () => void): this {
    const before = this.out;
    this.out = "";
    draw();
    this.out = `${before}<g transform="${transform}">${this.out}</g>`;
    return this;
  }
}

/** Lantern light along the right edge and a cold shadow along the left, for the whole outline at once. */
export const LIT = `<filter id="lit" x="-15%" y="-15%" width="130%" height="130%" color-interpolation-filters="sRGB">
<feOffset in="SourceAlpha" dx="13" dy="-4" result="a"/><feComposite in="SourceAlpha" in2="a" operator="out" result="b"/><feGaussianBlur in="b" stdDeviation="4" result="c"/><feComposite in="c" in2="SourceAlpha" operator="in" result="d"/><feFlood flood-color="#150b2e" flood-opacity="0.5"/><feComposite in2="d" operator="in" result="shade"/>
<feOffset in="SourceAlpha" dx="-3.5" dy="3" result="e"/><feComposite in="SourceAlpha" in2="e" operator="out" result="f"/><feFlood flood-color="#ffcf8a" flood-opacity="0.8"/><feComposite in2="f" operator="in" result="rim"/>
<feMerge><feMergeNode in="SourceGraphic"/><feMergeNode in="shade"/><feMergeNode in="rim"/></feMerge></filter>`;

export const GRID = { width: 480, height: 720 } as const;

/** `zoom` sets the size in pixels, for pictures that are turned into textures. */
export const svg = (inner: string, view = `0 0 ${GRID.width} ${GRID.height}`, zoom = 1): string => {
  const [, , w = 0, h = 0] = view.split(" ").map(Number);
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${view}" width="${w * zoom}" height="${h * zoom}"><defs>${LIT}</defs><g filter="url(#lit)">${inner}</g></svg>`;
};

export const dataUrl = (source: string): string => `data:image/svg+xml,${encodeURIComponent(source)}`;
