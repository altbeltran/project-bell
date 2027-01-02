import { dark, light, mix } from "../apps/web/src/art/pen.ts";

// Tools for scenes: 1600 × 900, sunlight from the upper right. Backgrounds are painted, not inked: an edge is only a
// darker tone of the thing itself, so that the inked people in front of them stand out.

export const W = 1600, H = 900;
const n = (x: number) => String(Math.round(x * 10) / 10);
type Pt = readonly [number, number];
/** Cut to the outline of an object. A path starting with "@dx,dy" is the object's own outline, moved. */
type Inside = readonly (readonly [d: string, fill: string, opacity?: number])[];

export interface Mood {
  /** Distance fades everything towards this colour. */
  haze: string;
  sun: string;
  shadow: string;
  ink?: string;
  /** Light behind paper windows and inside lanterns. */
  lamp?: string;
}

export class Scene {
  protected body = "";
  private defs = "";
  private ids = 0;
  private seed: number;
  protected away = 0;
  readonly mood: Required<Mood>;
  constructor(seed: number, mood: Mood) { this.seed = seed; this.mood = { ink: "#2b1628", lamp: "#ffc768", ...mood }; }

  /** Repeatable, so that building the art twice gives the same files. */
  random(from = 0, to = 1): number {
    this.seed = (this.seed * 1103515245 + 12345) % 2147483648;
    return from + (this.seed / 2147483648) * (to - from);
  }
  private strokes = 7;
  /** For brush marks. They have a sequence of their own, so that adding some moves nothing else. */
  private loose(from: number, to: number): number {
    this.strokes = (this.strokes * 48271) % 2147483647;
    return from + (this.strokes / 2147483647) * (to - from);
  }
  /** How far away the following things are, from 0 (here) to 1 (gone in the haze). */
  at(distance: number): this { this.away = distance; return this; }
  private tone = (c: string) => (c.startsWith("url") || !this.away ? c : mix(c, this.mood.haze, this.away));
  lit = (c: string, t = 0.4) => mix(c, this.mood.sun, t);
  shade = (c: string, t = 0.42) => mix(c, this.mood.shadow, t);

  linear(stops: readonly (readonly [number, string, number?])[], vertical = true): string {
    const id = `g${this.ids++}`;
    this.defs += `<linearGradient id="${id}" x1="0" y1="0" x2="${vertical ? 0 : 1}" y2="${vertical ? 1 : 0}">${stops.map(([o, c, a = 1]) => `<stop offset="${o}" stop-color="${c}"${a < 1 ? ` stop-opacity="${a}"` : ""}/>`).join("")}</linearGradient>`;
    return `url(#${id})`;
  }
  radial(stops: readonly (readonly [number, string, number?])[]): string {
    const id = `g${this.ids++}`;
    this.defs += `<radialGradient id="${id}">${stops.map(([o, c, a = 1]) => `<stop offset="${o}" stop-color="${c}"${a < 1 ? ` stop-opacity="${a}"` : ""}/>`).join("")}</radialGradient>`;
    return `url(#${id})`;
  }

  // ───────────── Marks ─────────────

  path(d: string, fill: string, opacity = 1): this { this.body += `<path d="${d}" fill="${this.tone(fill)}"${opacity < 1 ? ` opacity="${opacity}"` : ""}/>`; return this; }
  line(d: string, width: number, color = this.mood.ink, opacity = 1): this { if (color === this.mood.ink) width *= 0.72; this.body += `<path d="${d}" fill="none" stroke="${this.tone(color)}" stroke-width="${n(width)}" stroke-linecap="round" stroke-linejoin="round"${opacity < 1 ? ` opacity="${opacity}"` : ""}/>`; return this; }
  rect(x: number, y: number, w: number, h: number, fill: string, opacity = 1): this { return this.path(`M${n(x)} ${n(y)}h${n(w)}v${n(h)}h${n(-w)}Z`, fill, opacity); }
  oval(x: number, y: number, rx: number, ry: number, fill: string, opacity = 1): this { this.body += `<ellipse cx="${n(x)}" cy="${n(y)}" rx="${n(rx)}" ry="${n(ry)}" fill="${this.tone(fill)}"${opacity < 1 ? ` opacity="${Math.round(opacity * 100) / 100}"` : ""}/>`; return this; }
  /** An object: a brushed outline, a colour, and light and shadow cut to its shape. */
  obj(d: string, fill: string, inside: Inside = [], weight = 3): this {
    const id = `o${this.ids++}`, w = weight * (1 - this.away * 0.8), edge = this.tone(fill.startsWith("url") ? this.mood.ink : mix(this.shade(fill, 0.6), this.mood.ink, 0.25));
    this.defs += `<path id="${id}" d="${d}"/>`;
    this.body += `<use href="#${id}" fill="${this.tone(fill)}"/>`;
    if (inside.length) {
      this.defs += `<clipPath id="c${id}"><use href="#${id}"/></clipPath>`;
      this.body += `<g clip-path="url(#c${id})">${inside.map(([p, f, o = 1]) => {
        const paint = `fill="${this.tone(f)}"${o < 1 ? ` opacity="${o}"` : ""}/>`, moved = p.startsWith("@") && p.slice(1).split(",").map(Number);
        return moved ? `<use href="#${id}" x="${n(moved[0]!)}" y="${n(moved[1]!)}" ${paint}` : `<path d="${p}" ${paint}`;
      }).join("")}</g>`;
    }
    if (w > 0.8) this.body += `<use href="#${id}" fill="none" stroke="${edge}" stroke-width="${n(w * 0.5)}" stroke-linejoin="round"/>`;
    return this;
  }
  box(x: number, y: number, w: number, h: number, fill: string, weight = 3): this {
    return this.obj(`M${n(x)} ${n(y)}h${n(w)}v${n(h)}h${n(-w)}Z`, fill, [[`M${n(x)} ${n(y)}h${n(w * 0.3)}v${n(h)}h${n(-w * 0.3)}Z`, this.shade(fill, 0.3)], [`M${n(x + w * 0.82)} ${n(y)}h${n(w * 0.18)}v${n(h)}h${n(-w * 0.18)}Z`, this.lit(fill, 0.35)]], weight);
  }
  /** A round, bumpy outline, for leaves, clouds and smoke. */
  private puff(x: number, y: number, rx: number, ry: number, bumps = 9, rough = 0.16): string {
    const start = this.random(0, 6), p = Array.from({ length: bumps }, (_, i): Pt => { const a = start + (i / bumps) * Math.PI * 2 + this.random(-0.12, 0.12), r = 1 - this.random(0, rough); return [x + Math.cos(a) * rx * r, y + Math.sin(a) * ry * r]; });
    return `M${n(p[0]![0])} ${n(p[0]![1])}${p.map((q, i) => { const to = p[(i + 1) % bumps]!, r = Math.hypot(to[0] - q[0], to[1] - q[1]) * 0.58; return `A${n(r)} ${n(r)} 0 0 1 ${n(to[0])} ${n(to[1])}`; }).join("")}Z`;
  }

  // ───────────── Sky and light ─────────────

  private glows = new Map<string, string>();
  glow(x: number, y: number, r: number, color = this.mood.lamp, strength = 0.5, squash = 1): this {
    const key = `${color}${strength}`, fill = this.glows.get(key) ?? this.radial([[0, color, strength], [0.35, color, strength * 0.45], [1, color, 0]]);
    this.glows.set(key, fill);
    return this.oval(x, y, r, r * squash, fill);
  }
  sky(...stops: (readonly [number, string])[]): this { return this.rect(0, 0, W, H, this.linear(stops)); }
  sun(x: number, y: number, r: number, color = "#fffbe6"): this {
    this.glow(x, y, r * 7, this.mood.sun, 0.55).glow(x, y, r * 2.6, color, 0.9);
    return this.oval(x, y, r, r, color);
  }
  moon(x: number, y: number, r: number, color = "#ffeecb"): this {
    this.glow(x, y, r * 3.4, color, 0.4).oval(x, y, r, r, color);
    for (const [dx, dy, s] of [[-0.35, -0.2, 0.22], [0.2, 0.3, 0.28], [0.3, -0.35, 0.14], [-0.15, 0.45, 0.12]] as const) this.oval(x + dx * r, y + dy * r, s * r, s * r * 0.86, dark(color, 0.14), 0.6);
    return this;
  }
  stars(count: number, below: number): this {
    for (let i = 0; i < count; i++) { const r = this.random(0.8, 2.2); this.oval(this.random(0, W), this.random(0, below), r, r, "#fff6e0", this.random(0.3, 0.9)); }
    return this;
  }
  /** Broad beams falling from the upper right. */
  rays(x: number, y: number, count = 5, strength = 0.16, color = this.mood.sun): this {
    const fill = this.linear([[0, color, strength], [1, color, 0]]);
    for (let i = 0; i < count; i++) { const a = 1.75 + i * 0.2 + this.random(-0.05, 0.05), w = this.random(0.03, 0.07), l = 1500; this.path(`M${n(x)} ${n(y)}L${n(x + Math.cos(a - w) * l)} ${n(y + Math.sin(a - w) * l)}L${n(x + Math.cos(a + w) * l)} ${n(y + Math.sin(a + w) * l)}Z`, fill); }
    return this;
  }
  /** A towering summer cloud with a flat foot: bright on top, cool below. */
  cumulus(x: number, y: number, w: number, h: number, top = "#ffffff", below = this.mood.haze): this {
    const k = Math.max(7, Math.round(w / 48)), p = Array.from({ length: k + 1 }, (_, i): Pt => [x - w / 2 + (w * i) / k + (i % k ? this.random(-0.3, 0.3) * (w / k) : 0), y - (i % k ? h * Math.sin((Math.PI * i) / k) ** 0.75 * this.random(0.62, 1) : 0)]);
    // Smaller bumps along the foot, from right to left, so that no straight edge is left
    const low = Math.max(4, Math.round(k * 0.6)), foot = Array.from({ length: low }, (_, i) => { const t = (i + 1) / low, r = (w / low) * this.random(0.62, 0.9); return `A${n(r)} ${n(r * 0.45)} 0 0 1 ${n(x + w / 2 - w * t)} ${n(i < low - 1 ? y + this.random(-0.05, 0.06) * h : y)}`; }).join("");
    const d = `M${n(p[0]![0])} ${n(p[0]![1])}${p.slice(1).map((q, i) => { const r = Math.hypot(q[0] - p[i]![0], q[1] - p[i]![1]) * 0.56; return `A${n(r)} ${n(r)} 0 0 1 ${n(q[0])} ${n(q[1])}`; }).join("")}${foot}Z`;
    return this.obj(d, mix(top, below, 0.62), [[`@${n(w * 0.012)},${n(-h * 0.1)}`, mix(top, below, 0.3)], [`@${n(w * 0.035)},${n(-h * 0.26)}`, top]], 0);
  }
  wisp(x: number, y: number, w: number, color = "#ffffff", opacity = 0.6): this { return this.path(`M${n(x)} ${n(y)}Q${n(x + w * 0.25)} ${n(y - w * 0.05)} ${n(x + w * 0.5)} ${n(y - w * 0.015)}Q${n(x + w * 0.8)} ${n(y - w * 0.04)} ${n(x + w)} ${n(y)}Q${n(x + w * 0.7)} ${n(y + w * 0.025)} ${n(x + w * 0.45)} ${n(y + w * 0.012)}Q${n(x + w * 0.2)} ${n(y + w * 0.03)} ${n(x)} ${n(y)}Z`, color, opacity); }
  /** A band of mist, thickest in the middle. */
  mist(y: number, height: number, color = this.mood.haze, strength = 0.6): this { return this.rect(0, y, W, height, this.linear([[0, color, 0], [0.5, color, strength], [1, color, 0]])); }
  smoke(x: number, y: number, s: number, color = "#ffffff", count = 5, opacity = 0.5): this {
    for (let i = count - 1; i >= 0; i--) this.path(this.puff(x - i * s * 0.55 - i * i * s * 0.1, y - i * s * 0.95, s * (0.5 + i * 0.24), s * (0.42 + i * 0.17), 8), color, Math.round(opacity * (1 - i / (count + 1)) * 100) / 100);
    return this;
  }
  /** Quiet corners and a dark floor, so that the middle draws the eye. */
  frame(strength = 0.35, color = this.mood.shadow): this {
    return this.at(0).rect(0, 0, W, H, this.radial([[0.55, color, 0], [1, color, strength]])).rect(0, H * 0.8, W, H * 0.2, this.linear([[0, color, 0], [1, color, strength]]));
  }

  // ───────────── Land ─────────────

