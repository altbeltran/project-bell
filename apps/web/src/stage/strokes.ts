import { Container, Graphics, Sprite } from "pixi.js";
import type { ActionDef } from "@bell/engine";
import { keyOf } from "../fx/books.ts";
import type { BookName } from "../fx/books.ts";
import { TONES, dice, polar, times } from "../fx/brush.ts";
import type { Tones } from "../fx/brush.ts";
import { clamp, lerp } from "../motion/bend.ts";
import { COLOR, INK } from "./effects.ts";
import { ease, part } from "./moves.ts";
import type { Fate } from "./moves.ts";
import type { Actor, Stage } from "./stage.ts";

// What both the jutsu (skills.ts) and the great jutsu (ultimates.ts) are drawn with: cuts, rings, clouds, water, lightning
// and wind, all in flat tones with one dark outline. The fight has been decided before any of it is seen.

/** Thrown when the fight is closed, or the window changes, in the middle of something. */
export const CLOSED = new Error("The stage is closed");
export const rgb = (c: string | number) => (typeof c === "number" ? c : Number.parseInt(c.slice(1), 16));
/** A colour between two others. */
export const blend = (a: string | number, b: string | number, k: number): number => [16, 8, 0].reduce((c, s) => c | (Math.round(lerp((rgb(a) >> s) & 255, (rgb(b) >> s) & 255, k)) << s), 0);
/** How heavy somebody is: a person flies, and the Kiln Mother only notices. */
export const weight = (t: Actor) => clamp(240 / t.figure.height, 0.3, 1.1);

/** Puts a body where it belongs: so high above its shadow, and turned around its own middle. */
export function hang(who: Actor): void {
  const { body, root, height } = who.figure, [x, y] = who.rest, mid = -height / 2, cos = Math.cos(who.turned), sin = Math.sin(who.turned);
  body.rotation = who.turned; body.position.set(x * cos - (y - mid) * sin, mid + x * sin + (y - mid) * cos - who.high / Math.abs(root.scale.y || 1));
}

/** A star where something lands, never the same one twice. Its outer points are 50 away from its middle. */
export function star(c: Tones): Graphics {
  const n = 5 + Math.floor(Math.random() * 3), long = times(n * 2, (i) => (i % 2 ? 0.34 : 0.75 + Math.random() * 0.55)), at = (k: number) => long.flatMap((r, i) => polar((i / long.length) * Math.PI * 2, r * 50 * k));
  const g = new Graphics().poly(at(1.22)).fill(c.ink).poly(at(1)).fill(c.base).poly(at(0.74)).fill(c.light).poly(at(0.5)).fill(0xffffff); g.rotation = Math.random() * 6;
  return g;
}
/** One moment of a star: it is there at once, and then it gets smaller. */
export const shineStar = (g: Graphics, size: number, k: number): void => { g.scale.set((size / 50) * (k < 0.25 ? 0.5 + k * 3 : 1.25 - 0.5 * part(k, 0.25))); g.alpha = 1 - ease.in(part(k, 0.4)); };

const NOBODY = { x: 0, y: 0 } as const;

export class Strokes {
  readonly stage: Stage;
  readonly a: Actor;
  readonly t: Actor;
  readonly def: ActionDef;
  readonly fate: Fate;
  readonly tones: Tones;
  readonly color: number;
  /** The scale of whoever acts, and which way they look. */
  readonly s: number;
  readonly way: number;
  /** In a team fight everybody can do this. Your own is shown in full, and the others come to the point. */
  readonly brief: boolean;
  /** Everything over the fighters that goes when the last blow lands. */
  readonly air = new Container();
  protected done = false;

  constructor(stage: Stage, a: Actor, t: Actor, def: ActionDef, fate: Fate, brief: boolean) {
    this.stage = stage; this.a = a; this.t = t; this.def = def; this.fate = fate; this.brief = brief;
    this.tones = TONES[def.element ?? "none"]; this.color = def.element ? COLOR[def.element] : 0xe2a740;
    this.s = a.home.scale; this.way = Math.sign(t.home.x - a.home.x) || (a.side === 0 ? 1 : -1);
  }

