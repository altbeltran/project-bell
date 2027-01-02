import { Container, Graphics } from "pixi.js";
import type { Element } from "@bell/engine";
import type { AuraId } from "../art/auras.ts";
import { TONES } from "../fx/brush.ts";
import type { Tones } from "../fx/brush.ts";
import { clamp, lerp } from "../motion/bend.ts";

// The auras of art/auras.ts, alive: flames that climb, water that circles, lightning that never strikes twice the same way.
// Everything is drawn anew for every frame, on the grid of the characters: the feet are at 0, 0 and the head is at -610.

export const TONE_OF: Record<AuraId, Element | "none"> = { flames: "ember", currents: "tide", sparks: "storm", stones: "stone", leaves: "thorn", echoes: "none" };

const TAU = Math.PI * 2, wave = (x: number) => Math.sin(x * TAU);
/** The same number for the same seed, between 0 and 1. */
const chance = (seed: number) => { const x = Math.sin(seed * 127.1 + 11.7) * 43758.5453; return x - Math.floor(x); };
const between = (a: number, b: number, seed: number) => a + (b - a) * chance(seed);

/** One side of a body of fire, from the ground to the top: where each tongue leaves it, and where its tip is. */
interface Tongue { root: [number, number]; tip: [number, number]; next: [number, number]; id: number }

export class Aura {
  /** One half is behind the body, the other one in front of it. */
  readonly behind = new Graphics();
  readonly before = new Graphics();
  /** 0 is out, 1 is how it burns all the time. It may be more for a moment. */
  power = 0;
  private readonly kind: AuraId;
  private readonly tones: Tones;
  private clock = 0;
  constructor(kind: AuraId) { this.kind = kind; this.tones = TONES[TONE_OF[kind]]; }

  update(dt: number): void {
    this.clock += dt;
    const { behind, before } = this;
    behind.clear(); before.clear();
    if (this.power < 0.02) return;
    behind.alpha = before.alpha = clamp(this.power * 1.6, 0, 1);
    this[this.kind]();
  }
  addTo(under: Container, over: Container): void { under.addChild(this.behind); over.addChild(this.before); }
  destroy(): void { this.behind.destroy(); this.before.destroy(); }

  // ───────────── What several of them are made of ─────────────