  mountain(x: number, base: number, w: number, h: number, color: string, snow = 0): this {
    const side = (dir: 1 | -1) => Array.from({ length: 6 }, (_, i): Pt => { const t = (i + 1) / 6; return [x + dir * w * 0.5 * t ** 1.15 + (i < 5 ? this.random(-0.02, 0.02) * w : 0), base - h * (1 - t) + (i < 5 ? this.random(-0.03, 0.03) * h : 0)]; });
    const l = side(-1), r = side(1), join = (p: readonly Pt[]) => p.map((q) => `L${n(q[0])} ${n(q[1])}`).join(""), top = base - h;
    const spine = Array.from({ length: 7 }, (_, i): Pt => { const t = (i + 1) / 7; return [x + (i % 2 ? 1 : -1) * w * 0.035 * (1 + t) - w * 0.12 * t, top + h * t]; });
    const cap = Array.from({ length: 9 }, (_, i): Pt => { const t = i / 8 - 0.5; return [x + t * w * 1.1 * snow, top + h * snow * (0.72 + (i % 2 ? 0.34 : -0.1) + this.random(-0.06, 0.06))]; });
    return this.obj(`M${n(x)} ${n(top)}${join(r)}L${n(x - w / 2)} ${n(base)}${join([...l].reverse())}Z`, this.shade(color, 0.36), [
      [`M${n(x)} ${n(top)}${join(spine)}L${n(x + w)} ${n(base)}L${n(x + w)} ${n(top)}Z`, this.lit(color, 0.24)],
      ...[0.3, 0.52, 0.74].map((t) => [`M${n(x + w * 0.4 * t)} ${n(top + h * t * 0.9)}l${n(-w * 0.05)} ${n(h * 0.2)}l${n(w * 0.03)} ${n(h * 0.16)}l${n(-w * 0.07)} ${n(h * 0.3)}l${n(w * 0.16)} 0Z`, this.shade(color, 0.2), 0.55] as const),
      ...(snow ? [[`M${n(x - w)} ${n(top - 9)}H${n(x + w)}V${n(cap[8]![1])}${join([...cap].reverse())}L${n(x - w)} ${n(cap[0]![1])}Z`, "#ffffff", 0.94] as const, [`M${n(x)} ${n(top)}L${n(x - w * 0.02)} ${n(top + h * snow)}L${n(x - w * snow)} ${n(top + h * snow)}Z`, this.shade("#ffffff", 0.24), 0.7] as const] : []),
    ], 2.4);
  }
  /** Rolling ground from edge to edge. */
  hill(y: number, height: number, color: string, waves = 3): this {
    const p = Array.from({ length: waves * 2 + 1 }, (_, i): Pt => [(W * i) / (waves * 2), y - (i % 2 ? this.random(0.55, 1) : this.random(0, 0.35)) * height]);
    let d = `M0 ${H}L0 ${n(p[0]![1])}`;
    for (let i = 1; i < p.length; i++) { const [ax, ay] = p[i - 1]!, [bx, by] = p[i]!, m = (ax + bx) / 2; d += `C${n(m)} ${n(ay)} ${n(m)} ${n(by)} ${n(bx)} ${n(by)}`; }
    return this.obj(`${d}V${H}Z`, color, [["@0,26", this.shade(color, 0.2)], ["@0,90", this.shade(color, 0.34)]], 2);
  }
  /** The tops of a wood in a row, from `x1` to `x2`. */
  woods(y: number, size: number, color: string, x1 = -40, x2 = W + 40): this {
    const k = Math.round((x2 - x1) / (size * 0.72)), p = Array.from({ length: k + 1 }, (_, i): Pt => [x1 + ((x2 - x1) * i) / k, y + this.random(-0.5, 0.3) * size]);
    const d = `M${n(x1)} ${n(y + size * 3)}L${n(p[0]![0])} ${n(p[0]![1])}${p.slice(1).map((q, i) => { const r = Math.hypot(q[0] - p[i]![0], q[1] - p[i]![1]) * 0.54; return `A${n(r)} ${n(r)} 0 0 1 ${n(q[0])} ${n(q[1])}`; }).join("")}L${n(x2)} ${n(y + size * 3)}Z`;
    return this.obj(d, this.lit(color, 0.25), [[`@${n(-size * 0.1)},${n(size * 0.24)}`, color], [`@${n(-size * 0.3)},${n(size * 0.66)}`, this.shade(color, 0.32)]], 2.4);
  }
  ground(y: number, top: string, bottom: string): this { return this.rect(0, y, W, H - y, this.linear([[0, this.tone(top)], [1, bottom]])); }
  /** A paved way that widens towards the viewer. It may end further left or right than it begins. */
  road(x: number, y: number, top: number, bottom: number, color: string, joints = 7, drift = 0, end = H): this {
    this.path(`M${n(x - top)} ${y}L${n(x + top)} ${y}L${n(x + drift + bottom)} ${end}L${n(x + drift - bottom)} ${end}Z`, this.shade(color, 0.4));
    for (let r = 0; r < 9; r++) {
      const t = (r / 9) ** 1.7, u = ((r + 1) / 9) ** 1.7, y1 = y + (end - y) * t, y2 = y + (end - y) * u, half = top + (bottom - top) * t, next = top + (bottom - top) * u, gap = 0.8 + t * 2.4, x1 = x + drift * t, x2 = x + drift * u;
      for (let c = 0; c < joints; c++) {
        const shift = r % 2 ? 0.5 : 0, a = ((c + shift) / joints) * 2 - 1, b = Math.min(1, ((c + 1 + shift) / joints) * 2 - 1), fill = this.random() > 0.55 ? this.lit(color, this.random(0.05, 0.35)) : this.shade(color, this.random(0.02, 0.16)), c1 = this.random(1, 6) * u;
        this.path(`M${n(x1 + half * a + gap + c1)} ${n(y1 + gap)}L${n(x1 + half * b - gap)} ${n(y1 + gap)}L${n(x2 + next * b - gap * 1.4)} ${n(y2 - gap - c1)}L${n(x2 + next * b - gap * 1.4 - c1)} ${n(y2 - gap)}L${n(x2 + next * a + gap * 1.4)} ${n(y2 - gap)}Z`, fill);
      }
    }
    return this;
  }
  /** Shade thrown on the ground by something out of the picture. */
  dapple(x: number, y: number, w: number, h: number, count = 8, strength = 0.2): this {
    for (let i = 0; i < count; i++) this.path(this.puff(x + this.random(-0.5, 0.5) * w, y + this.random(-0.5, 0.5) * h, this.random(0.1, 0.24) * w, this.random(0.1, 0.2) * h, 8, 0.3), this.mood.shadow, strength);
    return this;
  }
  cast(x: number, y: number, w: number, h = w * 0.16, strength = 0.34): this { return this.oval(x - w * 0.12, y, w * 0.6, h * 0.5, this.mood.shadow, strength); }
  rock(x: number, y: number, s: number, color: string): this {
    const a = this.random(-0.1, 0.1) * s;
    return this.obj(`M${n(x - s)} ${n(y)}L${n(x - s * 0.86 + a)} ${n(y - s * 0.56)}L${n(x - s * 0.28)} ${n(y - s * 0.98)}L${n(x + s * 0.44 + a)} ${n(y - s * 0.84)}L${n(x + s * 0.9)} ${n(y - s * 0.4)}L${n(x + s)} ${n(y)}Z`, this.shade(color, 0.3), [[`M${n(x - s * 0.28)} ${n(y - s)}L${n(x + s * 0.02)} ${n(y - s * 0.5)}L${n(x - s * 0.1)} ${n(y)}H${n(x + s)}V${n(y - s)}Z`, color], [`M${n(x - s * 0.28)} ${n(y - s)}L${n(x + s * 0.1)} ${n(y - s * 0.62)}L${n(x + s * 0.9)} ${n(y - s * 0.4)}V${n(y - s)}Z`, this.lit(color, 0.42)]]);
  }
  grass(x: number, y: number, s: number, color: string): this {
    const blades = Array.from({ length: 6 }, (_, i) => { const bx = x + (i - 2.5) * s * 0.2, tip = bx + this.random(-0.35, 0.35) * s, h = s * this.random(0.6, 1.1); return `M${n(bx - s * 0.08)} ${n(y)}Q${n(bx)} ${n(y - h * 0.6)} ${n(tip)} ${n(y - h)}Q${n(bx + s * 0.1)} ${n(y - h * 0.5)} ${n(bx + s * 0.1)} ${n(y)}Z`; }).join("");
    return this.obj(blades, color, [], 1);
  }
  /** Shapes a crowd of small leaves, petals or sparks. */
  scatter(count: number, area: readonly [number, number, number, number], colors: readonly string[], size = 9): this {
    for (let i = 0; i < count; i++) { const x = this.random(area[0], area[2]), y = this.random(area[1], area[3]), a = this.random(0, 6.28), s = size * this.random(0.6, 1.3), c = Math.cos(a) * s, v = Math.sin(a) * s; this.path(`M${n(x - c)} ${n(y - v)}Q${n(x - v * 0.8)} ${n(y + c * 0.8)} ${n(x + c)} ${n(y + v)}Q${n(x + v * 0.6)} ${n(y - c * 0.6)} ${n(x - c)} ${n(y - v)}Z`, colors[i % colors.length]!); }
    return this;
  }

  /** Flat brush strokes on the ground. They grow and spread towards the viewer. */
  dabs(x1: number, y1: number, x2: number, y2: number, count: number, color: string, opacity = 0.3, size = 60): this {
    let d = "";
    for (let i = 0; i < count; i++) { const t = this.loose(0, 1) ** 0.8, w = size * (0.3 + t) * this.loose(0.5, 1.3), h = Math.max(1.5, w * this.loose(0.05, 0.1)), x = this.loose(x1, x2), y = y1 + (y2 - y1) * t; d += `M${Math.round(x)} ${Math.round(y)}q${n(w * 0.4)} ${n(-h)} ${n(w)} ${n(-h * 0.2)}q${n(-w * 0.45)} ${n(h * 1.3)} ${n(-w)} ${n(h * 0.2)}Z`; }
    return this.path(d, color, opacity);
  }

  // ───────────── Trees ─────────────

  /** Single leaves, painted with the tip of the brush. `edge` puts them along the outline. */
  private leaves(x: number, y: number, rx: number, ry: number, count: number, size: number, edge = false): string {
    let d = "";
    for (let i = 0; i < count; i++) { const a = this.loose(0, 6.28), k = edge ? this.loose(0.9, 1.08) : Math.sqrt(this.loose(0, 1)), q = size * this.loose(0.7, 1.3), t = this.loose(-0.5, 0.9), c = Math.cos(t) * q, v = Math.sin(t) * q; d += `M${Math.round(x + Math.cos(a) * rx * k)} ${Math.round(y + Math.sin(a) * ry * k)}q${Math.round(c * 0.5 + v * 0.45)} ${Math.round(v * 0.5 - c * 0.45)} ${Math.round(c)} ${Math.round(v)}q${Math.round(-c * 0.5 - v * 0.35)} ${Math.round(-v * 0.5 + c * 0.35)} ${Math.round(-c)} ${Math.round(-v)}Z`; }
    return d;
  }

