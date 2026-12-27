import { dark, light, mix } from "../apps/web/src/art/pen.ts";

// Tools for scenes: 1600 × 900, one light, three depths.

export const W = 1600, H = 900;
const n = (x: number) => String(Math.round(x * 10) / 10);

export class Scene {
  private body = "";
  private defs = "";
  private ids = 0;
  private seed: number;
  /** Distance fades everything towards this colour. */
  private readonly haze: string;
  constructor(seed: number, haze: string) { this.seed = seed; this.haze = haze; }

  /** Repeatable, so that building the art twice gives the same files. */
  random(from = 0, to = 1): number {
    this.seed = (this.seed * 1103515245 + 12345) % 2147483648;
    return from + (this.seed / 2147483648) * (to - from);
  }
  far = (color: string, distance: number) => mix(color, this.haze, distance);

  linear(stops: readonly (readonly [number, string, number?])[], vertical = true): string {
    const id = `g${this.ids++}`;
    this.defs += `<linearGradient id="${id}" x1="0" y1="0" x2="${vertical ? 0 : 1}" y2="${vertical ? 1 : 0}">${stops.map(([o, c, a = 1]) => `<stop offset="${o}" stop-color="${c}" stop-opacity="${a}"/>`).join("")}</linearGradient>`;
    return `url(#${id})`;
  }
  radial(stops: readonly (readonly [number, string, number?])[]): string {
    const id = `g${this.ids++}`;
    this.defs += `<radialGradient id="${id}">${stops.map(([o, c, a = 1]) => `<stop offset="${o}" stop-color="${c}" stop-opacity="${a}"/>`).join("")}</radialGradient>`;
    return `url(#${id})`;
  }

  path(d: string, fill: string, opacity = 1): this { this.body += `<path d="${d}" fill="${fill}"${opacity < 1 ? ` opacity="${opacity}"` : ""}/>`; return this; }
  line(d: string, width: number, color: string, opacity = 1): this { this.body += `<path d="${d}" fill="none" stroke="${color}" stroke-width="${width}" stroke-linecap="round" stroke-linejoin="round"${opacity < 1 ? ` opacity="${opacity}"` : ""}/>`; return this; }
  rect(x: number, y: number, w: number, h: number, fill: string, opacity = 1): this { return this.path(`M${n(x)} ${n(y)}h${n(w)}v${n(h)}h${n(-w)}Z`, fill, opacity); }
  oval(x: number, y: number, rx: number, ry: number, fill: string, opacity = 1): this { this.body += `<ellipse cx="${n(x)}" cy="${n(y)}" rx="${n(rx)}" ry="${n(ry)}" fill="${fill}"${opacity < 1 ? ` opacity="${opacity}"` : ""}/>`; return this; }

  // ───────────── Light ─────────────