  async beat(ms: number): Promise<void> { await this.stage.wait(ms); this.check(); }
  check(): void { if (this.closed) throw CLOSED; }
  get closed(): boolean { return this.stage.gone || this.done; }
  /** Moves something for a while, unless the scene has been left by then. */
  tween(ms: number, step: (k: number) => void): Promise<void> { return this.stage.tween(ms, (k) => { if (!this.closed) step(k); }); }
  /** Shows something for a while and then throws it away. It may outlive the scene. */
  protected async once(g: Container, ms: number, step: (k: number) => void): Promise<void> { await this.stage.tween(ms, (k) => { if (!g.destroyed) step(k); }); if (!g.destroyed) g.destroy({ children: true }); }
  /** Something happens in a while, if it is still wanted by then. */
  later(ms: number, what: () => void): void { void this.stage.wait(ms).then(() => { if (!this.closed) what(); }); }
  /** The middle of somebody, however high they are at the moment. */
  middle(of: Actor): { x: number; y: number } { const p = this.stage.centre(of); return { x: p.x, y: p.y - this.height(of) }; }
  /** Off the ground, in points of the stage. The shadow stays below. */
  raise(who: Actor, height: number): void { who.high = height; hang(who); }
  /** Head over heels, around their own middle. Forwards is positive. */
  turn(who: Actor, angle: number): void { who.turned = angle; hang(who); }
  height(of: Actor): number { return of.high; }
  face(who: Actor, way: number): void { const { root } = who.figure; root.scale.x = Math.abs(root.scale.x) * way; }
  /** Puts somebody somewhere at once, without wind in their hair. */
  put(who: Actor, x: number, y = who.home.y): void { who.figure.root.position.set(x, y); who.was = x; }


  // ───────────── Pieces ─────────────