  foliage(x: number, y: number, rx: number, ry: number, color: string, bumps = 11): this {
    this.obj(this.puff(x, y, rx, ry, bumps), this.shade(color, 0.36), [[this.puff(x + rx * 0.14, y - ry * 0.2, rx * 0.92, ry * 0.84, bumps), color], [this.puff(x + rx * 0.3, y - ry * 0.42, rx * 0.62, ry * 0.46, 9), this.lit(color, 0.36)]]);
    if (this.away > 0.3 || rx < 26) return this;
    const q = Math.max(5, Math.min(13, rx * 0.13)), k = Math.min(1.5, rx / 70);
    this.path(this.leaves(x, y, rx, ry, 16 * k, q, true), this.shade(color, 0.3)).path(this.leaves(x - rx * 0.2, y + ry * 0.35, rx * 0.72, ry * 0.5, 14 * k, q), this.shade(color, 0.5), 0.8);
    this.path(this.leaves(x + rx * 0.1, y - ry * 0.1, rx * 0.8, ry * 0.7, 16 * k, q), this.lit(color, 0.16)).path(this.leaves(x + rx * 0.3, y - ry * 0.45, rx * 0.6, ry * 0.42, 14 * k, q), this.lit(color, 0.62));
    return this;
  }
  private trunk(points: readonly Pt[], from: number, to: number, bark: string): this {
    const l: string[] = [], r: string[] = [];
    points.forEach(([x, y], i) => { const a = points[Math.max(0, i - 1)]!, b = points[Math.min(points.length - 1, i + 1)]!, dx = b[0] - a[0], dy = b[1] - a[1], k = Math.hypot(dx, dy) || 1, w = (from + ((to - from) * i) / (points.length - 1)) / 2; l.push(`${n(x - (dy / k) * w)} ${n(y + (dx / k) * w)}`); r.push(`${n(x + (dy / k) * w)} ${n(y - (dx / k) * w)}`); });
    return this.obj(`M${l.join("L")}L${r.reverse().join("L")}Z`, bark, [[`@${n(-from * 0.42)},0`, this.shade(bark, 0.5)], [`@${n(from * 0.72)},0`, this.lit(bark, 0.4), 0.7]]);
  }
  /** A round tree: maple, cherry or oak, depending on its colour. */
  tree(x: number, y: number, h: number, color: string, bark = "#6b4232"): this {
    const s = h * 0.32;
    this.cast(x, y, h * 0.6);
    this.trunk([[x, y], [x + h * 0.025, y - h * 0.2], [x - h * 0.02, y - h * 0.42], [x + h * 0.02, y - h * 0.62]], h * 0.085, h * 0.04, bark).trunk([[x - h * 0.01, y - h * 0.36], [x + h * 0.1, y - h * 0.5], [x + h * 0.18, y - h * 0.62]], h * 0.04, h * 0.02, bark).trunk([[x, y - h * 0.32], [x - h * 0.11, y - h * 0.46], [x - h * 0.2, y - h * 0.54]], h * 0.036, h * 0.018, bark);
    for (const [dx, dy, r, tone] of [[-0.62, 0.26, 0.6, 0.18], [0.66, 0.3, 0.6, 0.12], [0, 0.12, 0.8, 0.1], [-0.42, -0.36, 0.66, 0], [0.46, -0.3, 0.66, 0], [0.04, -0.78, 0.62, 0]] as const) this.foliage(x + dx * s * 1.1, y - h * 0.66 + dy * s, s * r, s * r * 0.76, this.shade(color, tone));
    return this;
  }
  /** A tree that has lost everything but its branches. They fork until they are twigs. */
  deadTree(x: number, y: number, h: number, bark = "#5c4136", lean = 0): this {
    this.cast(x, y, h * 0.4);
    const grow = (from: Pt, angle: number, long: number, thick: number, depth: number): void => {
      const bend = this.random(-0.2, 0.2), a: Pt = [from[0] + Math.cos(angle) * long * 0.5, from[1] + Math.sin(angle) * long * 0.5], b: Pt = [a[0] + Math.cos(angle + bend) * long * 0.5, a[1] + Math.sin(angle + bend) * long * 0.5];
      if (thick < 7) this.line(`M${n(from[0])} ${n(from[1])}Q${n(a[0])} ${n(a[1])} ${n(b[0])} ${n(b[1])}`, thick + 1.5, this.shade(bark, 0.55));
      if (depth < 4) for (const side of depth ? [-1, 1] : [-1, 1, -1]) grow(depth ? b : [from[0] + (b[0] - from[0]) * this.random(0.5, 1), from[1] + (b[1] - from[1]) * this.random(0.72, 1)], angle + side * this.random(0.3, 0.75), long * this.random(0.55, 0.78), thick * 0.56, depth + 1);
      if (thick >= 7) this.trunk([from, a, b], thick, thick * 0.6, bark);
    };
    grow([x, y - h * 0.02], -Math.PI / 2 + lean, h * 0.48, h * 0.09, 0);
    return this.obj(`M${n(x - h * 0.1)} ${n(y)}Q${n(x - h * 0.05)} ${n(y - h * 0.02)} ${n(x - h * 0.043)} ${n(y - h * 0.1)}H${n(x + h * 0.043)}Q${n(x + h * 0.05)} ${n(y - h * 0.02)} ${n(x + h * 0.11)} ${n(y + 2)}L${n(x + h * 0.03)} ${n(y - h * 0.012)}L${n(x - h * 0.01)} ${n(y + h * 0.016)}Z`, bark, [[`M${n(x - h * 0.12)} ${n(y + h * 0.03)}V${n(y - h * 0.12)}H${n(x - h * 0.012)}V${n(y + h * 0.03)}Z`, this.shade(bark, 0.5)]], 2.4);
  }
  /** A garden pine: a crooked trunk with flat clouds of needles. */
  pine(x: number, y: number, h: number, color = "#3f7a55", lean = 1): this {
    const p: Pt[] = [[x, y], [x + lean * h * 0.09, y - h * 0.22], [x - lean * h * 0.06, y - h * 0.46], [x + lean * h * 0.08, y - h * 0.7], [x + lean * h * 0.02, y - h * 0.9]];
    this.cast(x, y, h * 0.5).trunk(p, h * 0.075, h * 0.025, "#7a4a35");
    for (const [i, dx, r] of [[1, 0.24, 0.2], [2, -0.24, 0.23], [3, 0.24, 0.21], [2, 0.14, 0.15], [3, -0.12, 0.17], [4, 0.02, 0.17]] as const) this.foliage(p[i]![0] + lean * dx * h, p[i]![1] - h * 0.02, h * r, h * r * 0.36, color, 12);
    return this;
  }
  cedar(x: number, y: number, h: number, color: string): this {
    this.box(x - h * 0.02, y - h * 0.3, h * 0.04, h * 0.3, "#6b4232", 2);
    for (let i = 5; i >= 0; i--) {
      const t = i / 6, w = h * (0.05 + t * 0.16), top = y - h + h * 0.72 * t, drop = h * 0.24;
      this.obj(`M${n(x)} ${n(top)}Q${n(x + w * 0.35)} ${n(top + drop * 0.6)} ${n(x + w)} ${n(top + drop)}Q${n(x + w * 0.6)} ${n(top + drop * 0.94)} ${n(x + w * 0.44)} ${n(top + drop * 1.12)}Q${n(x + w * 0.2)} ${n(top + drop * 0.94)} ${n(x)} ${n(top + drop * 1.16)}Q${n(x - w * 0.24)} ${n(top + drop * 0.94)} ${n(x - w * 0.48)} ${n(top + drop * 1.12)}Q${n(x - w * 0.6)} ${n(top + drop * 0.94)} ${n(x - w)} ${n(top + drop)}Q${n(x - w * 0.35)} ${n(top + drop * 0.6)} ${n(x)} ${n(top)}Z`, this.shade(color, 0.32), [[`M${n(x - w * 0.12)} ${n(top)}Q${n(x)} ${n(top + drop * 0.6)} ${n(x + w * 0.1)} ${n(top + drop * 1.2)}H${n(x + w)}V${n(top)}Z`, color], [`M${n(x + w * 0.1)} ${n(top + drop * 0.3)}Q${n(x + w * 0.5)} ${n(top + drop * 0.8)} ${n(x + w * 0.7)} ${n(top + drop * 1.1)}H${n(x + w)}V${n(top)}Z`, this.lit(color, 0.3)]], 2.4);
    }
    return this;
  }
  bamboo(x: number, y: number, h: number, color = "#6fae5e", lean = 0): this {
    const w = Math.max(6, h * 0.02), k = 9;
    for (let i = 0; i < k; i++) { const a = y - (h * i) / k, b = y - (h * (i + 1)) / k, x1 = x + lean * (i / k) ** 2, x2 = x + lean * ((i + 1) / k) ** 2; this.obj(`M${n(x1 - w)} ${n(a)}L${n(x2 - w * 0.9)} ${n(b + 2)}H${n(x2 + w * 0.9)}L${n(x1 + w)} ${n(a)}Z`, color, [[`M${n(x1 - w)} ${n(a)}L${n(x2 - w)} ${n(b)}h${n(w * 0.7)}L${n(x1 - w * 0.3)} ${n(a)}Z`, this.shade(color, 0.36)], [`M${n(x1 + w * 0.4)} ${n(a)}L${n(x2 + w * 0.4)} ${n(b)}h${n(w * 0.3)}L${n(x1 + w * 0.7)} ${n(a)}Z`, this.lit(color, 0.6)]], 2); }
    for (let i = 4; i < k; i++) for (const s of [-1, 1]) { const lx = x + lean * (i / k) ** 2, ly = y - (h * i) / k; for (let j = 0; j < 3; j++) { const a = s * (0.3 + j * 0.45) + this.random(-0.1, 0.1), l = h * this.random(0.07, 0.11); this.path(`M${n(lx)} ${n(ly)}q${n(Math.cos(a) * l * 0.5 * s - 3)} ${n(Math.abs(Math.sin(a)) * l * 0.4 + 5)} ${n(Math.cos(a) * l * s)} ${n(Math.abs(Math.sin(a)) * l + 3)}q${n(-Math.cos(a) * l * 0.4 * s)} ${n(-l * 0.3)} ${n(-Math.cos(a) * l * s)} ${n(-Math.abs(Math.sin(a)) * l - 3)}Z`, j ? color : this.lit(color, 0.35)); } }
    return this;
  }
  /** A branch reaching into the picture from a corner. `dir` is 1 for the left edge and −1 for the right. */
  branch(x: number, y: number, dir: 1 | -1, size: number, color: string): this {
    this.trunk([[x, y], [x + dir * size * 0.35, y + size * 0.1], [x + dir * size * 0.72, y + size * 0.06], [x + dir * size, y + size * 0.22]], size * 0.07, size * 0.014, "#5c3a30");
    for (const [dx, dy, r] of [[0.16, -0.06, 0.24], [0.42, -0.02, 0.22], [0.3, 0.16, 0.17], [0.68, 0.02, 0.19], [0.58, 0.18, 0.13], [0.92, 0.18, 0.14], [0.04, 0.12, 0.2]] as const) this.foliage(x + dir * dx * size, y + dy * size, r * size, r * size * 0.66, color, 12);
    return this;
  }

  // ───────────── Buildings ─────────────