  private glows = new Map<string, string>();
  glow(x: number, y: number, r: number, color = "#ffb45c", strength = 0.5, squash = 1): this {
    const key = `${color}${strength}`, fill = this.glows.get(key) ?? this.radial([[0, color, strength], [0.35, color, strength * 0.45], [1, color, 0]]);
    this.glows.set(key, fill);
    return this.oval(x, y, r, r * squash, fill);
  }
  sky(stops: readonly (readonly [number, string])[]): this { return this.rect(0, 0, W, H, this.linear(stops)); }
  stars(count: number, below: number): this {
    for (let i = 0; i < count; i++) this.oval(this.random(0, W), this.random(0, below), this.random(0.7, 2), this.random(0.7, 2), "#fff3dc", this.random(0.25, 0.85));
    return this;
  }
  moon(x: number, y: number, r: number, color = "#ffe9bf"): this {
    this.glow(x, y, r * 3.2, color, 0.34).oval(x, y, r, r, color);
    for (const [dx, dy, s] of [[-0.35, -0.2, 0.22], [0.2, 0.3, 0.28], [0.3, -0.35, 0.14], [-0.15, 0.45, 0.12]] as const) this.oval(x + dx * r, y + dy * r, s * r, s * r * 0.86, dark(color, 0.18), 0.5);
    return this.path(`M${x - r * 0.2} ${y - r * 0.98}A${r} ${r} 0 0 0 ${x - r * 0.2} ${y + r * 0.98}A${r * 1.35} ${r * 1.35} 0 0 1 ${x - r * 0.2} ${y - r * 0.98}Z`, dark(color, 0.35), 0.35);
  }
  /** A band of mist, thickest in the middle. */
  mist(y: number, height: number, color = this.haze, strength = 0.55): this { return this.rect(0, y, W, height, this.linear([[0, color, 0], [0.5, color, strength], [1, color, 0]])); }
  cloud(x: number, y: number, w: number, color: string, opacity = 0.5): this {
    return this.path(`M${n(x)} ${n(y)}q${n(w * 0.1)} ${n(-w * 0.07)} ${n(w * 0.22)} ${n(-w * 0.03)}q${n(w * 0.1)} ${n(-w * 0.1)} ${n(w * 0.26)} ${n(-w * 0.03)}q${n(w * 0.12)} ${n(-w * 0.06)} ${n(w * 0.24)} ${n(w * 0.02)}q${n(w * 0.16)} ${n(-w * 0.02)} ${n(w * 0.28)} ${n(w * 0.04)}q${n(-w * 0.4)} ${n(w * 0.05)} ${n(-w)} 0Z`, color, opacity);
  }
  /** Darkens the edges, and the floor in front, so that the middle draws the eye. */
  frame(strength = 0.7): this {
    return this.rect(0, 0, W, H, this.radial([[0.45, "#07050f", 0], [1, "#07050f", strength]])).rect(0, H * 0.82, W, H * 0.18, this.linear([[0, "#07050f", 0], [1, "#07050f", strength]]));
  }

  // ───────────── Land ─────────────