  /** A cut: a line that is there at once and then gets thinner. */
  slash(x: number, y: number, turn: number, long: number, thick: number, ms = 260, into: Container = this.air): void {
    const g = new Graphics(), n = 18, { tones: c } = this, layer = (k: number, color: string | number) => { const points: number[] = []; for (let i = 0; i <= n; i++) points.push(i / n, -(Math.sin((i / n) * Math.PI) ** 0.8) * k); for (let i = n; i >= 0; i--) points.push(i / n, Math.sin((i / n) * Math.PI) ** 0.8 * k * 0.7); g.poly(points).fill(color); };
    layer(1, c.ink); layer(0.74, c.base); layer(0.4, 0xffffff);
    g.position.set(x - Math.cos(turn) * long * 0.5, y - Math.sin(turn) * long * 0.5); g.rotation = turn; into.addChild(g);
    void this.once(g, ms, (k) => { g.scale.set(long * ease.out(part(k, 0, 0.35)), thick * (1 - ease.in(part(k, 0.2, 1)))); });
  }
  /** Light that runs outwards over the ground. */
  ring(x: number, y: number, far: number, ms = 480, flat = 0.28): void {
    const g = new Graphics().circle(0, 0, 100).stroke({ width: 16, color: this.tones.base }).circle(0, 0, 100).stroke({ width: 7, color: 0xffffff }); g.position.set(x, y); this.stage.effects.addChild(g);
    void this.once(g, ms, (k) => { const r = (far / 100) * ease.out(k); g.scale.set(r, r * flat); g.alpha = 1 - k ** 2; });
  }
  /** Everything goes off at once: rays, then a cloud in flat tones, one inside the other. The outer ones last longest. */
  blast(x: number, y: number, size: number, ms = 640): void {
    const { tones: c } = this, all = new Container(), roll = dice(Math.round(size)), rays = new Graphics(), lobes = times(13, (i) => ({ q: (i / 13) * Math.PI * 2 + roll(-0.14, 0.14), at: roll(0.5, 0.64), r: roll(0.27, 0.44) }));
    for (let i = 0; i < 22; i++) { const q = (i / 22) * Math.PI * 2 + roll(-0.1, 0.1), far = roll(1.15, 2) * 100, thin = roll(0.025, 0.07); rays.poly([...polar(q - thin, 40), ...polar(q, far), ...polar(q + thin, 40)]).fill(i % 3 ? c.light : 0xffffff); }
    // One outline around all its lobes: circles that lie on each other would show through as the cloud fades
    const outline = (k: number, up: number) => times(96, (i) => { const [u, v] = polar((i / 96) * Math.PI * 2, 1); let far = 58 * k; for (const l of lobes) { const [x1, y1] = polar(l.q, l.at * 100 * k), r = l.r * 100 * k, along = x1 * u + y1 * v, hit = r * r - (x1 * x1 + y1 * y1 - along * along); if (hit > 0) far = Math.max(far, along + Math.sqrt(hit)); } return [u * far, v * far + up] as const; }).flat();
    // The light comes from above, so every tone inside another one sits a little higher
    const cloud = ([[1.05, 0, c.ink], [1, 0, c.deep], [0.86, -5, c.base], [0.66, -9, c.light], [0.47, -10, 0xffffff]] as const).map(([k, up, color]) => new Graphics().poly(outline(k, up)).fill(color));
    all.addChild(rays, ...cloud); all.position.set(x, y); all.zIndex = this.t.figure.root.zIndex - 1; this.stage.people.addChild(all);
    void this.once(all, ms, (k) => {
      rays.scale.set((size / 100) * (0.3 + 0.9 * ease.out(part(k, 0, 0.3)))); rays.alpha = 1 - part(k, 0.25, 0.6);
      for (const [n, g] of cloud.entries()) { const late = n * 0.02, goes = 0.3 + (cloud.length - 1 - n) * 0.1; g.scale.set((size / 100) * (0.94 * ease.out(part(k, late, late + 0.2)) + 0.16 * k)); g.alpha = 1 - part(k, goes, goes + 0.3); }
    });
  }
  /** Light that stands up where something has come down. */
  pillar(x: number, feet: number, wide: number, ms = 620): void {
    const { tones: c } = this, all = new Container(), high = this.stage.high * 2; for (const [k, color] of [[1, c.deep], [0.8, c.base], [0.56, c.light], [0.34, 0xffffff]] as const) all.addChild(new Graphics().rect(-50 * k, -high, 100 * k, high).ellipse(0, 0, 50 * k, 15 * k).fill(color));
    all.position.set(x, feet); all.zIndex = this.t.figure.root.zIndex - 2; this.stage.people.addChild(all);
    void this.once(all, ms, (k) => { all.scale.x = (wide / 100) * ease.out(part(k, 0, 0.16)) * (1 - ease.in(part(k, 0.3, 1))); all.alpha = 1 - part(k, 0.7, 1); });
  }
  /** Where something small lands: a star in the colours of the element. */
  pop(x: number, y: number, size: number, ms = 200): void { const g = star(this.tones); g.position.set(x, y); this.stage.effects.addChild(g); void this.once(g, ms, (k) => shineStar(g, size, k)); }
  /** A gleam that runs along steel: four thin points. */
  glint(x: number, y: number, size: number, ms = 300): void {
    const g = new Graphics(); for (const [l, w] of [[1, 0.07], [0.07, 1]] as const) g.poly([-l, 0, 0, -w, l, 0, 0, w]).fill(0xffffff); g.position.set(x, y); this.air.addChild(g);
    void this.once(g, ms, (k) => { g.scale.set(size * Math.sin(k * Math.PI)); g.rotation = k * 0.9; });
  }
  /** A round seal that opens in the air. Two rings, a star and the marks of a clock. */
  sigil(at: () => { x: number; y: number }, r: number, ms: number): void {
    const { tones: c } = this, g = new Graphics().circle(0, 0, 100).fill({ color: c.deep, alpha: 0.5 }).circle(0, 0, 100).stroke({ width: 9, color: c.ink }).circle(0, 0, 100).stroke({ width: 5, color: 0xffffff }).circle(0, 0, 80).stroke({ width: 3, color: c.light });
    for (let i = 0; i < 12; i++) { const q = (i / 12) * Math.PI * 2; g.moveTo(...polar(q, 82)).lineTo(...polar(q, 96)).stroke({ width: 4, color: c.light }); }
    for (const turn of [0, Math.PI]) g.poly(times(3, (i) => polar(turn + (i / 3) * Math.PI * 2, 79)).flat()).stroke({ width: 4, color: 0xffffff });
    g.circle(0, 0, 26).fill(c.light).circle(0, 0, 15).fill(0xffffff); this.air.addChildAt(g, 0);
    void this.once(g, ms, (k) => { const p = at(), on = ease.out(part(k, 0, 0.16)), off = ease.in(part(k, 0.86)); g.position.set(p.x, p.y); g.scale.set((r / 100) * on * (1 - off) * (1 + 0.25 * Math.sin(Math.min(1, k * 7) * Math.PI))); g.rotation = k * 5; });
  }
  /** Pieces that are pulled in from all around. */
  draw(at: () => { x: number; y: number }, from: number, count: number, ms: number): void {
    const { stage } = this, spot = at();
    for (let i = 0; i < (stage.calm ? count / 3 : count); i++) {
      const g = new Graphics().poly([-1, 0, 0, -0.22, 1, 0, 0, 0.22]).fill(i % 3 ? this.tones.light : 0xffffff), q = Math.random() * Math.PI * 2, r = from * (0.7 + Math.random() * 0.6), late = (i / count) * 0.6;
      g.alpha = 0; g.position.set(spot.x, spot.y); this.air.addChild(g);
      void this.once(g, ms, (k) => { const t = part(k, late, late + 0.4), to = at(), near = r * (1 - ease.in(t)), turn = q + t * 1.2; g.position.set(to.x + Math.cos(turn) * near, to.y + Math.sin(turn) * near); g.rotation = turn + 0.5; g.scale.set(r * 0.16 * (0.3 + t), r * 0.05); g.alpha = t > 0 && t < 1 ? Math.min(1, t * 4) : 0; });
    }
  }
  /** One of the small blows. What it does to the foe follows from what the fight has decided already. */
  graze(n: number, x: number, y: number, edge: "blade" | "blunt" | "paper"): void {
    const { stage, t, fate } = this, { home, figure } = t;
    if (fate !== "hit") { if (n % 4 === 0) { figure.animator.play("dodge", { fade: 0.06, from: 0.06, rate: 1.5 }); stage.heard(t, "dodge"); } else stage.heard(t, "swing", edge, false); return; }
    figure.animator.play(t.shield > 0 || t.bracing ? "brace" : "hit", { fade: 0.03, from: 0.015, rate: 1.3 }); stage.redden(t);
    stage.heard(t, "hit", edge, null, false, false); if (n % 3 === 0) stage.cry(t, "hurt", { gain: 0.7 });
    this.pop(x, y, (26 + (n % 3) * 9) * home.scale); stage.burst(x, y, this.color, 3, 260); stage.shake(3.5);
  }