  /** Light around the whole body, in steps, as it is painted. */
  private glow(color: string, strength = 1): void {
    const beat = 1 + 0.03 * wave(this.clock * 0.9), p = Math.min(1.5, this.power);
    for (const [r, a] of [[0.94, 0.07], [0.8, 0.08], [0.66, 0.09]] as const) this.behind.ellipse(0, -300, 250 * r * beat * (0.8 + 0.2 * p), 390 * r * beat * (0.8 + 0.2 * p)).fill({ color, alpha: a * strength });
  }
  /** A body of fire. Its tongues climb all the time: each of them is born at the ground and dies at the top. */
  private blaze(color: string, alpha: number, size: number, rough: number, speed: number, seed: number): void {
    const t = this.clock, n = 7, flow = t * speed + seed, first = Math.floor(flow), part = flow - first, strong = 0.66 + 0.34 * this.power, tall = 650 * strong * size, g = this.behind;
    const wide = (k: number) => (84 + 74 * size * Math.sin(Math.PI * Math.min(1, k * 0.86 + 0.16))) * (1 - 0.7 * Math.max(0, k - 0.55) / 0.45) * (0.74 + 0.26 * this.power);
    const side = (s: 1 | -1): Tongue[] => Array.from({ length: n }, (_, i) => {
      const a = clamp((i - 1 + part) / (n - 1), 0, 1), b = clamp((i + part) / (n - 1), 0, 1), id = i - first + (s > 0 ? 500 : 0) + seed * 90, grow = rough * between(0.6, 1.25, id) * (0.45 + 0.9 * Math.sin(Math.PI * clamp(a * 0.9 + 0.12, 0, 1)));
      const sway = wave(t * 1.3 + a * 0.9 + seed) * 9 * a, at = (k: number): [number, number] => [s * wide(k) + sway, 8 - tall * k];
      const next = at(b); return { root: at(a), next, tip: [next[0] + s * grow * 0.72, next[1] - grow * 1.25], id };
    });
    const left = side(-1), right = side(1), crown = wave(t * 1.7 + seed) * 16;
    g.moveTo(0, 20).quadraticCurveTo(-60, 20, left[0]!.root[0], left[0]!.root[1]);
    for (const { root, tip, next } of left) g.quadraticCurveTo(lerp(root[0], tip[0], 0.5) - rough * 0.5, lerp(root[1], tip[1], 0.42), tip[0], tip[1]).quadraticCurveTo(next[0] + 4, lerp(tip[1], next[1], 0.45), next[0], next[1]);
    const a = left.at(-1)!.next, b = right.at(-1)!.next, top = 8 - tall * (1.13 + 0.05 * wave(t * 2.3 + seed));
    g.quadraticCurveTo(a[0] * 0.7, a[1] - 50, crown, top).quadraticCurveTo(b[0] * 0.9, b[1] - 46, b[0], b[1]);
    for (const { root, tip, next } of [...right].reverse()) g.quadraticCurveTo(next[0] - 4, lerp(tip[1], next[1], 0.45), tip[0], tip[1]).lineTo(tip[0], tip[1]).quadraticCurveTo(lerp(root[0], tip[0], 0.5) + rough * 0.5, lerp(root[1], tip[1], 0.42), root[0], root[1]);
    g.quadraticCurveTo(60, 20, 0, 20).fill({ color, alpha });
  }
  /** Small tongues around the feet. */
  private hem(colors: readonly string[], n: number, tall: number): void {
    for (const [layer, color] of colors.entries()) for (let i = 0; i < n; i++) {
      const a = (i + 0.5) / n, x = lerp(-150, 150, a), near = Math.sin(a * Math.PI), y = 6 + near * 20, h = tall * (0.6 + 0.4 * this.power) * (1 - layer * 0.3) * (0.62 + 0.38 * wave(this.clock * between(1.6, 2.6, i) + chance(i * 3.1))) * (1.15 - near * 0.5), w = (17 - layer * 5) * (1 + 0.3 * chance(i)), lean = wave(this.clock * 1.1 + i * 0.3) * 8 - x * 0.05;
      this.before.moveTo(x - w, y).quadraticCurveTo(x - w * 1.15, y - h * 0.5, x + lean, y - h).quadraticCurveTo(x + w * 1.1, y - h * 0.45, x + w, y).quadraticCurveTo(x, y + w * 0.5, x - w, y).fill({ color, alpha: 0.9 });
    }
  }
  /** Little things that rise beside the body and get smaller. */
  private rising(n: number, seconds: number, draw: (g: Graphics, x: number, y: number, size: number, id: number) => void): void {
    for (let i = 0; i < n; i++) {
      const life = this.clock / (seconds * between(0.8, 1.3, i)) + chance(i * 7.7), turn = Math.floor(life), k = life - turn, id = i + turn * 31, s = i % 2 ? 1 : -1, x = s * between(96, 205, id) * (1 - k * 0.25) + wave(k * 1.4 + chance(id)) * 15;
      draw(i % 3 ? this.behind : this.before, x, -20 - k * between(420, 690, id + 0.5), Math.sin(Math.PI * Math.min(1, k * 1.15 + 0.08)) * between(0.7, 1.25, id + 0.3) * (0.7 + 0.3 * this.power), id);
    }
  }
  /** A ribbon on a tilted ring around the body. What is at the back is drawn behind it. */
  private ribbon(y: number, rx: number, ry: number, from: number, long: number, width: number, layers: readonly (readonly [color: string, size: number, up: number, alpha: number])[], tilt = 0): void {
    const n = 18, points = Array.from({ length: n + 1 }, (_, i) => { const a = (from - (long * i) / n) * TAU, x = Math.cos(a) * rx; return { x, y: y + Math.sin(a) * ry + x * tilt, front: Math.sin(a) > 0, w: width * Math.sin(Math.PI * Math.min(1, (i / n) ** 0.6 * 0.93 + 0.07)) * (0.72 + 0.28 * Math.sin(a)) }; });
    for (const [color, size, up, alpha] of layers) for (let i = 0; i < n;) {
      let j = i; while (j < n && points[j]!.front === points[i]!.front) j++;
      const line = points.slice(i, j + 1), g = points[i]!.front ? this.before : this.behind, rim = (s: 1 | -1) => line.map((p): [number, number] => [p.x, p.y - p.w * up + (s * p.w * size) / 2]);
      if (line.length > 1) g.poly([...rim(-1), ...rim(1).reverse()].flat()).fill({ color, alpha });
      i = j;
    }
  }
  /** Somewhere on a slow way around the body, with a place on the ring for each. */
  private around(n: number, speed: number, draw: (g: Graphics, x: number, y: number, size: number, i: number) => void): void {
    for (let i = 0; i < n; i++) { const a = (i / n + this.clock * speed * between(0.85, 1.15, i)) * TAU, s = Math.sin(a), high = lerp(-60, -560, chance(i * 5.3)); draw(s > 0 ? this.before : this.behind, Math.cos(a) * between(172, 226, i), high + s * 24 + wave(this.clock * 0.35 + chance(i)) * 16, 0.82 + 0.2 * s, i); }
  }