  ridge(y: number, height: number, fill: string, steps = 14, sharp = true): this {
    let d = `M0 ${H}L0 ${n(y - this.random(0, height))}`;
    for (let i = 1; i <= steps; i++) {
      const x = (W * i) / steps, top = y - this.random(0, height) * (i % 2 ? 1 : 0.35);
      d += sharp ? `L${n(x - W / steps / 2 + this.random(-14, 14))} ${n(top + this.random(-height * 0.12, height * 0.12))}L${n(x)} ${n(top)}` : `Q${n(x - W / steps / 2)} ${n(top - this.random(0, height * 0.3))} ${n(x)} ${n(top)}`;
    }
    return this.path(`${d}L${W} ${H}Z`, fill);
  }
  ground(y: number, top: string, bottom: string): this { return this.rect(0, y, W, H - y, this.linear([[0, top], [1, bottom]])); }
  /** A paved way that widens towards the viewer. */
  road(x: number, y: number, top: number, bottom: number, color: string): this {
    this.path(`M${x - top} ${y}L${x + top} ${y}L${x + bottom} ${H}L${x - bottom} ${H}Z`, color);
    for (let r = 0; r < 9; r++) {
      const t = (r / 9) ** 1.7, u = ((r + 1) / 9) ** 1.7, y1 = y + (H - y) * t, y2 = y + (H - y) * u, half = top + (bottom - top) * t, next = top + (bottom - top) * u, count = 7;
      for (let c = 0; c < count; c++) {
        const shift = r % 2 ? 0.5 : 0, a = ((c + shift) / count) * 2 - 1, b = Math.min(1, ((c + 1 + shift) / count) * 2 - 1);
        this.path(`M${n(x + half * a + 2)} ${n(y1 + 1.5)}L${n(x + half * b - 2)} ${n(y1 + 1.5)}L${n(x + next * b - 3)} ${n(y2 - 1.5)}L${n(x + next * a + 3)} ${n(y2 - 1.5)}Z`, this.random() > 0.5 ? light(color, this.random(0.03, 0.12)) : dark(color, this.random(0.05, 0.2)));
      }
    }
    return this;
  }
  rock(x: number, y: number, s: number, color: string): this {
    return this.path(`M${n(x - s)} ${y}L${n(x - s * 0.8)} ${n(y - s * 0.6)}L${n(x - s * 0.2)} ${n(y - s)}L${n(x + s * 0.5)} ${n(y - s * 0.8)}L${n(x + s)} ${y}Z`, color).path(`M${n(x - s * 0.2)} ${n(y - s)}L${n(x + s * 0.5)} ${n(y - s * 0.8)}L${n(x + s)} ${y}L${n(x + s * 0.2)} ${y}Z`, light(color, 0.18));
  }
  grass(x: number, y: number, s: number, color: string): this {
    for (let i = 0; i < 7; i++) this.line(`M${n(x + i * s * 0.12)} ${y}q${n(this.random(-s * 0.2, s * 0.1))} ${n(-s * 0.4)} ${n(this.random(-s * 0.4, s * 0.4))} ${n(-s * this.random(0.6, 1))}`, 3, color);
    return this;
  }
  cedar(x: number, y: number, h: number, color: string): this {
    this.rect(x - h * 0.022, y - h * 0.5, h * 0.044, h * 0.5, dark(color, 0.3));
    for (let i = 0; i < 7; i++) {
      const t = i / 7, w = h * (0.05 + t * 0.17), top = y - h + h * 0.8 * t, drop = h * 0.2;
      this.path(`M${n(x)} ${n(top)}Q${n(x + w * 0.4)} ${n(top + drop * 0.6)} ${n(x + w)} ${n(top + drop)}Q${n(x + w * 0.5)} ${n(top + drop * 0.86)} ${n(x + w * 0.3)} ${n(top + drop * 1.08)}Q${n(x)} ${n(top + drop * 0.85)} ${n(x - w * 0.3)} ${n(top + drop * 1.08)}Q${n(x - w * 0.5)} ${n(top + drop * 0.86)} ${n(x - w)} ${n(top + drop)}Q${n(x - w * 0.4)} ${n(top + drop * 0.6)} ${n(x)} ${n(top)}Z`, i % 2 ? color : dark(color, 0.12));
    }
    return this;
  }
  /** A trunk that wanders, with branches. Leaves in clumps if a colour is given. */
  tree(x: number, y: number, h: number, bark: string, leaves?: string): this {
    const branch = (px: number, py: number, angle: number, len: number, w: number, depth: number): void => {
      const ex = px + Math.cos(angle) * len, ey = py + Math.sin(angle) * len, bend = this.random(-0.2, 0.2) * len;
      this.line(`M${n(px)} ${n(py)}Q${n((px + ex) / 2 + bend)} ${n((py + ey) / 2)} ${n(ex)} ${n(ey)}`, w, bark);
      if (leaves && depth <= 1) for (let i = 0; i < 5; i++) this.oval(ex + this.random(-h * 0.1, h * 0.1), ey + this.random(-h * 0.06, h * 0.05), this.random(h * 0.05, h * 0.1), this.random(h * 0.03, h * 0.06), i % 3 ? leaves : i % 2 ? light(leaves, 0.18) : dark(leaves, 0.25));
      if (depth > 0) for (const turn of [-0.55, 0.45, ...(depth > 1 ? [-0.1] : [])]) branch(ex, ey, angle + turn + this.random(-0.2, 0.2), len * this.random(0.6, 0.78), w * 0.62, depth - 1);
    };
    branch(x, y, -Math.PI / 2 + this.random(-0.12, 0.12), h * 0.36, h * 0.075, 3);
    return this;
  }

  // ───────────── Things people built ─────────────