  // ───────────── Brush strokes that move ─────────────

  /** One wide stroke of a brush around a place, from one angle to another: the blade is its head, and its tail follows. 0 points to the foe, and a quarter turn points down. */
  arc(x: number, y: number, r: number, from: number, to: number, thick: number, ms = 260, into: Container = this.air, flat = 1): void {
    const g = new Graphics(), { tones: c } = this, n = 18; g.position.set(x, y); g.scale.set(this.way, flat); into.addChild(g);
    void this.once(g, ms, (k) => {
      const head = lerp(from, to, ease.out(part(k, 0, 0.5))), tail = lerp(from, to, ease.inOut(part(k, 0.18, 1))), w = thick * (1 - 0.55 * part(k, 0.45)); g.clear(); if (Math.abs(head - tail) < 0.04) return;
      const layer = (k: number, out: number, color: string | number) => { const points: number[] = []; for (let i = 0; i <= n; i++) points.push(...polar(lerp(tail, head, i / n), r + out)); for (let i = n; i >= 0; i--) points.push(...polar(lerp(tail, head, i / n), r + out - (w * k + out * 2) * Math.sin(Math.min(1, (i / n) * 1.06) * Math.PI * 0.94) ** 0.7)); g.poly(points).fill(color); };
      layer(1, 2.6 * this.s, c.ink); layer(1, 0, c.base); layer(0.66, 0, c.light); layer(0.34, 0, 0xffffff);
    });
  }
  /** Something that flies and leaves a tail behind: a flame, a stream of water. `at` is its way, from 0 to 1. */
  comet(at: (k: number) => { x: number; y: number }, r: number, ms: number, tail = 0.3, into: Container = this.air): void {
    const g = new Graphics(), { tones: c, s } = this, n = 14; into.addChild(g);
    void this.once(g, ms, (k) => {
      const now = Math.min(1, k * (1 + tail)), line = times(n + 1, (i) => at(Math.max(0, Math.min(1, k * (1 + tail) - (tail * i) / n)))), big = r * Math.min(1, k * 6) * (now < 1 ? 1 : 1 - part(k * (1 + tail), 1, 1 + tail)); g.clear(); if (big < 0.4) return;
      const side = line.map((p, i) => { const a = line[Math.max(0, i - 1)]!, b = line[Math.min(n, i + 1)]!, far = Math.hypot(a.x - b.x, a.y - b.y) || 1; return { ...p, u: (a.y - b.y) / far, v: -(a.x - b.x) / far, w: (1 - i / n) ** 0.85 * (1 + 0.2 * Math.sin(i * 1.9 - k * 50)) }; });
      for (const [size, more, color] of [[1, 2.8 * s, c.ink], [1, 0, c.deep], [0.84, 0, c.base], [0.58, 0, c.light], [0.3, 0, c.core]] as const) { const w = (x: number) => x * big * size + more; g.poly([...side.flatMap((p) => [p.x + p.u * w(p.w), p.y + p.v * w(p.w)]), ...[...side].reverse().flatMap((p) => [p.x - p.u * w(p.w), p.y - p.v * w(p.w)])]).fill(color).circle(line[0]!.x, line[0]!.y, w(1)).fill(color); }
    });
  }
  /** A stream of fire from one place to another. Tongues run along both of its sides, and it gets wider on the way. `pours` is how long it is fed. */
  jet(from: () => { x: number; y: number }, to: { x: number; y: number }, wide: number, pours: number, fly: number, into: Container = this.air): void {
    const g = new Graphics(), { tones: c, s } = this, ms = pours + fly, n = 30; into.addChild(g);
    void this.once(g, ms, (k) => {
      const t = k * ms, m = from(), far = Math.hypot(to.x - m.x, to.y - m.y) || 1, head = ease.out(part(t, 0, fly)), tail = ease.in(part(t, pours, ms)); g.position.set(m.x, m.y); g.rotation = Math.atan2(to.y - m.y, to.x - m.x); g.clear(); if (head - tail < 0.03) return;
      const edge = (size: number, more: number, seed: number) => times(n + 1, (i): [number, number] => {
        const q = i / n, u = lerp(tail, head, q), cusp = (1 - Math.abs(Math.sin((u * 7 - t * 0.0105 + seed) * Math.PI))) ** 1.7, end = q > 0.8 ? Math.sqrt(Math.max(0, 1 - ((q - 0.8) / 0.2) ** 2)) : Math.min(1, q / 0.05);
        return [u * far - cusp * 26 * s * u + (q > 0.8 ? more : 0), wide * (0.13 + 0.87 * u ** 0.75) * size * end * (0.54 + 0.95 * cusp) + more * Math.min(1, end * 3)];
      });
      for (const [size, more, color] of [[1, 3.2 * s, c.ink], [1, 0, c.deep], [0.82, 0, c.base], [0.58, 0, c.light], [0.3, 0, c.core]] as const) g.poly([...edge(size, more, 0.15).flatMap(([x, y]) => [x, -y]), ...edge(size, more, 0.62).reverse().flat()]).fill(color);
    });
  }
  /** A wave that stands up, runs over somebody and breaks. It looks the way it goes: `way` is 1 for to the right. */
  wave(at: (k: number) => { x: number; y: number; wide: number; tall: number }, way: number, ms: number, into: Container = this.air): void {
    const { tones: c, s } = this, all = new Container(), body = new Graphics(), foam = [new Graphics(), new Graphics()];
    const shape = (g: Graphics) => g.moveTo(-140, 2).bezierCurveTo(-92, -4, -84, -64, -34, -92).bezierCurveTo(-4, -110, 46, -106, 62, -66).bezierCurveTo(66, -54, 62, -46, 56, -44).bezierCurveTo(48, -66, 22, -70, 10, -48).bezierCurveTo(0, -26, 24, -4, 66, 2).closePath();
    shape(body).fill(c.deep).stroke({ width: 7, color: c.ink, join: "round" });
    body.moveTo(-112, 0).bezierCurveTo(-72, -10, -66, -62, -24, -84).bezierCurveTo(2, -96, 34, -92, 50, -68).bezierCurveTo(26, -84, -2, -72, -8, -46).bezierCurveTo(-12, -24, 0, -6, 30, 0).closePath().fill(c.base);
    body.moveTo(-78, 0).bezierCurveTo(-48, -12, -46, -56, -14, -74).bezierCurveTo(-30, -48, -26, -18, -8, 0).closePath().fill(c.light);
    for (const [x, y, w] of [[-52, -34, 9], [-36, -58, 7], [-96, -14, 6]] as const) body.moveTo(x - 16, y + 24).quadraticCurveTo(x - 4, y, x + 16, y - 14).stroke({ width: w * 0.55, color: 0xffffff, cap: "round" });
    // White water along the lip, in two drawings that take turns
    for (const [i, g] of foam.entries()) { const roll = dice(i * 7 + 3), dots = times(13, (j) => { const q = j / 12; return [lerp(-44, 62, q) + roll(-4, 4), -92 - Math.sin(q * 2.6) * 15 + q ** 3 * 44 + roll(-4, 4), roll(8, 15)] as const; }); for (const [more, color] of [[4, c.ink], [0, 0xffffff]] as const) for (const [x, y, r] of [...dots, [70, 0, 13], [52, -3, 10], [-134, 0, 9]] as const) g.circle(x, y, r + more).fill(color); for (let j = 0; j < 5; j++) { const x = roll(50, 104), y = roll(-96, -30); g.circle(x, y, roll(3, 6) + 3).fill(c.ink).circle(x, y, 4).fill(c.light); } }
    all.addChild(body, ...foam); into.addChild(all);
    void this.once(all, ms, (k) => { const p = at(k), turn = Math.floor((k * ms) / 75) % 2; foam.forEach((g, i) => { g.visible = i === turn; }); all.position.set(p.x, p.y); all.scale.set(Math.max(0.01, p.wide) * s * way, Math.max(0.01, p.tall) * s); all.alpha = 1 - part(k, 0.9); });
  }
  /** Water that hangs in the air, and never quite finds its shape. */
  sphere(at: () => { x: number; y: number }, r: number, ms: number, into: Container = this.air): void {
    const g = new Graphics(), { tones: c, s } = this, roll = dice(19), bubbles = times(7, () => [roll(-0.6, 0.6), roll(0, 1), roll(0.03, 0.08)] as const); into.addChild(g);
    void this.once(g, ms, (k) => {
      const t = k * ms * 0.01, p = at(), R = r * ease.out(part(k, 0, 0.25)) * (1 + 0.12 * ease.in(part(k, 0.8))), line = (size: number) => times(44, (i) => { const q = (i / 44) * Math.PI * 2; return polar(q, R * size * (1 + 0.026 * Math.sin(q * 3 + t) + 0.018 * Math.sin(q * 5 - t * 1.6))); }).flat(); g.position.set(p.x, p.y); g.clear(); if (R < 1) return;
      g.poly(line(1)).fill({ color: c.base, alpha: 0.42 }).stroke({ width: 11 * s, color: c.ink }).poly(line(1)).stroke({ width: 6.500 * s, color: c.light }).poly(line(0.9)).stroke({ width: 2.4 * s, color: 0xffffff, alpha: 0.75 });
      for (const [a, b, w] of [[1.08, 1.42, 0.12], [0.2, 0.4, 0.06]] as const) { const [x, y] = polar(a * Math.PI, R * 0.74); g.moveTo(x, y).arc(0, 0, R * 0.74, a * Math.PI, b * Math.PI).stroke({ width: R * w, color: 0xffffff, cap: "round" }); }
      for (const [x, late, size] of bubbles) { const u = (k * 2.4 + late) % 1; g.circle(x * R * Math.sin(u * Math.PI), R * (0.75 - 1.5 * u), R * size).stroke({ width: 2 * s, color: 0xffffff, alpha: 0.9 }); }
    });
  }
  /** Drawn pieces of a jutsu, such as paper, petals and needles, that go where `at` says. `deep` is where they are seen from the side of the viewer: whatever is negative goes behind whoever stands there. */
  pieces(book: BookName, n: number, ms: number, at: (i: number, k: number) => { x: number; y: number; turn?: number; size?: number; alpha?: number; deep?: number } | null, around: Actor = this.t): void {
    const sheet = this.stage.books.get(keyOf(book, this.def.element ?? "none")); if (!sheet) return;
    if (this.stage.calm) n = Math.ceil(n / 2);
    const front = new Container(), back = new Container(); back.zIndex = around.figure.root.zIndex - 1; this.air.addChild(front); this.stage.people.addChild(back);
    const all = times(n, (i) => { const g = new Sprite(sheet.frames[i % sheet.frames.length]!), [left, top, w, h] = sheet.book.box; g.anchor.set(-left / w, -top / h); g.visible = false; front.addChild(g); return g; });
    void this.once(front, ms, (k) => { for (const [i, g] of all.entries()) {
      const p = at(i, k); g.visible = p !== null; if (!p) continue;
      const side = (p.deep ?? 1) < 0 && !back.destroyed ? back : front; if (g.parent !== side) side.addChild(g);
      g.position.set(p.x, p.y); g.rotation = (p.turn ?? 0) * this.way; g.scale.set(((p.size ?? 1) * this.s * this.way) / sheet.density, ((p.size ?? 1) * this.s) / sheet.density); g.alpha = p.alpha ?? 1;
    } }).then(() => { if (!back.destroyed) back.destroy({ children: true }); });
  }
  /** Wind that stands up and turns. One half of every ring is behind whoever is caught in it. */
  twister(at: (k: number) => { x: number; y: number }, wide: number, tall: number, ms: number): void {
    const { tones: c, s } = this, front = new Graphics(), back = new Graphics(), n = 9; back.zIndex = this.t.figure.root.zIndex - 1; this.air.addChild(front); this.stage.people.addChild(back);
    void this.once(front, ms, (k) => {
      const p = at(k), on = ease.out(part(k, 0, 0.18)) * (1 - ease.in(part(k, 0.82))), turn = k * ms * 0.019; front.clear(); if (back.destroyed) return; back.clear();
      back.poly([p.x - wide * 0.22 * on, p.y, p.x - wide * on, p.y - tall * on, p.x + wide * on, p.y - tall * on, p.x + wide * 0.22 * on, p.y]).fill({ color: c.base, alpha: 0.3 });
      for (let j = 0; j < n; j++) {
        const u = j / (n - 1), r = wide * (0.26 + 0.74 * u ** 0.8) * on, y = p.y - tall * u * on, x = p.x + Math.sin(turn * 0.34 + j * 0.9) * wide * 0.1, from = turn + j * 1.3;
        for (const [g, half] of [[back, 1], [front, 0]] as const) for (const [w, color] of [[21, c.ink], [15, j % 2 ? c.base : c.light], [5, 0xffffff]] as const) {
          let begun = false;
          for (let i = 0; i <= 22; i++) { const q = from + (i / 22) * 4.3, behind = Math.sin(q) < 0; if (behind !== (half === 1)) { begun = false; continue; } const px = x + Math.cos(q) * r, py = y + Math.sin(q) * r * 0.26; if (begun) g.lineTo(px, py); else { g.moveTo(px, py); begun = true; } }
          g.stroke({ width: w * s * (0.7 + 0.5 * u), color, cap: "round", join: "round" });
        }
      }
    }).then(() => { if (!back.destroyed) back.destroy(); });
  }
  /** Lightning from one place to another. It takes a new way a few times, but it never goes out in between. */
  lightning(from: () => { x: number; y: number }, to: () => { x: number; y: number }, thick: number, ms: number, into: Container = this.air): void {
    const g = new Graphics(), { tones: c } = this; let shape: number[] = [], drawn = -1; into.addChild(g);
    void this.once(g, ms, (k) => {
      const now = Math.floor((k * ms) / 60); if (now !== drawn) { drawn = now; shape = times(8, (i) => (i % 2 ? 1 : -1) * (0.35 + Math.random() * 0.65)); }
      const a = from(), b = to(), far = Math.hypot(b.x - a.x, b.y - a.y) || 1, nx = -(b.y - a.y) / far, ny = (b.x - a.x) / far, line = [a, ...shape.map((j, i) => { const u = (i + 1) / 9, off = j * Math.min(far * 0.09, 26 * this.s); return { x: lerp(a.x, b.x, u) + nx * off, y: lerp(a.y, b.y, u) + ny * off }; }), b], w = thick * (1 - ease.in(part(k, 0.4)));
      g.clear(); for (const [more, color] of [[2.3, c.ink], [1.5, c.base], [0.9, c.light], [0.42, 0xffffff]] as const) { line.forEach((p, i) => (i ? g.lineTo(p.x, p.y) : g.moveTo(p.x, p.y))); g.stroke({ width: Math.max(0.1, w * more), color, join: "round", cap: "round" }); }
    });
  }
  /** A piece of rock: an outline, and two sides that lie in the light and in the shade. */
  rock(r: number, seed: number): Graphics {
    const roll = dice(seed * 3 + 5), c = TONES.stone, n = 8, out = times(n, (i) => polar((i / n) * Math.PI * 2 + roll(-0.16, 0.16), r * roll(0.78, 1.12))), mid = [r * -0.12, r * -0.16] as const;
    const g = new Graphics().poly(out.flat()).fill(c.deep).poly([...out[4]!, ...out[5]!, ...out[6]!, ...out[7]!, ...mid]).fill(c.base).poly([...out[5]!, ...out[6]!, ...mid]).fill(c.light).poly([...out[1]!, ...out[2]!, ...out[3]!, ...mid]).fill(blend(c.ink, c.deep, 0.5)).poly(out.flat()).stroke({ width: Math.max(1.6, 3 * this.s), color: INK, join: "round" });
    return g;
  }
  /** Rocks that go where `at` says, and then fall apart. */
  rocks(n: number, ms: number, size: (i: number) => number, at: (i: number, k: number) => { x: number; y: number; turn?: number; deep?: number } | null, around: Actor = this.t): void {
    if (this.stage.calm) n = Math.ceil(n * 0.6);
    const front = new Container(), back = new Container(); back.zIndex = around.figure.root.zIndex - 1; this.air.addChild(front); this.stage.people.addChild(back);
    const all = times(n, (i) => { const g = this.rock(size(i) * this.s, i + 3); g.visible = false; front.addChild(g); return g; });
    void this.once(front, ms, (k) => { for (const [i, g] of all.entries()) { const p = at(i, k); g.visible = p !== null; if (!p) continue; const side = (p.deep ?? 1) < 0 && !back.destroyed ? back : front; if (g.parent !== side) side.addChild(g); g.position.set(p.x, p.y); g.rotation = p.turn ?? 0; } }).then(() => { if (!back.destroyed) back.destroy({ children: true }); });
  }
  /** Where the far hand of whoever acts is at the moment. That is the one that throws. */
  hand(more: { x?: number; y?: number } = NOBODY): { x: number; y: number } { const m = this.middle(this.a), { s, way } = this; return { x: m.x + (58 + (more.x ?? 0)) * s * way, y: m.y + (-34 + (more.y ?? 0)) * s }; }
}