  // ───────────── One for each way to shine ─────────────

  protected flames(): void {
    const { deep, base, light, core } = this.tones;
    // While it burns quietly, one can see through it
    const thick = clamp(0.5 + 0.5 * this.power, 0.5, 1.15);
    this.glow(base); this.blaze(deep, 0.72 * thick, 1, 66, 1.5, 0); this.blaze(base, 0.68 * thick, 0.84, 54, 1.8, 0.37); this.blaze(light, 0.56 * thick, 0.62, 42, 2.1, 0.71); if (this.power > 1) this.blaze(core, Math.min(0.85, (this.power - 1) * 1.6), 0.5, 24, 2.3, 0.2);
    this.rising(9, 1.5, (g, x, y, s, id) => { const lean = wave(chance(id)) * 8; for (const [color, q] of [[base, 1], [light, 0.56]] as const) { const w = 11 * s * q, h = 34 * s * q; g.moveTo(x, y + w).bezierCurveTo(x - w * 1.5, y, x - w * 0.5, y - h * 0.5, x + lean * s, y - h).bezierCurveTo(x + w * 0.9, y - h * 0.5, x + w * 1.5, y, x, y + w).fill({ color, alpha: 0.95 }); } });
    this.hem([deep, base, light], 11, 74);
  }
  protected currents(): void {
    const { deep, base, light, core } = this.tones, t = this.clock, water = [[deep, 1, 0, 0.92], [base, 0.66, 0.1, 0.95], [core, 0.16, 0.26, 0.95]] as const;
    this.glow(base); this.blaze(base, 0.3, 0.94, 34, 0.9, 0.1); this.blaze(light, 0.3, 0.7, 26, 1.1, 0.5);
    for (const [y, rx, ry, speed, from, w, tilt] of [[-46, 214, 44, 0.42, 0, 66, 0], [-46, 214, 44, 0.42, 0.5, 66, 0], [-245, 196, 46, -0.34, 0.2, 52, -0.1], [-440, 184, 42, 0.38, 0.6, 46, 0.13]] as const) this.ribbon(y + wave(t * 0.4 + from) * 8, rx, ry, t * speed + from, speed < 0 ? -0.4 : 0.4, w * (0.75 + 0.25 * this.power), water, tilt);
    this.rising(8, 2.1, (g, x, y, s) => { const r = 8 * s; g.moveTo(x, y - r * 2.1).quadraticCurveTo(x + r * 1.1, y - r * 0.4, x + r, y + r * 0.2).arc(x, y + r * 0.2, r, 0, Math.PI).quadraticCurveTo(x - r * 1.1, y - r * 0.4, x, y - r * 2.1).fill({ color: base, alpha: 0.95 }).circle(x + r * 0.35, y, r * 0.3).fill({ color: light }); });
  }
  protected sparks(): void {
    const { deep, base, light, core } = this.tones, beat = Math.floor(this.clock * 13);
    this.glow(base); this.blaze(deep, 0.3, 0.98, 46, 2.4, 0); this.blaze(base, 0.34, 0.8, 34, 2.8, 0.4);
    const bolt = (g: Graphics, from: [number, number], to: [number, number], w: number, seed: number) => {
      const n = 7, line = Array.from({ length: n + 1 }, (_, i): [number, number] => { const k = i / n, wild = i % n ? between(-1, 1, seed + i * 1.7) * 32 : 0; return [lerp(from[0], to[0], k) + wild, lerp(from[1], to[1], k) + wild * 0.35]; });
      for (const [color, q, alpha] of [[base, 3, 0.35], [deep, 1.7, 0.95], [core, 0.75, 1]] as const) { g.moveTo(...line[0]!); for (const p of line.slice(1)) g.lineTo(...p); g.stroke({ color, width: w * q, alpha, join: "miter" }); }
    };
    // Each of them stays for two beats, and not all change at once
    for (let i = 0; i < 5; i++) {
      const seed = Math.floor((beat + i) / 2) * 17.3 + i * 5; if (chance(seed + 0.4) > 0.55 + 0.3 * this.power) continue;
      const s = i % 2 ? 1 : -1, low = between(-250, -10, seed), high = low - between(200, 340, seed + 1);
      bolt(i < 3 ? this.behind : this.before, [s * between(120, 200, seed + 2), low], [s * between(92, 190, seed + 3), Math.max(-640, high)], i < 3 ? 7 : 4, seed);
    }
    for (let i = 0; i < 2; i++) { const seed = beat * 3.7 + i * 9; bolt(this.before, [between(-190, 0, seed), between(2, 24, seed + 1)], [between(10, 200, seed + 2), between(2, 24, seed + 3)], 3.4, seed); }
    this.rising(8, 0.9, (g, x, y, s) => { const r = 9 * s; g.poly([x, y - r * 1.6, x + r * 0.4, y - r * 0.3, x + r * 1.1, y, x + r * 0.4, y + r * 0.3, x, y + r * 1.6, x - r * 0.4, y + r * 0.3, x - r * 1.1, y, x - r * 0.4, y - r * 0.3]).fill({ color: light }); });
  }
  protected stones(): void {
    const { ink, deep, base, light, core } = this.tones, t = this.clock;
    this.glow(light); this.blaze(base, 0.34, 0.92, 30, 0.8, 0.3); this.blaze(light, 0.4, 0.7, 24, 1, 0.6);
    // Dust that runs around the feet
    for (let i = 0; i < 10; i++) { const a = (i / 10 + t * 0.16) * TAU, s = Math.sin(a), r = between(22, 40, i) * (0.85 + 0.15 * wave(t * 0.8 + i * 0.3)); (s > 0 ? this.before : this.behind).ellipse(Math.cos(a) * 158, 4 + s * 26, r * 1.2, r * 0.7).fill({ color: base, alpha: 0.6 }); }
    this.around(9, 0.11, (g, x, y, size, i) => {
      const r = between(20, 40, i * 2.3) * size * (0.85 + 0.15 * this.power), turn = t * between(-0.5, 0.5, i) + i, corner = (q: number, k = 1): [number, number] => { const a = (q / 6) * TAU + turn, l = r * between(0.8, 1.2, i * 7 + q) * k; return [x + Math.cos(a) * l, y + Math.sin(a) * l]; };
      const rim = Array.from({ length: 6 }, (_, q) => corner(q)); g.poly(rim.flat()).fill(deep).stroke({ color: ink, width: 4.5, join: "round" }).poly([...rim.slice(3), rim[0]!, corner(1.5, 0.15)].flat()).fill(base).poly([rim[4]!, rim[5]!, corner(4.6, 0.3)].flat()).fill(light);
    });
    this.rising(7, 2.4, (g, x, y, s) => { const r = 5.5 * s; g.poly([x - r, y, x, y - r * 1.2, x + r, y - r * 0.2, x + r * 0.3, y + r]).fill({ color: core }); });
  }
  protected leaves(): void {
    const { deep, base, light, core } = this.tones, t = this.clock;
    this.glow(base); this.blaze(base, 0.24, 0.94, 30, 1.2, 0.6);
    for (const [y, rx, speed, from, tilt] of [[-40, 200, 0.62, 0, 0], [-210, 190, 0.52, 0.35, -0.12], [-370, 180, 0.58, 0.7, 0.1], [-520, 150, 0.66, 0.1, -0.08]] as const) this.ribbon(y, rx, 42, t * speed + from, 0.5, 24 * (0.7 + 0.3 * this.power), [[deep, 1, 0, 0.6], [light, 0.62, 0, 0.9], [core, 0.26, 0, 0.95]], tilt);
    this.around(13, 0.4, (g, x, y, size, i) => {
      const r = between(19, 31, i * 1.9) * size, turn = t * between(1.2, 3, i) + i, flat = 0.3 + 0.28 * Math.abs(wave(t * 0.7 + chance(i))), at = (q: number, w: number): [number, number] => [x + Math.cos(turn) * q * r - Math.sin(turn) * w * r, y + Math.sin(turn) * q * r + Math.cos(turn) * w * r];
      const a = at(-1, 0), b = at(1.1, 0), up = at(0, -flat * 2), low = at(0, flat * 2);
      g.moveTo(...a).quadraticCurveTo(...up, ...b).quadraticCurveTo(...low, ...a).fill(i % 3 ? base : light).moveTo(...a).quadraticCurveTo(...low, ...b).lineTo(...a).fill({ color: deep });
    });
  }
  protected echoes(): void {
    const { ink, base, light, core } = this.tones, t = this.clock;
    this.glow(base); this.blaze(light, 0.34, 0.9, 30, 1, 0.3);
    // What a bell leaves in the air: rings that grow, fade, and are never quite closed
    for (let i = 0; i < 4; i++) { const k = (t * 0.42 + i / 4) % 1, r = 70 + k * 200, open = 0.5 + i * 1.7 + t * 0.3; this.behind.moveTo(Math.cos(open) * r, -330 + Math.sin(open) * r).arc(0, -330, r, open, open + TAU * 0.86).stroke({ color: i % 2 ? light : base, width: 22 * (1 - k) + 4, alpha: 0.95 * Math.sin(Math.PI * Math.min(1, k * 0.9 + 0.1)) }); }
    for (const q of [0, 0.5]) { const k = (t * 0.5 + q) % 1; this.before.ellipse(0, 4, 60 + 170 * k, 8 + 22 * k).stroke({ color: light, width: 5 * (1 - k) + 1, alpha: 1 - k }); }
    this.around(6, 0.13, (g, x, y, size, i) => {
      const r = 26 * size, swing = wave(t * 1.1 + chance(i)) * 0.4, c = Math.cos(swing), s = Math.sin(swing), at = (q: number, w: number): [number, number] => [x + (q * c - w * s) * r, y + (q * s + w * c) * r];
      g.circle(...at(0.1, 1), r * 0.26).fill(base).stroke({ color: ink, width: 3 }).moveTo(...at(-1, 0.8)).quadraticCurveTo(...at(-0.7, 0.3), ...at(-0.6, -0.4)).quadraticCurveTo(...at(-0.5, -1.2), ...at(0, -1.25)).quadraticCurveTo(...at(0.5, -1.2), ...at(0.6, -0.4)).quadraticCurveTo(...at(0.7, 0.3), ...at(1, 0.8)).closePath().fill(base).stroke({ color: ink, width: 4, join: "round" });
      g.moveTo(...at(-0.3, 0.5)).quadraticCurveTo(...at(-0.32, -0.6), ...at(-0.05, -0.95)).stroke({ color: core, width: 4, cap: "round" });
    });
    this.rising(8, 1.9, (g, x, y, s) => { const r = 9 * s; g.poly([x, y - r * 1.5, x + r * 0.5, y, x, y + r * 1.5, x - r * 0.5, y]).fill({ color: core }); });
  }
}