  /** A tiled roof whose eaves turn up at the ends. `y` is the height of the eaves. */
  roof(x: number, y: number, w: number, h: number, color: string, o: { gable?: string; ridge?: number } = {}): this {
    const over = w * 0.08 + 8, half = w / 2 + over, lift = h * 0.2 + 3, top = y - h, rw = w * (o.ridge ?? 0.3), thick = Math.max(4, h * 0.13);
    const eave = (t: number): Pt => [x + t * half, y - lift * Math.abs(t) ** 2.4], slope = (s: number, dir: number): Pt => [x + dir * (half + (rw - half) * s), y - lift - (h - lift) * s ** 1.55];
    const ts = Array.from({ length: 13 }, (_, i) => i / 6 - 1), ss = [0.2, 0.4, 0.6, 0.8, 1], p = (q: Pt, dy = 0) => `${n(q[0])} ${n(q[1] + dy)}`;
    // The shaded underside, with the round ends of the tiles along it
    this.obj(`M${ts.map((t) => p(eave(t))).join("L")}L${ts.map((t) => p(eave(-t * 0.985), thick)).join("L")}Z`, this.shade(color, 0.62), [], 3);
    this.obj(`M${ts.map((t) => p(eave(t))).join("L")}L${ss.map((s) => p(slope(s, 1))).join("L")}L${[...ss].reverse().map((s) => p(slope(s, -1))).join("L")}Z`, color, [
      [`M${n(x - half)} ${n(y + 9)}L${n(x - half)} ${n(top)}H${n(x - rw * 0.2)}Q${n(x - w * 0.12)} ${n(y - h * 0.4)} ${n(x - w * 0.1)} ${n(y + 9)}Z`, this.shade(color, 0.3)],
      [`M${n(x + rw * 0.5)} ${n(top)}Q${n(x + w * 0.24)} ${n(y - h * 0.4)} ${n(x + w * 0.3)} ${n(y + 9)}H${n(x + half)}V${n(top)}Z`, this.lit(color, 0.28)],
    ], 3.2);
    const count = Math.max(5, Math.round(w / Math.max(13, h * 0.16)));
    let seams = "", shine = "", ends = "";
    for (let i = 1; i < count * 2; i++) {
      const t = i / count - 1, [ex, ey] = eave(t), rx = x + t * rw, cx = (ex + rx) / 2, cy = ey - (ey - top) * (0.5 - 0.17 * Math.abs(t));
      seams += `M${n(ex)} ${n(ey)}Q${n(cx)} ${n(cy)} ${n(rx)} ${n(top)}`;
      if (i % 2) shine += `M${n(ex + 3)} ${n(ey - 2)}Q${n(cx + 3)} ${n(cy)} ${n(rx + 1.5)} ${n(top)}`;
      const r = Math.min(4.5, thick * 0.42); ends += `M${n(ex - r)} ${n(ey + thick * 0.5)}a${n(r)} ${n(r)} 0 1 0 ${n(r * 2)} 0a${n(r)} ${n(r)} 0 1 0 ${n(-r * 2)} 0Z`;
    }
    this.line(seams, Math.min(2.4, h * 0.035), this.shade(color, 0.7), 0.75).line(shine, Math.min(2.2, h * 0.03), this.lit(color, 0.7), 0.5).path(ends, this.lit(color, 0.1));
    if (o.gable) {
      const gw = w * 0.2, gy = y - h * 0.16, gt = y - h * 0.86;
      this.obj(`M${n(x - gw * 1.3)} ${n(gy)}Q${n(x - gw * 0.42)} ${n(gy - h * 0.2)} ${n(x)} ${n(gt)}Q${n(x + gw * 0.42)} ${n(gy - h * 0.2)} ${n(x + gw * 1.3)} ${n(gy)}L${n(x + gw)} ${n(gy + 3)}H${n(x - gw)}Z`, this.shade(color, 0.15), [], 3);
      this.obj(`M${n(x - gw * 0.86)} ${n(gy)}Q${n(x - gw * 0.3)} ${n(gy - h * 0.16)} ${n(x)} ${n(gt + h * 0.17)}Q${n(x + gw * 0.3)} ${n(gy - h * 0.16)} ${n(x + gw * 0.86)} ${n(gy)}Z`, o.gable, [[`M${n(x - gw)} ${n(gy)}V${n(gt)}H${n(x)}V${n(gy)}Z`, this.shade(o.gable, 0.4)]], 2.4).bellMark(x, gy - h * 0.13, h * 0.12, "#ffcf5e");
    }
    const rh = Math.max(6, h * 0.17);
    this.obj(`M${n(x - rw - rh)} ${n(top + rh * 0.4)}Q${n(x - rw - rh * 1.3)} ${n(top - rh * 1.4)} ${n(x - rw)} ${n(top - rh * 0.8)}H${n(x + rw)}Q${n(x + rw + rh * 1.3)} ${n(top - rh * 1.4)} ${n(x + rw + rh)} ${n(top + rh * 0.4)}Z`, this.shade(color, 0.22), [[`M${n(x - w)} ${n(top - rh * 1.5)}H${n(x + w)}V${n(top - rh * 0.36)}H${n(x - w)}Z`, this.lit(color, 0.36)]], 3);
    return this;
  }
  /** The bell of Kagaribi, small, for signs and gables. */
  bellMark(x: number, y: number, s: number, color: string): this { return this.path(`M${n(x - s)} ${n(y + s * 0.8)}Q${n(x - s * 0.66)} ${n(y + s * 0.4)} ${n(x - s * 0.64)} ${n(y - s * 0.2)}Q${n(x - s * 0.6)} ${n(y - s)} ${n(x)} ${n(y - s)}Q${n(x + s * 0.6)} ${n(y - s)} ${n(x + s * 0.64)} ${n(y - s * 0.2)}Q${n(x + s * 0.66)} ${n(y + s * 0.4)} ${n(x + s)} ${n(y + s * 0.8)}ZM${n(x - s * 0.26)} ${n(y + s * 0.95)}h${n(s * 0.52)}l${n(-s * 0.26)} ${n(s * 0.36)}Z`, color); }
  /** A paper window. Lit ones glow. */
  shoji(x: number, y: number, w: number, h: number, on = false, cols = 3, rows = 4, wood = "#7a4a30"): this {
    const paper = on ? this.mood.lamp : this.shade("#fff3d8", 0.14);
    if (on) this.glow(x + w / 2, y + h / 2, Math.max(w, h) * 1.1, this.mood.lamp, 0.4);
    this.obj(`M${n(x)} ${n(y)}h${n(w)}v${n(h)}h${n(-w)}Z`, paper, [[`M${n(x)} ${n(y)}h${n(w)}v${n(h * 0.3)}h${n(-w)}Z`, on ? mix(paper, "#ff9a3c", 0.35) : this.shade(paper, 0.26)], ...(on ? [[`M${n(x + w * 0.2)} ${n(y + h * 0.4)}h${n(w * 0.6)}v${n(h * 0.5)}h${n(-w * 0.6)}Z`, "#fff1c2", 0.6] as const] : [])], 2.6);
    let bars = "";
    for (let i = 1; i < cols; i++) bars += `M${n(x + (w * i) / cols)} ${n(y)}v${n(h)}`;
    for (let i = 1; i < rows; i++) bars += `M${n(x)} ${n(y + (h * i) / rows)}h${n(w)}`;
    return this.line(bars, Math.max(1.4, w * 0.03), wood).line(`M${n(x)} ${n(y)}h${n(w)}v${n(h)}h${n(-w)}Z`, Math.max(2, w * 0.055), wood);
  }
  round(x: number, y: number, r: number, on = true, wood = "#7a4a30"): this {
    const c = (q: number) => `M${n(x - q)} ${n(y)}a${n(q)} ${n(q)} 0 1 0 ${n(q * 2)} 0a${n(q)} ${n(q)} 0 1 0 ${n(-q * 2)} 0Z`;
    if (on) this.glow(x, y, r * 2, this.mood.lamp, 0.4);
    this.obj(c(r), wood, [], 3).obj(c(r * 0.82), on ? this.mood.lamp : this.shade("#fff3d8", 0.14), [[c(r * 0.5), on ? "#fff1c2" : "#fff8e8", 0.7]], 2);
    return this.line(`M${n(x - r * 0.3)} ${n(y - r * 0.76)}v${n(r * 1.52)}M${n(x + r * 0.3)} ${n(y - r * 0.76)}v${n(r * 1.52)}M${n(x - r * 0.82)} ${n(y)}h${n(r * 1.64)}`, r * 0.07, wood);
  }
  /** A split curtain over a doorway. */
  noren(x: number, y: number, w: number, h: number, color: string): this {
    const k = 3, s = w / k;
    for (let i = 0; i < k; i++) { const l = x - w / 2 + i * s; this.obj(`M${n(l + 1)} ${n(y)}h${n(s - 2)}l${n(1)} ${n(h * (0.94 + (i % 2) * 0.08))}q${n(-s * 0.5)} ${n(-h * 0.08)} ${n(-s)} 0Z`, color, [[`M${n(l)} ${n(y)}h${n(s * 0.3)}v${n(h * 1.1)}h${n(-s * 0.3)}Z`, this.shade(color, 0.4)], [`M${n(l)} ${n(y)}h${n(s)}v${n(h * 0.18)}h${n(-s)}Z`, this.shade(color, 0.5)]], 2.2); }
    return this.line(`M${n(x - w * 0.56)} ${n(y)}h${n(w * 1.12)}`, 5, "#5c3524").bellMark(x, y + h * 0.5, h * 0.2, "#fff0cf");
  }
  house(x: number, base: number, w: number, o: { floors?: number; wall?: string; wood?: string; roof: string; roofs?: number; noren?: string; gable?: boolean; lit?: number; round?: boolean; bays?: number; tall?: number; step?: boolean }): this {
    const { floors = 1, wall = "#f7e6c4", wood = "#8a5230", roof, noren, gable, lit = 0.35, bays = 3, tall = 0.42 } = o;
    this.path(`M${n(x - w * 0.5)} ${n(base)}L${n(x + w * 0.5)} ${n(base)}L${n(x + w * 0.36)} ${n(base + w * 0.12)}L${n(x - w * 0.72)} ${n(base + w * 0.12)}Z`, this.mood.shadow, 0.3);
    let y = base;
    for (let f = 0; f < floors; f++) {
      const fw = w * (1 - f * 0.2), fh = w * tall * (f ? 0.62 : 1), l = x - fw / 2, top = y - fh, rh = w * (o.roofs ?? 0.24) * (f === floors - 1 ? 1 : 0.62);
      if (!f && o.step !== false) this.box(l - w * 0.05, y - w * 0.045, fw + w * 0.1, w * 0.045, "#b9a892", 2.6);
      const floor = f ? y : y - w * 0.045, bay = fw / bays, post = Math.max(4, w * 0.026);
      this.obj(`M${n(l)} ${n(top)}h${n(fw)}V${n(floor)}h${n(-fw)}Z`, wall, [[`M${n(l)} ${n(top)}h${n(fw * 0.26)}V${n(floor)}h${n(-fw * 0.26)}Z`, this.shade(wall, 0.26)], [`M${n(l)} ${n(floor - fh * 0.26)}h${n(fw)}V${n(floor)}h${n(-fw)}Z`, wood], [`M${n(l)} ${n(floor - fh * 0.26)}h${n(fw * 0.26)}V${n(floor)}h${n(-fw * 0.26)}Z`, this.shade(wood, 0.36)]], 3);
      for (let i = 0; i < bays; i++) {
        const bx = l + bay * i, door = !f && i === (bays - 1) / 2;
        if (door) { this.obj(`M${n(bx + bay * 0.08)} ${n(top + fh * 0.2)}h${n(bay * 0.84)}V${n(floor)}h${n(-bay * 0.84)}Z`, this.shade("#4a2a28", 0.3), [[`M${n(bx + bay * 0.3)} ${n(top + fh * 0.4)}h${n(bay * 0.4)}V${n(floor)}h${n(-bay * 0.4)}Z`, this.mood.lamp, 0.35]], 2.6); if (noren) this.noren(bx + bay / 2, top + fh * 0.22, bay * 0.86, fh * 0.36, noren); }
        else if (o.round) this.round(bx + bay / 2, top + fh * 0.46, Math.min(bay * 0.36, fh * 0.26), this.random() < lit, wood);
        else this.shoji(bx + bay * 0.14, top + fh * 0.24, bay * 0.72, fh * (f ? 0.5 : 0.44), this.random() < lit, 3, 3, wood);
      }
      for (let i = 0; i <= bays; i++) this.box(l + bay * i - post / 2, top, post, floor - top, wood, 2);
      this.box(l - post / 2, top + fh * 0.13, fw + post, post, wood, 2);
      this.rect(l, top, fw, fh * 0.42, this.linear([[0, this.mood.shadow, 0.62], [1, this.mood.shadow, 0]]));
      this.roof(x, top + 5, fw * 1.04, rh, roof, gable && f === floors - 1 ? { gable: wood } : {});
      y = top - rh * 0.72;
    }
    return this;
  }
  /** Fitted stones of a terrace or a castle wall. */
  stonework(x: number, y: number, w: number, h: number, color = "#b3a798", size = 34): this {
    this.obj(`M${n(x)} ${n(y)}h${n(w)}l${n(h * 0.06)} ${n(h)}h${n(-w - h * 0.12)}Z`, this.shade(color, 0.55), [], 3);
    const rows = Math.max(1, Math.round(h / size));
    for (let r = 0; r < rows; r++) for (let at = x + 2 - (r % 2) * size * 0.3; at < x + w - 3;) {
      const s = this.random(0.8, 1.7) * size, l = Math.max(x + 2, at), e = Math.min(x + w - 2, at + s - 3), ty = y + (h * r) / rows + 2, th = h / rows - 3.5, k = Math.min(6, th * 0.24);
      if (e - l > 6) { const c = this.random() > 0.5 ? this.lit(color, this.random(0.05, 0.35)) : this.shade(color, this.random(0, 0.2)); this.path(`M${n(l + k)} ${n(ty)}H${n(e - k)}L${n(e)} ${n(ty + k)}V${n(ty + th - k)}L${n(e - k)} ${n(ty + th)}H${n(l + k)}L${n(l)} ${n(ty + th - k)}V${n(ty + k)}Z`, c); }
      at += s;
    }
    return this;
  }
  /** Stone stairs that widen towards the viewer. */
  steps(x: number, top: number, bottom: number, w1: number, w2: number, count: number, color = "#cdbfa8"): this {
    for (let i = 0; i < count; i++) {
      const t = (i / count) ** 1.2, u = ((i + 1) / count) ** 1.2, y1 = top + (bottom - top) * t, y2 = top + (bottom - top) * u, a = w1 + (w2 - w1) * t, b = w1 + (w2 - w1) * u, m = y1 + (y2 - y1) * 0.5;
      this.obj(`M${n(x - a)} ${n(y1)}H${n(x + a)}L${n(x + b)} ${n(m)}V${n(y2)}H${n(x - b)}V${n(m)}Z`, this.lit(color, 0.3), [[`M${n(x - b)} ${n(m)}H${n(x + b)}V${n(y2)}H${n(x - b)}Z`, this.shade(color, 0.3)]], 2);
    }
    return this;
  }
  fence(y: number, h: number, color: string, from = 0, to = W, gap = 34): this {
    this.box(from, y - h * 0.8, to - from, h * 0.12, this.shade(color, 0.2), 2).box(from, y - h * 0.34, to - from, h * 0.12, this.shade(color, 0.2), 2);
    for (let x = from; x < to; x += gap) this.obj(`M${n(x)} ${n(y)}V${n(y - h)}l${n(gap * 0.3)} ${n(-gap * 0.3)}l${n(gap * 0.3)} ${n(gap * 0.3)}V${n(y)}Z`, color, [[`M${n(x)} ${n(y)}V${n(y - h * 1.3)}h${n(gap * 0.22)}V${n(y)}Z`, this.shade(color, 0.36)]], 2);
    return this;
  }
  /** What is left of a wall of planks: leaning, broken, and full of gaps. */
  ruin(y: number, h: number, color: string, from: number, to: number, gap = 40): this {
    for (const k of [0.74, 0.3]) for (let x = from; x < to; x += gap * 4) if (this.random() > 0.22) { const a = this.random(-9, 9), l = gap * this.random(3.4, 4.6); this.obj(`M${n(x)} ${n(y - h * k)}l${n(l)} ${n(a)}v${n(h * 0.09)}l${n(-l)} ${n(-a)}Z`, this.shade(color, 0.3), [], 2.4); }
    for (let x = from; x < to; x += gap) {
      if (this.random() < 0.16) continue;
      const tilt = this.random(-0.09, 0.09) * h, top = h * (this.random() < 0.34 ? this.random(0.4, 0.7) : this.random(0.88, 1.08)), w = gap * 0.86, d = `M${n(x)} ${n(y + 4)}L${n(x + tilt)} ${n(y - top)}l${n(w * 0.22)} ${n(-h * this.random(0.02, 0.14))}l${n(w * 0.2)} ${n(h * this.random(0.02, 0.1))}l${n(w * 0.26)} ${n(-h * this.random(0, 0.12))}L${n(x + w + tilt)} ${n(y - top + h * this.random(-0.02, 0.1))}L${n(x + w)} ${n(y + 4)}Z`, tone = this.shade(color, this.random(0, 0.2));
      this.obj(d, tone, [[`M${n(x - 9)} ${n(y + 9)}L${n(x + tilt - 9)} ${n(y - h * 1.3)}h${n(w * 0.3 + 9)}L${n(x + w * 0.3)} ${n(y + 9)}Z`, this.shade(tone, 0.36)]], 2.8).line(`M${n(x + w * 0.62)} ${n(y - 6)}l${n(tilt * 0.5)} ${n(-top * 0.5)}`, 1.6, this.shade(tone, 0.55), 0.7);
    }
    return this;
  }
  torii(x: number, base: number, w: number, h: number, color = "#d8452c"): this {
    const t = w * 0.075;
    this.cast(x - w * 0.4, base, w * 0.3).cast(x + w * 0.4, base, w * 0.3);
    for (const s of [-1, 1]) { const px = x + s * w * 0.38; this.obj(`M${n(px - t * 0.62 + s * w * 0.03)} ${n(base)}L${n(px - t * 0.5)} ${n(base - h * 0.9)}h${n(t)}L${n(px + t * 0.62 + s * w * 0.03)} ${n(base)}Z`, color, [[`M${n(px - t)} ${n(base)}V${n(base - h)}h${n(t * 0.8)}V${n(base)}Z`, this.shade(color, 0.42)], [`M${n(px + t * 0.24)} ${n(base)}V${n(base - h)}h${n(t * 0.24)}V${n(base)}Z`, this.lit(color, 0.45)]]).box(px - t * 0.86 + s * w * 0.03, base - h * 0.07, t * 1.72, h * 0.07, "#3d2838", 2.4); }
    this.box(x - w * 0.47, base - h * 0.7, w * 0.94, h * 0.07, color).box(x - w * 0.05, base - h * 0.84, w * 0.1, h * 0.17, "#3d2838").bellMark(x, base - h * 0.765, h * 0.045, "#ffcf5e");
    this.obj(`M${n(x - w * 0.6)} ${n(base - h * 1.03)}Q${n(x)} ${n(base - h * 0.93)} ${n(x + w * 0.6)} ${n(base - h * 1.03)}L${n(x + w * 0.56)} ${n(base - h * 0.89)}Q${n(x)} ${n(base - h * 0.82)} ${n(x - w * 0.56)} ${n(base - h * 0.89)}Z`, color, [["@0,-9", this.lit(color, 0.35)], [`@${n(-w * 0.06)},${n(h * 0.07)}`, this.shade(color, 0.36)]]);
    return this.obj(`M${n(x - w * 0.64)} ${n(base - h * 1.09)}Q${n(x)} ${n(base - h * 0.98)} ${n(x + w * 0.64)} ${n(base - h * 1.09)}L${n(x + w * 0.61)} ${n(base - h * 1.01)}Q${n(x)} ${n(base - h * 0.92)} ${n(x - w * 0.61)} ${n(base - h * 1.01)}Z`, "#3d2838", [["@0,-5", this.lit("#3d2838", 0.24)]]);
  }
  /** A great bell. Every village has one. */
  bell(x: number, y: number, s: number, color = "#c98f35"): this {
    this.line(`M${n(x - s * 0.13)} ${n(y - s * 0.9)}q${n(s * 0.13)} ${n(-s * 0.34)} ${n(s * 0.26)} 0`, s * 0.12, this.shade(color, 0.3));
    this.obj(`M${n(x - s * 0.62)} ${n(y + s)}Q${n(x - s * 0.5)} ${n(y + s * 0.7)} ${n(x - s * 0.48)} ${n(y)}Q${n(x - s * 0.46)} ${n(y - s * 0.86)} ${n(x)} ${n(y - s * 0.92)}Q${n(x + s * 0.46)} ${n(y - s * 0.86)} ${n(x + s * 0.48)} ${n(y)}Q${n(x + s * 0.5)} ${n(y + s * 0.7)} ${n(x + s * 0.62)} ${n(y + s)}Z`, color, [[`M${n(x - s)} ${n(y - s)}H${n(x - s * 0.12)}Q${n(x - s * 0.24)} ${n(y)} ${n(x - s * 0.2)} ${n(y + s)}H${n(x - s)}Z`, this.shade(color, 0.42)], [`M${n(x + s * 0.2)} ${n(y - s * 0.8)}Q${n(x + s * 0.34)} ${n(y)} ${n(x + s * 0.4)} ${n(y + s)}H${n(x + s * 0.26)}Q${n(x + s * 0.22)} ${n(y)} ${n(x + s * 0.1)} ${n(y - s * 0.8)}Z`, "#fff2c4", 0.8]]);
    this.line(`M${n(x - s * 0.55)} ${n(y + s * 0.76)}h${n(s * 1.1)}M${n(x - s * 0.49)} ${n(y + s * 0.22)}h${n(s * 0.98)}M${n(x - s * 0.45)} ${n(y - s * 0.34)}h${n(s * 0.9)}`, s * 0.05, this.shade(color, 0.6));
    for (let c = -2; c <= 2; c++) this.oval(x + c * s * 0.17, y - s * 0.08, s * 0.045, s * 0.045, this.lit(color, 0.5));
    return this;
  }
  /** The way in and out: two heavy posts under a roof. */
  gate(x: number, base: number, w: number, h: number, roof = "#3f7f8b", wood = "#a5482f"): this {
    this.cast(x, base, w);
    for (const s of [-1, 1]) this.box(x + s * w * 0.4 - w * 0.045, base - h * 0.72, w * 0.09, h * 0.72, wood).box(x + s * w * 0.4 - w * 0.065, base - h * 0.07, w * 0.13, h * 0.07, "#3d2838", 2.4);
    for (const s of [-1, 1]) this.obj(`M${n(x + s * w * 0.35)} ${n(base)}V${n(base - h * 0.58)}L${n(x + s * w * 0.24)} ${n(base - h * 0.54)}V${n(base + h * 0.05)}Z`, this.shade("#8a5230", s < 0 ? 0.3 : 0.05), [], 2.4);
    this.box(x - w * 0.5, base - h * 0.7, w, h * 0.09, wood).box(x - w * 0.15, base - h * 0.66, w * 0.3, h * 0.15, "#f7e6c4", 2.4).bellMark(x, base - h * 0.59, h * 0.05, "#c4492d");
    return this.roof(x, base - h * 0.7, w * 1.02, h * 0.3, roof);
  }
  tower(x: number, base: number, w: number, h: number, wood = "#c4492d", roof = "#3f7f8b"): this {
    this.stonework(x - w * 0.6, base - h * 0.16, w * 1.2, h * 0.16, "#bfb09a", h * 0.055);
    const foot = base - h * 0.16, top = base - h * 0.72, deck = base - h * 0.4;
    for (const [a, b] of [[-0.46, -0.4], [0.46, 0.4], [-0.16, -0.14], [0.16, 0.14]] as const) this.obj(`M${n(x + w * a - w * 0.03)} ${n(foot)}L${n(x + w * b - w * 0.03)} ${n(top)}h${n(w * 0.06)}L${n(x + w * a + w * 0.03)} ${n(foot)}Z`, wood, [[`M${n(x + w * a - w * 0.05)} ${n(foot)}L${n(x + w * b - w * 0.05)} ${n(top)}h${n(w * 0.05)}L${n(x + w * a)} ${n(foot)}Z`, this.shade(wood, 0.42)]], 2.4);
    this.line(`M${n(x - w * 0.42)} ${n(foot - 5)}L${n(x + w * 0.4)} ${n(deck)}M${n(x + w * 0.42)} ${n(foot - 5)}L${n(x - w * 0.4)} ${n(deck)}`, w * 0.03, this.shade(wood, 0.4));
    this.glow(x, deck - h * 0.14, w * 0.7, this.mood.lamp, 0.4).bell(x, deck - h * 0.15, w * 0.22);
    this.box(x - w * 0.54, deck, w * 1.08, h * 0.035, wood, 2.6).line(Array.from({ length: 9 }, (_, i) => `M${n(x - w * 0.5 + (w * i) / 8)} ${n(deck)}v${n(-h * 0.05)}`).join(""), 3, this.shade(wood, 0.2)).line(`M${n(x - w * 0.54)} ${n(deck - h * 0.05)}h${n(w * 1.08)}`, 5, wood);
    return this.roof(x, top + 4, w * 0.98, h * 0.13, roof).box(x - w * 0.24, top - h * 0.19, w * 0.48, h * 0.09, "#f7e6c4", 2.4).roof(x, top - h * 0.18, w * 0.56, h * 0.13, roof);
  }