  roof(x: number, y: number, w: number, h: number, color: string): this {
    const l = x - w / 2, r = x + w / 2, o = w * 0.09 + 6;
    this.path(`M${n(l - o)} ${n(y - 10)}Q${n(l + w * 0.14)} ${n(y - 2)} ${n(x - w * 0.24)} ${n(y - h)}L${n(x + w * 0.24)} ${n(y - h)}Q${n(r - w * 0.14)} ${n(y - 2)} ${n(r + o)} ${n(y - 10)}L${n(r + o - 5)} ${n(y + 5)}Q${n(x)} ${n(y + 13)} ${n(l - o + 5)} ${n(y + 5)}Z`, color);
    const tiles = Math.max(6, Math.round(w / 17));
    for (let i = 1; i < tiles; i++) { const t = i / tiles - 0.5; this.line(`M${n(x + t * w * 0.48)} ${n(y - h + 2)}Q${n(x + t * w * 0.62)} ${n(y - h * 0.35)} ${n(x + t * (w + o * 1.3))} ${n(y + 3)}`, 1.8, dark(color, 0.4), 0.8); }
    this.line(`M${n(x - w * 0.26)} ${n(y - h)}L${n(x + w * 0.26)} ${n(y - h)}`, Math.max(5, h * 0.14), light(color, 0.14));
    return this.line(`M${n(l - o)} ${n(y - 8)}Q${n(x)} ${n(y + 8)} ${n(r + o)} ${n(y - 8)}`, 3, light(color, 0.35), 0.8);
  }
  /** A paper window with light behind it. */
  shoji(x: number, y: number, w: number, h: number, lit: string, bars: string): this {
    this.rect(x, y, w, h, lit);
    for (let i = 0; i <= 3; i++) this.line(`M${n(x + (w * i) / 3)} ${n(y)}v${n(h)}`, 2.4, bars);
    for (let i = 0; i <= 3; i++) this.line(`M${n(x)} ${n(y + (h * i) / 3)}h${n(w)}`, 2.4, bars);
    return this;
  }
  house(x: number, base: number, w: number, o: { floors?: number; wall: string; roof: string; lit?: string; sign?: string }): this {
    const { floors = 1, wall, roof, lit = "#ffbe68", sign } = o, fh = w * 0.4;
    for (let f = 0; f < floors; f++) {
      const fw = w * (1 - f * 0.2), y = base - f * (fh + w * 0.13);
      this.rect(x - fw / 2, y - fh, fw, fh, this.linear([[0, dark(wall, 0.35)], [1, wall]]));
      const windows = f === 0 ? 3 : 2, ww = (fw * 0.74) / windows;
      for (let i = 0; i < windows; i++) {
        const wx = x - fw * 0.4 + (i * fw * 0.8) / windows + (fw * 0.8 / windows - ww) / 2;
        if (this.random() > 0.2) this.glow(wx + ww / 2, y - fh * 0.42, ww * 1.2, lit, 0.3).shoji(wx, y - fh * 0.72, ww * 0.86, f === 0 ? fh * 0.72 : fh * 0.46, lit, dark(wall, 0.45));
        else this.shoji(wx, y - fh * 0.72, ww * 0.86, f === 0 ? fh * 0.72 : fh * 0.46, dark(wall, 0.5), dark(wall, 0.65));
      }
      this.line(`M${n(x - fw / 2)} ${n(y - fh)}V${n(y)}M${n(x + fw / 2)} ${n(y - fh)}V${n(y)}`, Math.max(4, w * 0.025), dark(wall, 0.55));
      this.rect(x - fw / 2 - 4, y - fh * 0.06, fw + 8, fh * 0.07, dark(wall, 0.5));
      this.roof(x, y - fh + 4, fw * 1.1, w * 0.2, roof);
    }
    if (sign) this.rect(x - w * 0.16, base - fh - 2, w * 0.32, fh * 0.2, sign).line(`M${n(x - w * 0.1)} ${n(base - fh + fh * 0.08)}h${n(w * 0.06)}M${n(x - w * 0.01)} ${n(base - fh + fh * 0.03)}v${n(fh * 0.1)}M${n(x + w * 0.05)} ${n(base - fh + fh * 0.08)}h${n(w * 0.06)}`, 3, "#f3e9d5");
    return this;
  }
  lantern(x: number, y: number, s: number, color = "#ff9d45"): this {
    this.glow(x, y, s * 4.2, color, 0.5).oval(x, y, s * 0.8, s, this.radial([[0, "#fff0c4"], [0.55, "#ffbf62"], [1, color]]));
    for (const k of [-0.5, 0, 0.5]) this.line(`M${n(x - s * 0.8 * Math.sqrt(1 - k * k))} ${n(y + k * s)}q${n(s * 0.8 * Math.sqrt(1 - k * k))} ${n(s * 0.18)} ${n(s * 1.6 * Math.sqrt(1 - k * k))} 0`, Math.max(1, s * 0.06), "#a8481f", 0.7);
    return this.rect(x - s * 0.4, y - s * 1.12, s * 0.8, s * 0.2, "#2a1626").rect(x - s * 0.4, y + s * 0.92, s * 0.8, s * 0.2, "#2a1626").line(`M${n(x)} ${n(y + s * 1.12)}v${n(s * 0.6)}`, Math.max(1.5, s * 0.1), "#d2432f");
  }
  /** A cord between two points with lanterns hanging from it. */
  lanterns(x1: number, y1: number, x2: number, y2: number, sag: number, count: number, s: number): this {
    this.line(`M${x1} ${y1}Q${(x1 + x2) / 2} ${(y1 + y2) / 2 + sag * 2} ${x2} ${y2}`, 2.4, "#1a1020");
    for (let i = 1; i <= count; i++) { const t = i / (count + 1), y = (1 - t) ** 2 * y1 + 2 * t * (1 - t) * ((y1 + y2) / 2 + sag * 2) + t * t * y2; this.lantern(x1 + (x2 - x1) * t, y + s * 1.3, s); }
    return this;
  }
  stoneLantern(x: number, y: number, s: number, color: string): this {
    this.glow(x, y - s * 1.5, s * 2.6, "#ffb45c", 0.5);
    this.path(`M${n(x - s * 0.5)} ${y}h${n(s)}l${n(-s * 0.16)} ${n(-s * 0.22)}h${n(-s * 0.68)}Z`, color).rect(x - s * 0.17, y - s * 1.1, s * 0.34, s * 0.9, dark(color, 0.12)).path(`M${n(x - s * 0.46)} ${n(y - s * 1.1)}h${n(s * 0.92)}l${n(-s * 0.1)} ${n(-s * 0.14)}h${n(-s * 0.72)}Z`, light(color, 0.1));
    this.rect(x - s * 0.34, y - s * 1.74, s * 0.68, s * 0.5, dark(color, 0.3)).rect(x - s * 0.22, y - s * 1.68, s * 0.44, s * 0.4, "#ffd58a");
    return this.path(`M${n(x - s * 0.72)} ${n(y - s * 1.7)}Q${n(x - s * 0.2)} ${n(y - s * 1.86)} ${n(x)} ${n(y - s * 2.3)}Q${n(x + s * 0.2)} ${n(y - s * 1.86)} ${n(x + s * 0.72)} ${n(y - s * 1.7)}Z`, light(color, 0.08));
  }
  chimney(x: number, base: number, w: number, h: number, color: string): this {
    this.path(`M${n(x - w / 2)} ${base}L${n(x - w * 0.32)} ${n(base - h)}L${n(x + w * 0.32)} ${n(base - h)}L${n(x + w / 2)} ${base}Z`, color).path(`M${n(x + w * 0.1)} ${base}L${n(x + w * 0.12)} ${n(base - h)}L${n(x + w * 0.32)} ${n(base - h)}L${n(x + w / 2)} ${base}Z`, light(color, 0.14));
    for (const t of [0.25, 0.5, 0.75]) this.line(`M${n(x - w * (0.5 - 0.18 * t))} ${n(base - h * t)}h${n(w * (1 - 0.36 * t))}`, 3, dark(color, 0.4));
    this.rect(x - w * 0.4, base - h - w * 0.12, w * 0.8, w * 0.14, dark(color, 0.3)).glow(x, base - h - w * 0.1, w * 1.7, "#ff7a2d", 0.6);
    for (let i = 0; i < 4; i++) this.cloud(x + i * w * 0.5 - w * 0.4, base - h - w * (0.5 + i * 0.7), w * (1.2 + i * 0.7), "#5a4560", 0.34 - i * 0.06);
    return this;
  }
  /** A great bell. Every village has one. */
  bell(x: number, y: number, s: number, color = "#b9832f"): this {
    const shape = `M${n(x - s * 0.62)} ${n(y + s)}Q${n(x - s * 0.5)} ${n(y + s * 0.7)} ${n(x - s * 0.48)} ${n(y)}Q${n(x - s * 0.46)} ${n(y - s * 0.86)} ${n(x)} ${n(y - s * 0.92)}Q${n(x + s * 0.46)} ${n(y - s * 0.86)} ${n(x + s * 0.48)} ${n(y)}Q${n(x + s * 0.5)} ${n(y + s * 0.7)} ${n(x + s * 0.62)} ${n(y + s)}Z`;
    this.line(`M${n(x - s * 0.13)} ${n(y - s * 0.9)}q${n(s * 0.13)} ${n(-s * 0.34)} ${n(s * 0.26)} 0`, s * 0.1, dark(color, 0.3));
    this.path(shape, this.linear([[0, dark(color, 0.55)], [0.55, color], [0.8, light(color, 0.55)], [1, color]], false));
    this.line(`M${n(x - s * 0.55)} ${n(y + s * 0.76)}h${n(s * 1.1)}M${n(x - s * 0.49)} ${n(y + s * 0.22)}h${n(s * 0.98)}M${n(x - s * 0.45)} ${n(y - s * 0.34)}h${n(s * 0.9)}`, s * 0.05, dark(color, 0.5));
    for (let r = 0; r < 2; r++) for (let c = -2; c <= 2; c++) this.oval(x + c * s * 0.17, y - s * 0.18 + r * s * 0.2, s * 0.04, s * 0.04, light(color, 0.4));
    return this;
  }
  tower(x: number, base: number, w: number, h: number, wood: string, roof: string): this {
    const top = base - h, open = h * 0.3;
    for (const [a, b] of [[-0.5, -0.36], [0.5, 0.36], [-0.17, -0.13], [0.17, 0.13]] as const) this.line(`M${n(x + w * a)} ${base}L${n(x + w * b)} ${n(top)}`, w * 0.055, wood);
    for (const t of [0.12, 0.34, 0.56]) this.line(`M${n(x - w * (0.5 - 0.14 * t))} ${n(base - h * t)}h${n(w * (1 - 0.28 * t))}M${n(x - w * 0.46)} ${n(base - h * t)}L${n(x + w * 0.4)} ${n(base - h * (t + 0.2))}`, w * 0.032, dark(wood, 0.2));
    this.rect(x - w * 0.47, top + open, w * 0.94, h * 0.035, light(wood, 0.12)).glow(x, top + open * 0.6, w * 0.9, "#ffb45c", 0.55).bell(x, top + open * 0.58, w * 0.25);
    return this.roof(x, top, w * 1.15, h * 0.17, roof).roof(x, top - h * 0.15, w * 0.6, h * 0.13, roof);
  }
  fence(y: number, h: number, color: string, from = 0, to = W): this {
    for (let x = from; x < to; x += 46) this.path(`M${x} ${y}v${n(-h)}l18 -14l18 14v${n(h)}Z`, this.random() > 0.5 ? color : dark(color, 0.14)).line(`M${x + 30} ${n(y - h + 4)}V${y}`, 2, light(color, 0.2), 0.6);
    return this.rect(from, y - h * 0.72, to - from, h * 0.1, dark(color, 0.35)).rect(from, y - h * 0.26, to - from, h * 0.1, dark(color, 0.35));
  }
  chain(x: number, y1: number, y2: number, s: number, color: string): this {
    for (let y = y1, i = 0; y < y2; y += s * 1.5, i++) this.body += `<ellipse cx="${x}" cy="${n(y)}" rx="${n(i % 2 ? s * 0.25 : s * 0.6)}" ry="${s}" fill="none" stroke="${color}" stroke-width="${n(s * 0.34)}"/>`;
    return this;
  }
  banner(x: number, y: number, w: number, h: number, color: string): this {
    this.path(`M${x} ${y}h${w}v${h}l${-w / 2} ${-w * 0.36}l${-w / 2} ${w * 0.36}Z`, this.linear([[0, light(color, 0.1)], [1, dark(color, 0.4)]])).rect(x - 8, y - 7, w + 16, 9, "#2a1a22");
    return this.bell(x + w / 2, y + h * 0.4, w * 0.24, "#e2a740");
  }

  toString(): string { return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" preserveAspectRatio="xMidYMid slice"><defs>${this.defs}</defs>${this.body}</svg>\n`; }
}
