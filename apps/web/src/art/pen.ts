// Small tools for drawing in SVG. Every picture in the game shares this line, this shadow and this light.

export const INK = "#23132a";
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

/**
 * A limb, sleeve or tail along any number of points, with a width at each.  It can swell and
 * narrow, so that a calf, a baggy knee or a gathered cuff each keep their own shape.
 */
export function limb(points: readonly Point[], widths: readonly number[]): string {
  const at = (i: number) => points[Math.max(0, Math.min(points.length - 1, i))]!, left: string[] = [], right: string[] = [], steps = 5;
  for (let i = 0; i < points.length - 1; i++) for (let s = i ? 1 : 0; s <= steps; s++) {
    const t = s / steps, [p0, p1, p2, p3] = [at(i - 1), at(i), at(i + 1), at(i + 2)];
    const on = (k: 0 | 1) => 0.5 * (2 * p1[k] + (p2[k] - p0[k]) * t + (2 * p0[k] - 5 * p1[k] + 4 * p2[k] - p3[k]) * t * t + (3 * p1[k] - p0[k] - 3 * p2[k] + p3[k]) * t ** 3);
    const to = (k: 0 | 1) => 0.5 * (p2[k] - p0[k] + 2 * (2 * p0[k] - 5 * p1[k] + 4 * p2[k] - p3[k]) * t + 3 * (3 * p1[k] - p0[k] - 3 * p2[k] + p3[k]) * t * t);
    const e = t * t * (3 - 2 * t), w = (widths[i]! + (widths[i + 1]! - widths[i]!) * e) / 2, dx = to(0), dy = to(1), l = Math.hypot(dx, dy) || 1, x = on(0), y = on(1);
    left.push(`${(x - (dy / l) * w).toFixed(1)} ${(y + (dx / l) * w).toFixed(1)}`);
    right.push(`${(x + (dy / l) * w).toFixed(1)} ${(y - (dx / l) * w).toFixed(1)}`);
  }
  return `M${left.join("L")}L${right.reverse().join("L")}Z`;
}

/** Collects shapes. Each may carry shadows and patterns that are cut to its outline. */
export class Pen {
  out = "";
  private clips = 0;
  private readonly name: string;
  /** Layers are also put together in one picture, so the names inside them must not repeat. */
  constructor(name = "p") { this.name = name; }

  /**
   * `inside` is drawn within the shape, under its outline. The outline is a dark copy that lies a little lower
   * and to the left, so the line is thick in the shade and thin in the light, as if drawn with a brush.
   */
  shape(d: string, fill: string, inside: readonly (readonly [d: string, fill: string, opacity?: number])[] = [], width = 3.2, line = INK): this {
    if (width) this.out += `<path d="${d}" transform="translate(-.9 1)" fill="${line}" stroke="${line}" stroke-width="${(width * 1.5).toFixed(1)}" stroke-linejoin="round"/>`;
    this.out += `<path d="${d}" fill="${fill}"/>`;
    if (inside.length) {
      const id = `${this.name}${this.clips++}`;
      this.out += `<clipPath id="${id}"><path d="${d}"/></clipPath><g clip-path="url(#${id})">${inside.map(([p, f, o = 1]) => `<path d="${p}" fill="${f}" opacity="${o}"/>`).join("")}</g>`;
    }
    if (width >= 2.6) this.out += `<path d="${d}" fill="url(#soft)"/>`;
    if (width) this.out += `<path d="${d}" fill="none" stroke="${line}" stroke-width="${(width * 0.55).toFixed(1)}" stroke-linejoin="round"/>`;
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

/** Rounds every shape a little: warm where the light falls, violet where it does not. */
const SOFT = `<linearGradient id="soft" x1=".95" y1="0" x2=".1" y2="1"><stop offset="0" stop-color="#fff2cc" stop-opacity=".34"/><stop offset=".42" stop-color="#fff2cc" stop-opacity="0"/><stop offset=".6" stop-color="#2a1140" stop-opacity="0"/><stop offset="1" stop-color="#2a1140" stop-opacity=".3"/></linearGradient>`;

/** Sunlight along the right edge and a violet shadow along the left, for the whole outline at once. */
export const LIT = `${SOFT}<filter id="lit" x="-15%" y="-15%" width="130%" height="130%" color-interpolation-filters="sRGB">
<feOffset in="SourceAlpha" dx="15" dy="-5" result="a"/><feComposite in="SourceAlpha" in2="a" operator="out" result="b"/><feGaussianBlur in="b" stdDeviation="5" result="c"/><feComposite in="c" in2="SourceAlpha" operator="in" result="d"/><feFlood flood-color="#2b1250" flood-opacity="0.4"/><feComposite in2="d" operator="in" result="shade"/>
<feOffset in="SourceAlpha" dx="-3.2" dy="3" result="e"/><feComposite in="SourceAlpha" in2="e" operator="out" result="f"/><feFlood flood-color="#ffedc2" flood-opacity="0.75"/><feComposite in2="f" operator="in" result="rim"/>
<feMerge><feMergeNode in="SourceGraphic"/><feMergeNode in="shade"/><feMergeNode in="rim"/></feMerge></filter>`;

export const GRID = { width: 480, height: 720 } as const;

/** `zoom` sets the size in pixels, for pictures that are turned into textures. */
export const svg = (inner: string, view = `0 0 ${GRID.width} ${GRID.height}`, zoom = 1): string => {
  const [, , w = 0, h = 0] = view.split(" ").map(Number);
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${view}" width="${w * zoom}" height="${h * zoom}"><defs>${LIT}</defs><g filter="url(#lit)">${inner}</g></svg>`;
};

export const dataUrl = (source: string): string => `data:image/svg+xml,${encodeURIComponent(source)}`;