  // ───────────── Things ─────────────

  lantern(x: number, y: number, s: number, color = "#f0602f", on = 0.5): this {
    if (on) this.glow(x, y, s * 3.6, this.mood.lamp, on);
    const d = `M${n(x - s * 0.44)} ${n(y - s)}Q${n(x - s * 1.12)} ${n(y - s * 0.4)} ${n(x - s * 0.8)} ${n(y + s * 0.4)}Q${n(x - s * 0.7)} ${n(y + s * 0.9)} ${n(x - s * 0.4)} ${n(y + s)}H${n(x + s * 0.4)}Q${n(x + s * 0.7)} ${n(y + s * 0.9)} ${n(x + s * 0.8)} ${n(y + s * 0.4)}Q${n(x + s * 1.12)} ${n(y - s * 0.4)} ${n(x + s * 0.44)} ${n(y - s)}Z`;
    this.obj(d, color, [[`@${n(-s * 0.9)},0`, this.shade(color, 0.36)], [`M${n(x - s * 0.1)} ${n(y - s)}Q${n(x + s * 0.7)} ${n(y)} ${n(x + s * 0.1)} ${n(y + s)}H${n(x - s * 0.2)}Q${n(x + s * 0.1)} ${n(y)} ${n(x - s * 0.3)} ${n(y - s)}Z`, "#ffe9a8", on ? 0.75 : 0.3]], Math.min(3, s * 0.12));
    this.line([-0.5, 0, 0.5].map((k) => `M${n(x - s * 0.86 * Math.sqrt(1 - k * k * 0.7))} ${n(y + k * s)}q${n(s * 0.86 * Math.sqrt(1 - k * k * 0.7))} ${n(s * 0.2)} ${n(s * 1.72 * Math.sqrt(1 - k * k * 0.7))} 0`).join(""), Math.max(1, s * 0.06), this.shade(color, 0.6), 0.7);
    return this.box(x - s * 0.46, y - s * 1.18, s * 0.92, s * 0.22, "#3d2838", 1.6).box(x - s * 0.42, y + s * 0.94, s * 0.84, s * 0.2, "#3d2838", 1.6).line(`M${n(x)} ${n(y + s * 1.14)}v${n(s * 0.7)}`, Math.max(1.6, s * 0.12), "#d8452c");
  }
  /** A cord between two points with lanterns hanging from it. */
  lanterns(x1: number, y1: number, x2: number, y2: number, sag: number, count: number, s: number, colors: readonly string[] = ["#f0602f", "#ffd27a"], on = 0.4): this {
    this.line(`M${x1} ${y1}Q${(x1 + x2) / 2} ${(y1 + y2) / 2 + sag * 2} ${x2} ${y2}`, 2.4);
    for (let i = 1; i <= count; i++) { const t = i / (count + 1), y = (1 - t) ** 2 * y1 + 2 * t * (1 - t) * ((y1 + y2) / 2 + sag * 2) + t * t * y2; this.lantern(x1 + (x2 - x1) * t, y + s * 1.3, s, colors[i % colors.length]!, on); }
    return this;
  }
  stoneLantern(x: number, y: number, s: number, color = "#b9ad9c", on = 0.4): this {
    this.cast(x, y, s * 1.6);
    this.obj(`M${n(x - s * 0.55)} ${n(y)}h${n(s * 1.1)}l${n(-s * 0.16)} ${n(-s * 0.24)}h${n(-s * 0.78)}Z`, color).box(x - s * 0.18, y - s * 1.1, s * 0.36, s * 0.88, color).obj(`M${n(x - s * 0.5)} ${n(y - s * 1.1)}h${n(s)}l${n(-s * 0.14)} ${n(s * 0.16)}h${n(-s * 0.72)}Z`, this.lit(color, 0.2)).box(x - s * 0.36, y - s * 1.66, s * 0.72, s * 0.56, color);
    if (on) this.glow(x, y - s * 1.4, s * 1.8, this.mood.lamp, on);
    this.rect(x - s * 0.2, y - s * 1.56, s * 0.4, s * 0.38, on ? "#ffe9a8" : this.shade(color, 0.6));
    return this.obj(`M${n(x - s * 0.84)} ${n(y - s * 1.62)}Q${n(x - s * 0.24)} ${n(y - s * 1.86)} ${n(x - s * 0.1)} ${n(y - s * 2.24)}H${n(x + s * 0.1)}Q${n(x + s * 0.24)} ${n(y - s * 1.86)} ${n(x + s * 0.84)} ${n(y - s * 1.62)}Z`, this.shade(color, 0.16), [[`M${n(x)} ${n(y - s * 2.3)}h${n(s)}v${n(s)}h${n(-s * 0.9)}Z`, this.lit(color, 0.3)]]);
  }
  /** A tall flag on a pole. */
  nobori(x: number, base: number, h: number, color: string, mark = "#fff3d4"): this {
    const w = h * 0.2, top = base - h;
    return this.line(`M${n(x)} ${n(base)}V${n(top - 6)}M${n(x)} ${n(top + 4)}h${n(w + 6)}`, Math.max(3, h * 0.022), "#5c3524")
      .obj(`M${n(x + 3)} ${n(top + 6)}h${n(w)}q${n(w * 0.14)} ${n(h * 0.2)} 0 ${n(h * 0.36)}t${n(-w * 0.06)} ${n(h * 0.34)}l${n(-w * 0.92)} ${n(h * 0.02)}Z`, color, [[`M${n(x)} ${n(top)}h${n(w * 0.34)}q${n(w * 0.14)} ${n(h * 0.36)} ${n(-w * 0.04)} ${n(h * 0.8)}h${n(-w * 0.4)}Z`, this.shade(color, 0.36)], [`M${n(x)} ${n(top + h * 0.62)}h${n(w * 1.3)}v${n(h * 0.05)}h${n(-w * 1.3)}Z`, mark, 0.9]], 2.4)
      .bellMark(x + w * 0.56, top + h * 0.2, w * 0.3, mark);
  }
  /** Hangs from a beam. */
  banner(x: number, y: number, w: number, h: number, color: string, mark = "#ffcf5e"): this {
    return this.obj(`M${n(x - w / 2)} ${n(y)}h${n(w)}v${n(h)}l${n(-w / 2)} ${n(-w * 0.3)}l${n(-w / 2)} ${n(w * 0.3)}Z`, color, [[`M${n(x - w / 2)} ${n(y)}h${n(w * 0.3)}v${n(h)}h${n(-w * 0.3)}Z`, this.shade(color, 0.4)], [`M${n(x + w * 0.3)} ${n(y)}h${n(w * 0.08)}v${n(h)}h${n(-w * 0.08)}Z`, mark, 0.8], [`M${n(x - w * 0.38)} ${n(y)}h${n(w * 0.08)}v${n(h)}h${n(-w * 0.08)}Z`, mark, 0.6]]).box(x - w * 0.58, y - 6, w * 1.16, 10, "#5c3524", 2.4).bellMark(x, y + h * 0.4, w * 0.24, mark);
  }
  crate(x: number, base: number, s: number, color = "#b9824e"): this {
    this.cast(x, base, s * 1.4).box(x - s / 2, base - s, s, s, color);
    return this.line(`M${n(x - s / 2)} ${n(base - s * 0.8)}h${n(s)}M${n(x - s / 2)} ${n(base - s * 0.2)}h${n(s)}M${n(x - s * 0.42)} ${n(base - s * 0.2)}L${n(x + s * 0.42)} ${n(base - s * 0.8)}`, Math.max(2, s * 0.05), this.shade(color, 0.55));
  }
  barrel(x: number, base: number, s: number, color = "#a86a3c"): this {
    this.cast(x, base, s * 1.3).obj(`M${n(x - s * 0.4)} ${n(base)}Q${n(x - s * 0.56)} ${n(base - s * 0.6)} ${n(x - s * 0.4)} ${n(base - s * 1.2)}H${n(x + s * 0.4)}Q${n(x + s * 0.56)} ${n(base - s * 0.6)} ${n(x + s * 0.4)} ${n(base)}Z`, color, [[`M${n(x - s)} ${n(base)}V${n(base - s * 1.3)}H${n(x - s * 0.14)}V${n(base)}Z`, this.shade(color, 0.36)], [`M${n(x + s * 0.18)} ${n(base)}V${n(base - s * 1.3)}h${n(s * 0.12)}V${n(base)}Z`, this.lit(color, 0.5)]]);
    return this.line(`M${n(x - s * 0.5)} ${n(base - s * 0.28)}q${n(s * 0.5)} ${n(s * 0.1)} ${n(s)} 0M${n(x - s * 0.5)} ${n(base - s * 0.92)}q${n(s * 0.5)} ${n(s * 0.1)} ${n(s)} 0`, s * 0.07, "#5a5468");
  }
  /** Kagaribi is known for its pots as well as its bells. */
  pot(x: number, base: number, s: number, color = "#3f8f97"): this {
    this.cast(x, base, s * 1.3).obj(`M${n(x - s * 0.26)} ${n(base)}Q${n(x - s * 0.78)} ${n(base - s * 0.62)} ${n(x - s * 0.3)} ${n(base - s * 1.02)}L${n(x - s * 0.36)} ${n(base - s * 1.22)}H${n(x + s * 0.36)}L${n(x + s * 0.3)} ${n(base - s * 1.02)}Q${n(x + s * 0.78)} ${n(base - s * 0.62)} ${n(x + s * 0.26)} ${n(base)}Z`, "#d79a62", [[`M${n(x - s)} ${n(base - s * 1.4)}H${n(x + s)}V${n(base - s * 0.52)}q${n(-s * 0.2)} ${n(s * 0.3)} ${n(-s * 0.4)} 0t${n(-s * 0.4)} ${n(s * 0.06)}t${n(-s * 0.5)} 0T${n(x - s)} ${n(base - s * 0.5)}Z`, color], [`@${n(-s * 0.7)},0`, this.mood.shadow, 0.34], [`M${n(x + s * 0.16)} ${n(base - s * 0.94)}q${n(s * 0.26)} ${n(s * 0.2)} ${n(s * 0.16)} ${n(s * 0.46)}q${n(s * 0.02)} ${n(-s * 0.3)} ${n(-s * 0.16)} ${n(-s * 0.46)}Z`, "#ffffff", 0.8]]);
    return this;
  }
  chimney(x: number, base: number, w: number, h: number, color = "#b5623f", smoke = 0.6): this {
    if (smoke) this.smoke(x, base - h - w * 0.5, w * 0.8, "#fff6ea", 5, smoke);
    this.obj(`M${n(x - w / 2)} ${n(base)}L${n(x - w * 0.34)} ${n(base - h)}H${n(x + w * 0.34)}L${n(x + w / 2)} ${n(base)}Z`, color, [[`M${n(x - w)} ${n(base)}V${n(base - h)}H${n(x - w * 0.08)}L${n(x - w * 0.12)} ${n(base)}Z`, this.shade(color, 0.36)], [`M${n(x + w * 0.2)} ${n(base - h)}h${n(w * 0.2)}L${n(x + w / 2)} ${n(base)}h${n(-w * 0.16)}Z`, this.lit(color, 0.36)]]);
    let bricks = "";
    for (let r = 1, k = Math.round(h / 15); r < k; r++) { const hw = w * (0.5 - (0.16 * r) / k), y = base - (h * r) / k; bricks += `M${n(x - hw)} ${n(y)}h${n(hw * 2)}`; for (let c = 0; c < 3; c++) bricks += `M${n(x - hw + (hw * 2 * (c + (r % 2 ? 0.5 : 0.9))) / 3)} ${n(y)}v${n(h / k)}`; }
    return this.line(bricks, 1.4, this.shade(color, 0.6), 0.6).box(x - w * 0.42, base - h - w * 0.1, w * 0.84, w * 0.18, this.shade(color, 0.3)).glow(x, base - h - w * 0.1, w * 0.9, "#ff8a3c", 0.5);
  }
  dummy(x: number, base: number, h: number): this {
    this.cast(x, base, h * 0.5).box(x - h * 0.03, base - h * 0.7, h * 0.06, h * 0.7, "#8a5230").box(x - h * 0.3, base - h * 0.62, h * 0.6, h * 0.05, "#8a5230");
    return this.obj(`M${n(x - h * 0.12)} ${n(base - h * 0.24)}Q${n(x - h * 0.17)} ${n(base - h * 0.46)} ${n(x - h * 0.12)} ${n(base - h * 0.68)}H${n(x + h * 0.12)}Q${n(x + h * 0.17)} ${n(base - h * 0.46)} ${n(x + h * 0.12)} ${n(base - h * 0.24)}Z`, "#e0bb72", [[`M${n(x - h * 0.2)} ${n(base)}V${n(base - h)}H${n(x - h * 0.05)}V${n(base)}Z`, this.shade("#e0bb72", 0.34)]]).line(`M${n(x - h * 0.15)} ${n(base - h * 0.36)}h${n(h * 0.3)}M${n(x - h * 0.15)} ${n(base - h * 0.56)}h${n(h * 0.3)}`, h * 0.024, "#c4492d")
      .obj(`M${n(x - h * 0.1)} ${n(base - h * 0.8)}a${n(h * 0.1)} ${n(h * 0.11)} 0 1 0 ${n(h * 0.2)} 0a${n(h * 0.1)} ${n(h * 0.11)} 0 1 0 ${n(-h * 0.2)} 0Z`, "#f0dcae", [[`M${n(x - h * 0.1)} ${n(base - h)}h${n(h * 0.06)}v${n(h * 0.3)}h${n(-h * 0.06)}Z`, this.shade("#f0dcae", 0.3)]]);
  }
  target(x: number, y: number, r: number): this {
    const c = (q: number) => `M${n(x - q)} ${n(y)}a${n(q)} ${n(q)} 0 1 0 ${n(q * 2)} 0a${n(q)} ${n(q)} 0 1 0 ${n(-q * 2)} 0Z`;
    this.line(`M${n(x - r * 0.5)} ${n(y + r * 0.6)}l${n(-r * 0.4)} ${n(r * 1.3)}M${n(x + r * 0.5)} ${n(y + r * 0.6)}l${n(r * 0.4)} ${n(r * 1.3)}`, r * 0.14, "#7a4a30");
    return this.obj(c(r), "#f3dfb4", [[`@${n(-r * 1.5)},0`, this.shade("#f3dfb4", 0.3)], [c(r * 0.72), "#d8452c"], [c(r * 0.46), "#fff3d4"], [c(r * 0.2), "#d8452c"]]).line(`M${n(x + r * 0.08)} ${n(y - r * 0.05)}l${n(r * 0.9)} ${n(-r * 0.5)}`, r * 0.07, "#5c3524");
  }
  /** A blade in a rack or on a wall. The point lies at the end of `angle`. */
  blade(x: number, y: number, l: number, angle: number, wrap = "#c4492d"): this {
    this.group(`translate(${n(x)} ${n(y)}) rotate(${n(angle)})`, () => this.obj(`M0 ${n(-l * 0.026)}Q${n(l * 0.6)} ${n(-l * 0.05)} ${n(l)} ${n(-l * 0.09)}Q${n(l * 0.9)} ${n(l * 0.02)} 0 ${n(l * 0.03)}Z`, "#cfd8e8", [[`M0 ${n(l * 0.004)}Q${n(l * 0.6)} ${n(-l * 0.01)} ${n(l)} ${n(-l * 0.07)}V${n(l * 0.1)}H0Z`, "#ffffff"]], 2).box(-l * 0.3, -l * 0.03, l * 0.3, l * 0.06, wrap, 2).box(-l * 0.02, -l * 0.06, l * 0.035, l * 0.12, "#e2a740", 2));
    return this;
  }
  group(transform: string, draw: () => void): this {
    const before = this.body;
    this.body = "";
    draw();
    this.body = `${before}<g transform="${transform}">${this.body}</g>`;
    return this;
  }
  /** Shelves full of rolled scrolls. */
  scrolls(x: number, y: number, w: number, h: number, rows: number, colors: readonly string[], wood = "#8a5230"): this {
    this.obj(`M${n(x)} ${n(y)}h${n(w)}v${n(h)}h${n(-w)}Z`, this.shade(wood, 0.62));
    const rh = h / rows, r = Math.min(rh * 0.2, 13);
    for (let i = 0; i < rows; i++) {
      const floor = y + rh * (i + 1) - 6;
      for (let px = x + r + 7, k = 0; px < x + w - r - 5; k++) {
        if (this.random() < 0.13) { px += r * 2.4; continue; }
        const c = colors[Math.floor(this.random(0, colors.length))]!, stack = this.random() < 0.6 ? 2 : 1;
        for (let s = 0; s < stack; s++) { const cy = floor - r - s * r * 1.9, cx = px + (s % 2) * r * 0.9; this.obj(`M${n(cx - r)} ${n(cy)}a${n(r)} ${n(r)} 0 1 0 ${n(r * 2)} 0a${n(r)} ${n(r)} 0 1 0 ${n(-r * 2)} 0Z`, "#fff0cf", [[`M${n(cx - r)} ${n(cy - r)}h${n(r * 0.7)}v${n(r * 2)}h${n(-r * 0.7)}Z`, this.shade("#fff0cf", 0.3)]], 1.8).oval(cx, cy, r * 0.45, r * 0.45, c); }
        px += r * 2.15;
      }
      this.box(x - 4, floor, w + 8, 8, wood, 2);
    }
    return this.box(x - 7, y - 8, w + 14, 11, wood, 2.4).box(x - 7, y - 4, 10, h + 8, wood, 2.4).box(x + w - 3, y - 4, 10, h + 8, wood, 2.4);
  }
  /** A room: back wall, posts, and a floor of boards that run towards the viewer. */
  room(floor: number, wall: string, boards: string, wood = "#7a4a30", posts: readonly number[] = [130, 540, 1060, 1470]): this {
    this.rect(0, 0, W, floor, this.linear([[0, this.shade(wall, 0.55)], [0.5, wall], [1, this.shade(wall, 0.12)]])).rect(0, floor, W, H - floor, this.linear([[0, this.shade(boards, 0.32)], [0.4, boards], [1, this.shade(boards, 0.3)]]));
    let seams = "", shine = "";
    for (let i = -16; i <= 16; i++) { const a = 800 + i * 62, b = 800 + i * 190; seams += `M${a} ${floor}L${b} ${H}`; if (i % 2) shine += `M${a + 6} ${floor}L${b + 18} ${H}`; }
    this.line(seams, 3, this.shade(boards, 0.65), 0.6).line(shine, 2.5, this.lit(boards, 0.6), 0.35).box(-9, floor - 20, W + 18, 22, wood);
    for (const x of posts) this.box(x - 17, 0, 34, floor + 5, wood);
    return this.box(-9, 74, W + 18, 32, wood).box(-9, 0, W + 18, 24, this.shade(wood, 0.3)).rect(0, 106, W, 120, this.linear([[0, this.mood.shadow, 0.5], [1, this.mood.shadow, 0]]));
  }
  /** Sunlight through a window, lying on the floor. */
  sunbeam(x: number, y: number, w: number, floor: number, strength = 0.3): this {
    this.path(`M${n(x)} ${n(y)}h${n(w)}L${n(x + w - 190)} ${n(floor + 150)}H${n(x - 330)}Z`, this.linear([[0, this.mood.sun, strength], [1, this.mood.sun, 0.03]]));
    return this.path(`M${n(x - 180)} ${n(floor + 46)}h${n(w * 1.2)}l-90 ${n(96)}h${n(-w * 1.3)}Z`, this.mood.sun, strength * 1.2);
  }
  chain(x: number, y1: number, y2: number, s: number, color: string): this {
    for (let y = y1, i = 0; y < y2; y += s * 1.5, i++) this.body += `<ellipse cx="${x}" cy="${n(y)}" rx="${n(i % 2 ? s * 0.25 : s * 0.6)}" ry="${s}" fill="none" stroke="${this.mood.ink}" stroke-width="${n(s * 0.62)}"/><ellipse cx="${x}" cy="${n(y)}" rx="${n(i % 2 ? s * 0.25 : s * 0.6)}" ry="${s}" fill="none" stroke="${color}" stroke-width="${n(s * 0.34)}"/>`;
    return this;
  }
  /** Water, or molten slag. */
  stream(points: readonly Pt[], from: number, to: number, color: string, shine: string): this {
    const side = (k: number) => points.map(([x, y], i) => `${n(x + (k * (from + ((to - from) * i) / (points.length - 1))) / 2)} ${n(y)}`), d = `M${side(-1).join("L")}L${side(1).reverse().join("L")}Z`;
    return this.obj(d, color, [[`@${n(-from * 0.6)},0`, this.shade(color, 0.3), 0.7], [`@${n(from * 0.7)},4`, shine, 0.6]], 2.4);
  }
  anvil(x: number, base: number, s: number): this {
    this.cast(x, base, s * 1.8).box(x - s * 0.42, base - s * 0.62, s * 0.84, s * 0.62, "#7a4a30");
    return this.obj(`M${n(x - s)} ${n(base - s * 1.2)}H${n(x + s * 0.8)}V${n(base - s * 1.02)}L${n(x + s * 0.3)} ${n(base - s * 0.86)}V${n(base - s * 0.74)}L${n(x + s * 0.5)} ${n(base - s * 0.6)}H${n(x - s * 0.5)}L${n(x - s * 0.3)} ${n(base - s * 0.74)}V${n(base - s * 0.88)}Q${n(x - s * 0.7)} ${n(base - s * 0.92)} ${n(x - s)} ${n(base - s * 1.2)}Z`, "#6d7492", [[`M${n(x - s)} ${n(base - s * 1.3)}H${n(x + s)}v${n(s * 0.18)}H${n(x - s)}Z`, "#c9d2e6"], [`M${n(x - s)} ${n(base)}V${n(base - s * 1.1)}H${n(x - s * 0.1)}V${n(base)}Z`, this.shade("#6d7492", 0.36)]]);
  }
  /** Armour on its stand. */
  armour(x: number, base: number, h: number, color: string, trim = "#e2a740"): this {
    this.cast(x, base, h * 0.5).box(x - h * 0.03, base - h * 0.4, h * 0.06, h * 0.4, "#7a4a30").box(x - h * 0.18, base - h * 0.05, h * 0.36, h * 0.05, "#7a4a30");
    for (const i of [2, 1, 0]) this.obj(`M${n(x - h * (0.17 + i * 0.015))} ${n(base - h * (0.38 - i * 0.075))}H${n(x + h * (0.17 + i * 0.015))}v${n(h * 0.085)}H${n(x - h * (0.17 + i * 0.015))}Z`, color, [[`M${n(x - h)} ${n(base)}V${n(base - h)}H${n(x - h * 0.05)}V${n(base)}Z`, this.shade(color, 0.36)], [`M${n(x - h)} ${n(base - h * (0.305 - i * 0.075))}h${n(h * 2)}v${n(h * 0.012)}h${n(-h * 2)}Z`, trim]], 2.4);
    this.obj(`M${n(x - h * 0.2)} ${n(base - h * 0.66)}Q${n(x)} ${n(base - h * 0.6)} ${n(x + h * 0.2)} ${n(base - h * 0.66)}L${n(x + h * 0.15)} ${n(base - h * 0.36)}H${n(x - h * 0.15)}Z`, color, [[`M${n(x - h)} ${n(base)}V${n(base - h)}H${n(x - h * 0.06)}V${n(base)}Z`, this.shade(color, 0.36)], [`M${n(x + h * 0.08)} ${n(base - h)}h${n(h * 0.05)}v${n(h)}h${n(-h * 0.05)}Z`, this.lit(color, 0.5)]]).bellMark(x, base - h * 0.5, h * 0.045, trim);
    for (const d of [-1, 1]) this.obj(`M${n(x + d * h * 0.15)} ${n(base - h * 0.67)}Q${n(x + d * h * 0.32)} ${n(base - h * 0.67)} ${n(x + d * h * 0.31)} ${n(base - h * 0.46)}L${n(x + d * h * 0.19)} ${n(base - h * 0.49)}Z`, this.shade(color, d < 0 ? 0.3 : 0), [], 2.4);
    this.obj(`M${n(x - h * 0.12)} ${n(base - h * 0.74)}Q${n(x - h * 0.13)} ${n(base - h * 0.96)} ${n(x)} ${n(base - h * 0.97)}Q${n(x + h * 0.13)} ${n(base - h * 0.96)} ${n(x + h * 0.12)} ${n(base - h * 0.74)}L${n(x + h * 0.17)} ${n(base - h * 0.7)}H${n(x - h * 0.17)}Z`, color, [[`M${n(x - h)} ${n(base)}V${n(base - h)}H${n(x - h * 0.04)}V${n(base)}Z`, this.shade(color, 0.36)]]);
    return this.obj(`M${n(x - h * 0.02)} ${n(base - h * 0.88)}Q${n(x - h * 0.15)} ${n(base - h * 0.95)} ${n(x - h * 0.14)} ${n(base - h * 1.1)}Q${n(x - h * 0.06)} ${n(base - h * 0.96)} ${n(x)} ${n(base - h * 0.95)}Q${n(x + h * 0.06)} ${n(base - h * 0.96)} ${n(x + h * 0.14)} ${n(base - h * 1.1)}Q${n(x + h * 0.15)} ${n(base - h * 0.95)} ${n(x + h * 0.02)} ${n(base - h * 0.88)}Z`, trim, [], 2.4);
  }
  /** Rolls of cloth on a shelf. */
  cloth(x: number, y: number, w: number, colors: readonly string[]): this {
    const k = colors.length, s = w / k;
    colors.forEach((c, i) => { const r = s * 0.42, cx = x + s * (i + 0.5); this.obj(`M${n(cx - r)} ${n(y - r)}a${n(r)} ${n(r)} 0 1 1 ${n(r * 2)} 0V${n(y + s * 0.5)}q${n(-r)} ${n(r * 0.4)} ${n(-r * 2)} 0Z`, c, [[`M${n(cx - r)} ${n(y - r * 2)}h${n(r * 0.7)}v${n(s * 2)}h${n(-r * 0.7)}Z`, this.shade(c, 0.36)]], 2.2).oval(cx, y - r, r * 0.4, r * 0.4, this.lit(c, 0.6)); });
    return this;
  }
  tent(x: number, base: number, w: number, h: number, color: string): this {
    this.cast(x, base, w * 1.1);
    return this.obj(`M${n(x - w / 2)} ${n(base)}Q${n(x - w * 0.16)} ${n(base - h * 0.5)} ${n(x)} ${n(base - h)}Q${n(x + w * 0.16)} ${n(base - h * 0.5)} ${n(x + w / 2)} ${n(base)}Z`, color, [[`M${n(x - w)} ${n(base)}V${n(base - h)}H${n(x)}L${n(x - w * 0.1)} ${n(base)}Z`, this.shade(color, 0.36)], [`M${n(x - w * 0.5)} ${n(base - h * 0.12)}Q${n(x)} ${n(base - h * 0.02)} ${n(x + w * 0.5)} ${n(base - h * 0.12)}v${n(h * 0.06)}Q${n(x)} ${n(base + h * 0.05)} ${n(x - w * 0.5)} ${n(base - h * 0.06)}Z`, "#fff0cf", 0.7]]).obj(`M${n(x - w * 0.12)} ${n(base)}Q${n(x - w * 0.02)} ${n(base - h * 0.4)} ${n(x + w * 0.02)} ${n(base - h * 0.62)}Q${n(x + w * 0.08)} ${n(base - h * 0.3)} ${n(x + w * 0.16)} ${n(base)}Z`, this.shade(color, 0.7), [], 2.4).line(`M${n(x)} ${n(base - h)}l${n(-w * 0.05)} ${n(-h * 0.14)}M${n(x)} ${n(base - h)}l${n(w * 0.05)} ${n(-h * 0.14)}`, 5, "#5c3524");
  }
  fire(x: number, base: number, s: number, glow = 0.7): this {
    this.glow(x, base - s * 0.5, s * 4.4, "#ff9a3c", glow);
    const t = (w: number, h: number, dx: number) => `M${n(x - w + dx)} ${n(base)}Q${n(x - w * 1.3 + dx)} ${n(base - h * 0.45)} ${n(x - w * 0.2 + dx)} ${n(base - h)}Q${n(x + w * 0.1 + dx)} ${n(base - h * 0.62)} ${n(x + w * 0.5 + dx)} ${n(base - h * 0.76)}Q${n(x + w * 1.4 + dx)} ${n(base - h * 0.34)} ${n(x + w + dx)} ${n(base)}Z`;
    return this.obj(t(s * 0.5, s * 1.4, 0), "#e8482a", [[t(s * 0.36, s * 1.02, s * 0.03), "#ff9a3c"], [t(s * 0.2, s * 0.62, s * 0.05), "#ffe9a0"]]);
  }

  // ───────────── For battlefields ─────────────

  /** Falling water with foam at its foot. */
  falls(x: number, top: number, bottom: number, w: number, color = "#dff6f4", deep = "#7cc3d2"): this {
    const streaks = Array.from({ length: Math.max(4, Math.round(w / 9)) }, () => { const at = x + this.random(-0.5, 0.46) * w, t = this.random(1.6, 5), y = top + this.random(-0.05, 0.5) * (bottom - top), l = this.random(0.3, 0.8) * (bottom - top); return [`M${n(at)} ${n(y)}q${n(t)} ${n(l * 0.5)} 0 ${n(l)}q${n(-t)} ${n(-l * 0.5)} 0 ${n(-l)}Z`, this.random() > 0.4 ? deep : "#ffffff", 0.7] as const; });
    this.obj(`M${n(x - w * 0.42)} ${n(top)}Q${n(x)} ${n(top - w * 0.12)} ${n(x + w * 0.42)} ${n(top)}Q${n(x + w * 0.5)} ${n(top + w * 0.3)} ${n(x + w * 0.54)} ${n(bottom)}H${n(x - w * 0.54)}Q${n(x - w * 0.5)} ${n(top + w * 0.3)} ${n(x - w * 0.42)} ${n(top)}Z`, color, [[`M${n(x - w)} ${n(top - w)}h${n(w * 0.72)}V${n(bottom)}h${n(-w * 0.72)}Z`, deep, 0.5], ...streaks], 0);
    for (let i = 0; i < 5; i++) this.oval(x + (i - 2) * w * 0.25, bottom - this.random(0, 6), w * this.random(0.16, 0.24), w * this.random(0.07, 0.12), "#ffffff", 0.7);
    return this;
  }
  /** One of the first kilns: a round hill of bricks with a mouth. `gone` says how much of its top is missing. */
  dome(x: number, base: number, w: number, h: number, color: string, gone = 0, lean = 0): this {
    const top = base - h, cut = base - h * (1 - gone), half = (y: number) => (w / 2) * Math.sqrt(Math.max(0, 1 - ((base - y) / h) ** 2.4)), jag = gone ? Array.from({ length: 9 }, (_, i) => { const t = i / 8 - 0.5; return `L${n(x + t * 2 * half(cut))} ${n(cut + (i % 2 ? h * 0.07 : 0) + (t + lean) * h * 0.22 + this.random(-6, 6))}`; }).join("") : `Q${n(x - w * 0.2)} ${n(top)} ${n(x)} ${n(top)}Q${n(x + w * 0.2)} ${n(top)} ${n(x + half(cut))} ${n(cut)}`;
    let courses = "", joints = "";
    for (let y = base - 15, r = 0; y > top; y -= 17, r++) { const l = half(y); courses += `M${n(x - l)} ${n(y)}h${n(l * 2)}v2.4h${n(-l * 2)}Z`; for (let bx = x - l + (r % 2) * 17; bx < x + l; bx += 34) joints += `M${n(bx)} ${n(y)}h2.4v17h-2.4Z`; }
    const m = w * 0.2, mh = h * 0.42;
    this.cast(x, base, w * 1.05).obj(`M${n(x - w / 2)} ${n(base)}Q${n(x - w / 2)} ${n(base - h * 0.4)} ${n(x - half(cut))} ${n(cut)}${jag}Q${n(x + w / 2)} ${n(base - h * 0.4)} ${n(x + w / 2)} ${n(base)}Z`, color, [[`M${n(x - w)} ${n(base)}V${n(top)}H${n(x - w * 0.16)}Q${n(x - w * 0.3)} ${n(base - h * 0.4)} ${n(x - w * 0.2)} ${n(base)}Z`, this.shade(color, 0.4)], [`M${n(x + w * 0.3)} ${n(top)}Q${n(x + w * 0.42)} ${n(base - h * 0.4)} ${n(x + w * 0.38)} ${n(base)}H${n(x + w)}V${n(top)}Z`, this.lit(color, 0.4)], [courses + joints, this.shade(color, 0.55), 0.55]], 4);
    return this.obj(`M${n(x - m)} ${n(base)}V${n(base - mh * 0.5)}Q${n(x - m)} ${n(base - mh)} ${n(x)} ${n(base - mh)}Q${n(x + m)} ${n(base - mh)} ${n(x + m)} ${n(base - mh * 0.5)}V${n(base)}Z`, this.shade(color, 0.86), [[`M${n(x + m * 0.6)} ${n(base)}V${n(base - mh)}H${n(x + m * 2)}V${n(base)}Z`, this.shade(color, 0.6)]], 4);
  }
  /** A brass rod with rings, which calls the lightning. */
  rod(x: number, base: number, h: number, brass = "#d9a441", on = 0.6): this {
    const w = h * 0.045;
    this.cast(x, base, h * 0.3).obj(`M${n(x - w * 2.4)} ${n(base)}l${n(w * 0.9)} ${n(-h * 0.09)}h${n(w * 3)}l${n(w * 0.9)} ${n(h * 0.09)}Z`, "#6a6690").box(x - w * 0.5, base - h * 0.86, w, h * 0.78, brass, 2.4);
    for (const [k, r] of [[0.3, 1.5], [0.38, 1.3], [0.46, 1.1], [0.74, 1.7]] as const) this.obj(`M${n(x - w * r)} ${n(base - h * k)}q${n(w * r)} ${n(w * 0.9)} ${n(w * r * 2)} 0v${n(w * 0.7)}q${n(-w * r)} ${n(w * 0.9)} ${n(-w * r * 2)} 0Z`, this.lit(brass, 0.25), [[`M${n(x - w * r)} ${n(base - h)}h${n(w * r * 0.7)}v${n(h)}h${n(-w * r * 0.7)}Z`, this.shade(brass, 0.4)]], 2.2);
    if (on) this.glow(x, base - h * 0.93, h * 0.34, this.mood.lamp, on);
    return this.oval(x, base - h * 0.89, w * 1.1, w * 1.1, this.shade(brass, 0.3)).oval(x + w * 0.16, base - h * 0.895, w * 0.86, w * 0.86, this.lit(brass, 0.5)).obj(`M${n(x - w * 0.4)} ${n(base - h * 0.92)}L${n(x)} ${n(base - h * 1.06)}L${n(x + w * 0.4)} ${n(base - h * 0.92)}Z`, this.lit(brass, 0.4), [], 2);
  }
  /** A cord with strips of cloth that the wind pulls to one side. */
  streamers(x1: number, y1: number, x2: number, y2: number, count: number, l: number, colors: readonly string[], blow = 1): this {
    const sag = Math.abs(x2 - x1) * 0.1;
    this.line(`M${n(x1)} ${n(y1)}Q${n((x1 + x2) / 2)} ${n((y1 + y2) / 2 + sag)} ${n(x2)} ${n(y2)}`, 3, "#6b4a4a");
    for (let i = 1; i <= count; i++) {
      const t = i / (count + 1), x = x1 + (x2 - x1) * t, y = (1 - t) ** 2 * y1 + 2 * t * (1 - t) * ((y1 + y2) / 2 + sag) + t * t * y2, k = l * this.random(0.8, 1.15), w = l * 0.17, c = colors[i % colors.length]!;
      this.obj(`M${n(x)} ${n(y)}q${n(blow * k * 0.3)} ${n(k * 0.34)} ${n(blow * k * 0.62)} ${n(k * 0.3)}t${n(blow * k * 0.4)} ${n(k * 0.22)}l${n(-blow * w * 0.3)} ${n(w)}q${n(-blow * k * 0.24)} ${n(-k * 0.2)} ${n(-blow * k * 0.42)} ${n(-k * 0.16)}q${n(-blow * k * 0.4)} ${n(k * 0.06)} ${n(-blow * k * 0.62)} ${n(-k * 0.34)}Z`, c, [[`@${n(blow * w * 0.2)},${n(w * 0.55)}`, this.shade(c, 0.3)]], 2);
    }
    return this;
  }
  /** Reeds in a bunch, some with brown heads. */
  reeds(x: number, y: number, h: number, count: number, color: string, lean = 0, heads = "#8a5238"): this {
    for (let i = 0; i < count; i++) {
      const bx = x + (i - count / 2) * h * 0.07 + this.random(-4, 4), k = h * this.random(0.6, 1.05), dx = lean * k + this.random(-0.16, 0.16) * k, w = h * 0.026;
      this.obj(`M${n(bx - w)} ${n(y)}Q${n(bx + dx * 0.2 - w)} ${n(y - k * 0.6)} ${n(bx + dx)} ${n(y - k)}Q${n(bx + dx * 0.3 + w)} ${n(y - k * 0.5)} ${n(bx + w)} ${n(y)}Z`, i % 2 ? color : this.shade(color, 0.3), [], 1.4);
      if (i % 3 === 1) this.group(`translate(${n(bx + dx * 0.72)} ${n(y - k * 0.84)}) rotate(${n(dx / k * 40)})`, () => this.obj(`M${n(-w * 1.5)} 0q0 ${n(-h * 0.02)} ${n(w * 1.5)} ${n(-h * 0.02)}t${n(w * 1.5)} ${n(h * 0.02)}v${n(h * 0.14)}q0 ${n(h * 0.02)} ${n(-w * 1.5)} ${n(h * 0.02)}t${n(-w * 1.5)} ${n(-h * 0.02)}Z`, heads, [], 1.6));
    }
    return this;
  }
  /** A fern that opens like a hand. */
  fern(x: number, y: number, r: number, color: string, count = 7, from = -2.7, to = -0.45): this {
    for (let i = 0; i < count; i++) {
      const a = from + ((to - from) * i) / (count - 1) + this.random(-0.06, 0.06), k = r * this.random(0.8, 1.08), at = (t: number): Pt => [x + Math.cos(a) * k * t, y + Math.sin(a) * k * t + k * 0.42 * t * t * Math.abs(Math.cos(a))], c = i % 2 ? color : this.shade(color, 0.24);
      let l = "", back = "";
      for (let j = 0; j <= 9; j++) { const t = j / 9, [px, py] = at(t), w = r * 0.12 * Math.sin(Math.PI * (0.12 + t * 0.88)) ** 0.7, nx = -Math.sin(a), ny = Math.cos(a); l += `L${n(px + nx * w * (j % 2 ? 1 : 0.42))} ${n(py + ny * w * (j % 2 ? 1 : 0.42))}`; back = `L${n(px - nx * w * (j % 2 ? 1 : 0.42))} ${n(py - ny * w * (j % 2 ? 1 : 0.42))}${back}`; }
      this.obj(`M${n(x)} ${n(y)}${l}${back}Z`, c, [], 1.6);
    }
    return this;
  }
  /** Tall grass, all bent the same way. */
  blades(x: number, y: number, h: number, count: number, color: string, lean = 0.4): this {
    let a = "", b = "";
    for (let i = 0; i < count; i++) { const bx = x + (i / count - 0.5) * h * 1.6, k = h * this.random(0.5, 1.05), dx = k * lean * this.random(0.7, 1.4), w = h * 0.035, d = `M${n(bx - w)} ${n(y)}Q${n(bx)} ${n(y - k * 0.7)} ${n(bx + dx)} ${n(y - k)}Q${n(bx + w * 1.6)} ${n(y - k * 0.6)} ${n(bx + w)} ${n(y)}Z`; if (i % 2) a += d; else b += d; }
    return this.path(b, this.shade(color, 0.34)).path(a, color);
  }
  /** Paint for what stands close to the viewer: the colour, deep in shadow. */
  close = (c: string, t = 0.62) => mix(c, dark(this.mood.shadow, 0.34), t);
  mix = mix;

  /** How much is painted beyond the edges, as a part of the picture. The page shows such a picture larger by twice as much, so that it can move without showing where it ends. */
  bleed = 0;
  /** Only what was drawn, for pictures that are laid on top of others. */
  toString(): string { const b = this.bleed; return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${n(-W * b)} ${n(-H * b)} ${n(W * (1 + 2 * b))} ${n(H * (1 + 2 * b))}" preserveAspectRatio="xMidYMid slice"><defs>${this.defs}</defs>${this.body}</svg>\n`; }
}
export { dark, light, mix };
