// Lets PixiJS run under a content security policy that forbids generated code
import "pixi.js/unsafe-eval";
import { AccessibilitySystem, Application, Container, Graphics, Sprite, Text, Texture } from "pixi.js";
import { RESONANCES, STATUS_NAMES } from "@bell/content";
import { actionOf, setupOf } from "@bell/engine";
import type { ActionDef, BattleEvent, BattleSetup, Element, FighterState } from "@bell/engine";
import { sound } from "../audio/sound.ts";
import type { Body } from "../art/cast.ts";
import type { Mood } from "../art/person.ts";
import { COLOR, DEBRIS, INK, SHAPES, castEffect, dust, flight, hitEffect, rush, ward } from "./effects.ts";
import type { Paint, Shape, Spot } from "./effects.ts";
import { createFigure, createPortrait } from "./figures.ts";
import type { Figure } from "./figures.ts";

// The panels around the scene already carry its information for assistive technology. PixiJS would add
// an unexplained hidden button of its own, so its accessibility part is never registered
Object.assign(AccessibilitySystem.extension, { type: [] });

export interface Cast {
  id: string;
  look: Body;
  side: 0 | 1;
  elements: readonly Element[];
}

interface Actor extends Cast {
  figure: Figure;
  /** A shouting face, for the player and for bosses. */
  portrait: Texture | null;
  /** `beside` says that the fighter stands next to the panels, not under them. Words stay between `left` and `right`. */
  home: { x: number; y: number; scale: number; beside: boolean; left: number; right: number };
  /** Rings, shields and target marks. Drawn over the figure and not flipped. */
  marks: Graphics;
  ring: Element | null;
  shield: number;
  bracing: boolean;
  /** Words floating over this fighter right now. */
  labels: Set<{ start: number; size: number }>;
  charging: boolean;
  down: boolean;
  /** Counts expressions, so that an old one does not end a newer one. */
  moods: number;
}

const ease = {
  out: (t: number) => 1 - (1 - t) ** 3,
  in: (t: number) => t ** 3,
  inOut: (t: number) => (t < 0.5 ? 4 * t ** 3 : 1 - (-2 * t + 2) ** 3 / 2),
};
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;

interface Tween { elapsed: number; length: number; step: (t: number) => void; done: () => void }
interface Spark { sprite: Sprite; vx: number; vy: number; gravity: number; life: number; age: number; size: number; spin: number }

/** What floats through the air of a place. */
export type Air = "embers" | "fireflies" | "clear";

/** Draws the fight. It is told what happened and never decides anything. */
export class Stage {
  private readonly app: Application;
  private readonly host: HTMLElement;
  private readonly world = new Container();
  private readonly people = new Container();
  private readonly effects = new Container();
  private readonly shade = new Graphics();
  private readonly observer: ResizeObserver;
  private readonly shapes: Record<Shape, Texture>;
  /** The picture behind the fighters, which shakes along with them. */
  private readonly scenery: HTMLElement | null;
  private actors: Actor[] = [];
  private tweens: Tween[] = [];
  private sparks: Spark[] = [];
  private shaking = 0;
  private shaken = 0;
  private frozen = 0;
  private time = 0;
  private emberClock = 0;
  private target: string | null = null;
  private readonly setup: BattleSetup;
  /** The element of the attack being played, so that the blow that follows can look like it. */
  private struck: Element | null = null;
  speed = 1;
  air: Air = "clear";
  /** Follows the system setting. Removes shaking and flashes and keeps movement short. */
  calm = matchMedia("(prefers-reduced-motion: reduce)").matches;
  onPick: (id: string) => void = () => {};
  /** What the panels at the top cover: the free space lies below `heights` (one for each side), and between `left` and `right`. */
  covered: () => { heights: [number, number]; left: number; right: number } | null = () => null;

  static async create(host: HTMLElement, cast: readonly Cast[], setup: BattleSetup): Promise<Stage> {
    const app = new Application(), resolution = Math.min(devicePixelRatio || 1, 2);
    const [figures, portraits] = await Promise.all([
      Promise.all(cast.map((c) => createFigure(c.look, resolution * Math.min(1.9, Math.max(0.8, (host.clientWidth || 800) / 640))))),
      Promise.all(cast.map((c) => (c.side === 0 || setupOf(setup, c.id).boss ? createPortrait(c.look, 420 * resolution) : null))),
      app.init({ width: host.clientWidth || 300, height: host.clientHeight || 300, antialias: true, backgroundAlpha: 0, autoDensity: true, resolution, preference: "webgl" }),
      document.fonts.load("400 32px 'Potta One'"),
    ]);
    return new Stage(app, host, cast, figures, portraits, setup);
  }

  private constructor(app: Application, host: HTMLElement, cast: readonly Cast[], figures: readonly Figure[], portraits: readonly (Texture | null)[], setup: BattleSetup) {
    this.app = app;
    this.host = host;
    this.setup = setup;
    app.canvas.setAttribute("aria-hidden", "true");
    host.appendChild(app.canvas);
    this.scenery = host.parentElement?.querySelector<HTMLElement>(".scene") ?? null;
    this.shapes = Object.fromEntries(Object.entries(SHAPES).map(([k, draw]) => [k, app.renderer.generateTexture({ target: draw(new Graphics()), resolution: 2 })])) as Record<Shape, Texture>;
    this.people.sortableChildren = true;
    this.shade.alpha = 0;
    this.world.addChild(this.shade, this.people, this.effects);
    app.stage.addChild(this.world);
    this.actors = cast.map((c, i) => {
      const figure = figures[i]!, marks = new Graphics();
      this.people.addChild(figure.root);
      this.effects.addChild(marks);
      if (c.side === 1) {
        figure.root.eventMode = "static";
        figure.root.cursor = "pointer";
        figure.root.on("pointertap", () => this.onPick(c.id));
      }
      return { ...c, figure, portrait: portraits[i]!, marks, home: { x: 0, y: 0, scale: 1, beside: false, left: 0, right: 0 }, ring: null, shield: 0, bracing: false, labels: new Set(), charging: false, down: false, moods: 0 };
    });
    app.ticker.add((t) => this.frame(Math.min(t.deltaMS, 50)));
    this.observer = new ResizeObserver(() => this.layout());
    this.observer.observe(host);
    this.layout();
  }

  destroy() {
    this.observer.disconnect();
    for (const t of this.tweens) t.done();
    this.tweens = [];
    this.app.destroy({ removeView: true }, { children: true, texture: true });
    for (const t of [...Object.values(this.shapes), ...this.actors.flatMap((a) => [...a.figure.spare, ...(a.portrait ? [a.portrait] : [])])]) if (!t.destroyed) t.destroy(true);
  }

  // ───────────── Scene ─────────────

  /** The fighters walk on. A boss is announced first. */
  async enter(title: string) {
    const boss = this.actors.find((a) => setupOf(this.setup, a.id).boss), w = this.host.clientWidth;
    for (const a of this.actors) { a.figure.root.alpha = 0; if (a !== boss) a.figure.root.x = a.home.x + (a.side === 0 ? -1 : 1) * w * 0.25; }
    const banner = this.banner(boss ? setupOf(this.setup, boss.id).name : title, boss ? 60 : 40);
    if (boss) { sound.finalToll(); void this.tween(500, (k) => { this.shade.alpha = 0.7 * k; }); }
    await this.tween(420, (k) => {
      for (const a of this.actors) if (a !== boss) {
        a.figure.root.alpha = Math.min(1, k * 1.6);
        a.figure.root.x = a.home.x + (a.side === 0 ? -1 : 1) * w * 0.25 * (1 - ease.out(k));
        a.figure.stride = Math.sin(k * Math.PI * 4) * 0.42 * (1 - k);
        a.figure.lean = 0.14 * (1 - k);
      }
    });
    if (boss) {
      const root = boss.figure.root, tall = boss.figure.height * boss.home.scale;
      await this.wait(420);
      sound.warn();
      this.shake(16);
      this.fx(900, hitEffect(boss.elements[0] ?? null, this.spot(boss), true));
      for (let i = 0; i < 40; i++) this.spark(boss.home.x + (Math.random() - 0.5) * tall, boss.home.y, i % 3 ? 0xff7a2d : 0xffd27a, { vx: (Math.random() - 0.5) * 90, vy: -120 - Math.random() * 260, gravity: -30, life: 1 + Math.random(), size: 0.25 + Math.random() * 0.4 });
      await this.tween(700, (k) => { root.alpha = Math.min(1, k * 2); root.y = boss.home.y + tall * 0.35 * (1 - ease.out(k)); });
      await this.wait(500);
      void this.tween(500, (k) => { this.shade.alpha = 0.7 * (1 - k); });
    } else await this.wait(380);
    void this.tween(320, (k) => { banner.alpha = 1 - k; }).then(() => banner.destroy({ children: true }));
  }

  private banner(text: string, size: number): Container {
    const w = this.host.clientWidth, h = this.host.clientHeight, fit = Math.max(0.5, Math.min(1, w / 1000)), c = new Container();
    const t = new Text({ text, style: { fontFamily: "Potta One", fontSize: size * fit, fill: 0xffe9b0, letterSpacing: 1, stroke: { color: INK, width: 12, join: "round" } } });
    t.anchor.set(0.5);
    if (t.width > w * 0.9) t.scale.set((w * 0.9) / t.width);
    const half = Math.min(w * 0.48, t.width / 2 + 90 * fit), cut = new Graphics().poly([-half, 0, -half * 0.8, -t.height * 0.42, half, -t.height * 0.5, half * 0.86, t.height * 0.42]).fill({ color: 0xd8402a, alpha: 0.94 }).stroke({ width: 5, color: INK, join: "round" });
    cut.y = t.height * 0.04;
    c.addChild(cut, t);
    c.position.set(w / 2, h * 0.42);
    this.effects.addChild(c);
    void this.tween(260, (k) => { c.alpha = k; cut.scale.x = ease.out(k); if (!this.calm) t.scale.x = t.scale.y * lerp(1.25, 1, ease.out(k)); });
    return c;
  }

  /** Brings lasting visuals in line with the true state, for example after reopening a fight. */
  sync(fighters: readonly FighterState[]) {
    for (const f of fighters) {
      const a = this.actors.find((x) => x.id === f.id);
      if (!a) continue;
      Object.assign(a, { ring: f.ring, shield: f.shield, bracing: f.statuses.some((s) => s.id === "guard" || s.id === "riposte"), charging: f.announced !== null });
      a.figure.setHeat(f.heat);
      if (f.hp <= 0 && !a.down) { a.down = true; a.figure.root.visible = false; }
    }
  }

  setTarget(id: string | null) { this.target = id; }

  /** Places everyone again, after the window or the panels around the scene have changed. */
  layout() {
    const w = this.host.clientWidth, h = this.host.clientHeight;
    if (!w || !h) return;
    this.app.renderer.resize(w, h);
    this.shade.clear().rect(-60, -60, w + 120, h + 120).fill(INK);
    // On a phone the text about an action lies over the ground, so the fighters stand a little higher
    const ground = h < 300 ? h - 58 : h * 0.86;
    const sides = [0, 1].map((s) => this.actors.filter((a) => a.side === s));
    const size = (n: number) => (n > 2 ? 0.8 : n > 1 ? 0.92 : 1);
    const covered = this.covered() ?? { heights: [h * 0.2, h * 0.2], left: 0, right: w }, free = covered.right - covered.left;
    /** The largest scale at which these fighters fit under what covers the top of the scene. */
    const fit = (team: Actor[], top: number) => Math.min(...team.map((a) => (ground - Math.min(top, h * 0.3) - h * 0.03) / ((a.figure.height + 22) * size(team.length))));
    // Half the room a face needs, and the distance of each duellist from the middle, at scale 1
    const FACE = 32, APART = 140;
    // A single fighter may stand between the panels, which leaves more height. Groups stand below them.
    const below = Math.min(...sides.filter((t) => t.length).map((t) => fit(t, covered.heights[t[0]!.side])));
    const duel = sides.every((t) => t.length === 1), between = Math.min(fit(sides[0]!, 0), duel ? Math.min(fit(sides[1]!, 0), free / 2 / (FACE + APART)) : below);
    const beside = duel ? between > below : free > between * FACE * 2;
    const scale = Math.min(w / 470, 1.9, beside ? between : below), face = FACE * scale;
    const apart = Math.min(free / 2 - face, Math.max(w * 0.13, APART * scale));
    const middle = Math.max(covered.left + face + apart, Math.min(w * 0.5, covered.right - face - apart));
    for (const team of sides) team.forEach((a, i) => {
      const n = team.length, spread = Math.min(w * 0.17, 130 * scale), inside = beside && n === 1;
      let x: number;
      if (a.side === 1) x = inside ? middle + apart : w * (n < 3 ? 0.76 : 0.71) + (i - (n - 1) / 2) * spread;
      else x = !inside ? w * 0.23 : duel ? middle - apart : Math.max(covered.left + face, Math.min(w * 0.36, covered.right - face));
      a.home = {
        x, y: ground - (n > 1 ? (i % 2) * 26 * scale : 0), scale: scale * size(n), beside: inside,
        left: inside ? covered.left : 0, right: inside ? covered.right : w,
      };
      a.figure.root.position.set(a.home.x, a.home.y);
      a.figure.root.scale.set(a.home.scale * (a.side === 0 ? 1 : -1), a.home.scale);
      a.figure.root.zIndex = a.home.y;
    });
  }

  // ───────────── Every frame ─────────────

  private frame(ms: number) {
    // Out of sight while the player is asked to turn the phone: everything waits
    if (!this.host.clientWidth) return;
    this.time += ms / 1000;
    for (const a of this.actors) if (!a.down) a.figure.idle(this.time + a.home.x * 0.01);
    this.drawMarks();
    this.drift(ms);
    if (this.frozen > 0) { this.frozen -= ms; return; }
    const scaled = ms * this.speed;
    for (const t of [...this.tweens]) {
      t.elapsed += scaled;
      t.step(Math.min(1, t.elapsed / t.length));
      if (t.elapsed >= t.length) { this.tweens.splice(this.tweens.indexOf(t), 1); t.done(); }
    }
    this.moveSparks(scaled / 1000);
    this.shaking = Math.max(0, this.shaking - scaled * 0.05);
    this.world.position.set((Math.random() - 0.5) * this.shaking, (Math.random() - 0.5) * this.shaking);
    if (this.scenery && this.shaking !== this.shaken) this.scenery.style.transform = this.shaking ? `scale(1.03) translate(${(this.world.x * -0.5).toFixed(1)}px, ${(this.world.y * -0.5).toFixed(1)}px)` : "";
    this.shaken = this.shaking;
  }

  private tween(length: number, step: (t: number) => void): Promise<void> {
    return new Promise((done) => this.tweens.push({ elapsed: 0, length: this.calm ? length * 0.6 : length, step, done }));
  }
  private wait = (ms: number) => this.tween(ms, () => {});

  private drawMarks() {
    for (const a of this.actors) {
      const { marks: g, home } = a, s = home.scale, x = a.figure.root.x, y = a.figure.root.y, mid = y - (a.figure.height * s) / 2;
      g.clear();
      if (a.down) continue;
      if (this.target === a.id) {
        const r = 46 * s + Math.sin(this.time * 5) * 2;
        g.ellipse(x, y, r * 1.25, r * 0.3).stroke({ width: 8, color: INK, alpha: 0.8 }).ellipse(x, y, r * 1.25, r * 0.3).stroke({ width: 4, color: 0xffc13a });
        // An arrow over the head, so that the choice is clear even in a crowd
        const top = y - a.figure.height * s - 10 * s - Math.abs(Math.sin(this.time * 4)) * 8 * s, q = 11 * s;
        g.poly([x - q, top - q * 1.3, x + q, top - q * 1.3, x, top]).fill(0xffc13a).stroke({ width: 3.5, color: INK, join: "round" });
      }
      if (a.ring) for (let i = 0; i < 2; i++) {
        const k = (this.time * 0.8 + i / 2) % 1;
        g.ellipse(x, mid, (40 + k * 46) * s, (52 + k * 50) * s).stroke({ width: 8 * (1 - k) + 0.5, color: INK, alpha: 0.5 * (1 - k) }).ellipse(x, mid, (40 + k * 46) * s, (52 + k * 50) * s).stroke({ width: 4.5 * (1 - k) + 0.5, color: COLOR[a.ring], alpha: 1 - k });
      }
      if (a.shield > 0) ward(g, { x, y: mid, feet: y, s }, a.figure.height * s, this.time, a.elements[0] ?? null);
      if (a.bracing) {
        // Without moveTo, the arc would be joined to whatever was drawn before it
        const cx = x + (a.side === 0 ? 34 : -34) * s, r = 58 * s, from = a.side === 0 ? -0.9 : Math.PI - 0.9;
        g.moveTo(cx + Math.cos(from) * r, mid + Math.sin(from) * r).arc(cx, mid, r, from, from + 1.8).stroke({ width: 10, color: INK, alpha: 0.75 }).moveTo(cx + Math.cos(from) * r, mid + Math.sin(from) * r).arc(cx, mid, r, from, from + 1.8).stroke({ width: 5, color: 0xffd166 });
      }
      if (a.charging) for (let i = 0; i < 3; i++) {
        const k = 1 - ((this.time * 1.1 + i / 3) % 1);
        g.ellipse(x, mid, (30 + k * 100) * s, (40 + k * 110) * s).stroke({ width: 3, color: 0xff5a1f, alpha: 0.7 * (1 - k) });
      }
    }
  }

  private spot = (a: Actor): Spot => ({ ...this.centre(a), feet: a.figure.root.y, s: a.home.scale });

  /** Draws an effect over the fighters for a while. */
  private fx(ms: number, paint: Paint): Promise<void> {
    const g = new Graphics();
    this.effects.addChild(g);
    return this.tween(ms, (k) => { g.clear(); paint(g, k); }).then(() => g.destroy());
  }
  /** Lights up the place where something strikes. */
  private flash(x: number, y: number, color: number, size: number, ms = 260) {
    if (this.calm) return;
    void this.fx(ms, (g, k) => { for (let i = 1; i <= 5; i++) g.circle(x, y, (size * i) / 5).fill({ color, alpha: 0.1 * (1 - k) }); });
  }

  /** Embers rising from a fire, or fireflies that wander about. */
  private drift(ms: number) {
    if (this.calm || this.air === "clear") return;
    this.emberClock += ms;
    if (this.emberClock < (this.air === "embers" ? 150 : 320)) return;
    this.emberClock = 0;
    if (this.air === "fireflies") this.spark(Math.random() * this.host.clientWidth, this.host.clientHeight * (0.3 + Math.random() * 0.6), 0xe6ffa0, { vx: (Math.random() - 0.5) * 30, vy: -6 - Math.random() * 12, gravity: 0, life: 3.6, size: 0.2 + Math.random() * 0.2 });
    else this.spark(Math.random() * this.host.clientWidth, this.host.clientHeight * (0.7 + Math.random() * 0.3), 0xffa35c, { vx: 8 + Math.random() * 14, vy: -20 - Math.random() * 30, gravity: -4, life: 3.4, size: 0.12 + Math.random() * 0.14 });
  }

  private spark(x: number, y: number, color: number, o: Omit<Spark, "sprite" | "age" | "spin">, shape: Shape = "dot") {
    if (this.sparks.length > 240) return;
    const sprite = new Sprite(this.shapes[shape]);
    sprite.anchor.set(0.5);
    sprite.position.set(x, y);
    sprite.tint = color;
    sprite.scale.set(o.size);
    this.effects.addChild(sprite);
    this.sparks.push({ sprite, age: 0, spin: shape === "rock" || shape === "leaf" ? (Math.random() - 0.5) * 16 : 0, ...o });
  }

  private moveSparks(dt: number) {
    this.sparks = this.sparks.filter((p) => {
      p.age += dt;
      if (p.age >= p.life) { p.sprite.destroy(); return false; }
      p.vy += p.gravity * dt;
      p.sprite.x += p.vx * dt;
      p.sprite.y += p.vy * dt;
      p.sprite.alpha = 1 - (p.age / p.life) ** 2;
      if (p.spin) p.sprite.rotation += p.spin * dt;
      return true;
    });
  }

  private burst(x: number, y: number, color: number, count: number, force: number) {
    for (let i = 0; i < (this.calm ? count / 3 : count); i++) {
      const a = Math.random() * Math.PI * 2, v = force * (0.3 + Math.random() * 0.7);
      this.spark(x, y, i % 4 ? color : 0xfff3d6, { vx: Math.cos(a) * v, vy: Math.sin(a) * v - force * 0.25, gravity: force * 1.6, life: 0.35 + Math.random() * 0.4, size: 0.2 + Math.random() * 0.45 });
    }
  }

  /** Pieces of the element itself: flames, drops, bolts, rocks or leaves. */
  private debris(c: Spot, element: Element, count: number, force: number) {
    const shape = DEBRIS[element], heavy = shape === "rock" || shape === "drop";
    for (let i = 0; i < (this.calm ? count / 3 : count); i++) {
      const a = Math.random() * Math.PI * 2, v = force * (0.35 + Math.random() * 0.65);
      this.spark(c.x + Math.cos(a) * 20 * c.s, c.y + Math.sin(a) * 26 * c.s, i % 3 ? COLOR[element] : { ember: 0xffc34a, tide: 0xd6f4ff, storm: 0xfff3a0, stone: 0xf0d8a8, thorn: 0xd8ffd0 }[element],
        { vx: Math.cos(a) * v, vy: Math.sin(a) * v - force * (heavy ? 0.7 : 0.4), gravity: shape === "flame" ? -force * 0.6 : shape === "leaf" ? force * 0.25 : force * 2.6, life: 0.5 + Math.random() * 0.45, size: (0.42 + Math.random() * 0.6) * Math.min(1.3, c.s) }, shape);
    }
  }

  // ───────────── Playing events ─────────────

  /** An expression that passes by itself, unless it is the last one. */
  private feel(a: Actor, mood: Mood, ms = 0) {
    const mine = ++a.moods;
    a.figure.setMood(mood);
    if (ms) void this.wait(ms).then(() => { if (a.moods === mine) a.figure.setMood(null); });
  }

  private actor = (id: string) => this.actors.find((a) => a.id === id);
  private centre = (a: Actor) => ({ x: a.figure.root.x, y: a.figure.root.y - (a.figure.height * a.home.scale) / 2 });

  /** Plays one event. Resolves when the next one may start; some movement carries on underneath. */
  async play(e: BattleEvent): Promise<void> {
    switch (e.type) {
      case "action": return this.perform(e.actor, e.action, e.target);
      case "hit": return this.impact(e);
      case "miss": {
        const a = this.actor(e.target);
        if (!a) return;
        sound.miss();
        this.label(a, "Miss", 0xcfcadf, 26);
        const back = a.side === 0 ? -34 : 34;
        return this.tween(300, (t) => { a.figure.root.x = a.home.x + Math.sin(t * Math.PI) * back * a.home.scale; });
      }
      case "resonance": return this.resonate(e.target, RESONANCES[e.resonance].name, e.from, e.into);
      case "ring": {
        const a = this.actor(e.target);
        if (a) a.ring = e.element;
        sound.ring(e.element);
        return this.wait(110);
      }
      case "shield": {
        const a = this.actor(e.target);
        if (!a) return;
        a.shield = e.shield;
        sound.ward();
        return this.wait(220);
      }
      case "shieldBreak": {
        const a = this.actor(e.target);
        if (!a) return;
        a.shield = 0;
        sound.shatter();
        const c = this.centre(a);
        this.burst(c.x, c.y, 0xcfe8ff, 26, 320);
        this.label(a, "Shield broken", 0xcfe8ff, 24);
        return this.wait(160);
      }
      case "dot": {
        const a = this.actor(e.target);
        if (!a) return;
        const c = this.centre(a), color = e.status === "burn" ? COLOR.ember : 0xe0566a;
        sound.burn();
        this.burst(c.x, c.y, color, 10, 150);
        this.label(a, String(e.amount), color, 26);
        return this.wait(260);
      }
      case "riposte": case "arc": {
        const from = this.actor(e.source), to = this.actor(e.target);
        if (!from || !to) return;
        this.bolt(this.centre(from), this.centre(to), e.type === "arc" ? COLOR.storm : 0xd9a441);
        sound.hit(false, e.type === "arc" ? "storm" : null);
        this.recoil(to, 12);
        this.label(to, String(e.amount), 0xfff3d6, 28);
        return this.wait(240);
      }
      case "status": {
        const a = this.actor(e.target);
        if (!a) return;
        if (e.status === "guard" || e.status === "riposte") a.bracing = true;
        this.label(a, STATUS_NAMES[e.status], 0xe9dfc9, 21, 34);
        return this.wait(130);
      }
      case "statusEnd": {
        const a = this.actor(e.target);
        if (a && (e.status === "guard" || e.status === "riposte")) a.bracing = false;
        return;
      }
      case "delay": {
        const a = this.actor(e.target);
        if (a) this.label(a, "Turn delayed", 0xe9dfc9, 21, 34);
        return this.wait(110);
      }
      case "announce": {
        const a = this.actor(e.actor);
        if (!a) return;
        a.charging = true;
        sound.warn();
        this.label(a, `Preparing: ${actionOf(setupOf(this.setup, e.actor), e.action).name}`, 0xffb08a, 28);
        return this.wait(620);
      }
      case "poiseBreak": {
        const a = this.actor(e.target);
        if (!a) return;
        a.charging = false;
        sound.shatter();
        sound.bell(196, 2.2, 0.3);
        const c = this.centre(a);
        this.burst(c.x, c.y, 0xd9a441, 40, 420);
        this.shake(14);
        this.label(a, e.cancelled ? "Poise broken! Attack stopped" : "Poise broken!", 0xffdf9a, 30);
        void this.tween(700, (t) => { a.figure.lean = Math.sin(t * Math.PI) * -0.22; });
        return this.wait(560);
      }
      case "heat": this.actor(e.target)?.figure.setHeat(e.heat); return;
      case "defeat": {
        const a = this.actor(e.target);
        if (!a) return;
        Object.assign(a, { ring: null, shield: 0, bracing: false, charging: false });
        const c = this.centre(a), root = a.figure.root;
        this.feel(a, "hurt");
        sound.bell(130, 1.6, 0.22);
        this.burst(c.x, c.y, 0x8e86a8, 30, 220);
        const big = a.figure.height > 240;
        if (big) { this.shake(20); this.flash(c.x, c.y, 0xff7a2d, 320 * a.home.scale, 900); }
        await this.tween(big ? 1300 : 620, (t) => {
          // People and beasts fall over. Something as heavy as a kiln sinks into the ground
          if (big) { root.y = a.home.y + ease.in(t) * 60 * a.home.scale; a.figure.lean = Math.sin(t * 40) * 0.03; } else a.figure.body.rotation = ease.in(t) * -1.35;
          root.alpha = t < 0.45 ? 1 : 1 - ease.in((t - 0.45) / 0.55);
        });
        a.down = true;
        root.visible = false;
        return;
      }
      case "turn": return this.wait(60);
      case "end": {
        const winners = this.actors.filter((a) => a.side === e.winner && !a.down);
        for (const a of winners) this.feel(a, "joy");
        void this.tween(900, (k) => { for (const a of winners) { a.figure.swing = -1.9 * ease.out(Math.min(1, k * 2.4)); a.figure.root.y = a.home.y - Math.abs(Math.sin(k * Math.PI * 2)) * 14 * a.home.scale * (1 - k); } });
        return this.wait(900);
      }
    }
  }

  private async perform(actorId: string, actionId: string, targetId: string) {
    const a = this.actor(actorId), t = this.actor(targetId), def = actionOf(setupOf(this.setup, actorId), actionId);
    if (!a || !t) return;
    const f = a.figure, color = def.element ? COLOR[def.element] : 0xe2a740;
    this.struck = def.element;
    if (def.kind === "ultimate") return this.finalToll(a, t);
    const grand = def.target === "enemy" && (def.power >= 180 || def.kind === "heavy") && a.portrait !== null;
    if (grand) await this.cutIn(a, def.name, color);
    else if (a !== t) this.name(a, def);
    if (def.target === "self") {
      sound.seal(def.element);
      if (def.kind !== "windup") this.name(a, def);
      if (def.kind !== "guard") void this.fx(620, castEffect(def.element, this.spot(a)));
      if (def.kind !== "guard") this.feel(a, "shout", 420);
      return this.tween(300, (k) => { const m = Math.sin(k * Math.PI); f.swing = -1 * m; f.stride = 0.16 * m; f.body.y = m * (def.kind === "guard" ? 6 : -9); });
    }
    const heavy = def.power >= 180, toward = Math.sign(t.home.x - a.home.x) || 1;
    // Seals are cast from where you stand. So is everything that belongs to paper, fans, dust and fire
    const caster = "person" in a.look ? ["weaver", "veil", "mute-bell"].includes(a.look.person.tool) && def.kind !== "strike" : a.look.creature === "moth" || a.look.creature === "kiln-mother";
    const cast = caster || def.effects.some((e) => e.type === "ring" || e.type === "detonate");
    a.charging = false;
    this.feel(a, "shout", heavy ? 900 : 620);
    if (cast) {
      sound.seal(def.element);
      void this.fx(heavy ? 640 : 500, castEffect(def.element, this.spot(a)));
      const c = this.centre(a);
      for (let i = 0; i < (heavy ? 16 : 9); i++) this.spark(c.x + (Math.random() - 0.5) * 90 * a.home.scale, a.home.y, color, { vx: 0, vy: -90 - Math.random() * 160, gravity: 0, life: 0.5 + Math.random() * 0.3, size: 0.3 + Math.random() * 0.4 }, def.element ? DEBRIS[def.element] : "dot");
      await this.tween(heavy ? 330 : 210, (k) => { f.lean = -0.1 * ease.out(k); f.swing = -1.5 * ease.out(k); f.stride = -0.12 * ease.out(k); });
      sound.swing(heavy);
      const from = this.spot(a);
      from.x += toward * 40 * a.home.scale;
      void this.fx(200, flight(def.element, from, this.spot(t), heavy));
      await this.tween(190, (k) => { f.lean = lerp(-0.1, 0.15, ease.out(k)); f.swing = lerp(-1.5, 0.3, ease.out(k)); f.stride = lerp(-0.12, 0.3, ease.out(k)); });
      void this.wait(heavy ? 160 : 80).then(() => this.tween(240, (k) => { f.lean = lerp(0.15, 0, k); f.swing = lerp(0.3, 0, k); f.stride = lerp(0.3, 0, k); }));
      return;
    }
    // Lean back, then go. The pause before a blow is what gives it weight
    await this.tween(heavy ? 280 : 150, (k) => {
      f.lean = -0.16 * ease.out(k);
      f.root.x = a.home.x - toward * 16 * a.home.scale * ease.out(k);
      f.swing = -1.25 * ease.out(k);
      f.stride = -0.2 * ease.out(k);
      f.body.y = 7 * ease.out(k);
    });
    sound.swing(heavy);
    const reach = t.home.x - toward * (78 * a.home.scale + ("creature" in t.look && t.look.creature === "kiln-mother" ? 110 : 34) * t.home.scale), start = f.root.x;
    void this.fx(280, rush(this.spot(a), { ...this.spot(t), x: reach }, color));
    void this.fx(420, dust(this.spot(a), heavy ? 1.5 : 1));
    // Great blows come from above. Whatever is as heavy as a kiln stays on the ground
    const leap = heavy && f.height < 240 ? Math.min(90, f.height * 0.4) * a.home.scale : 0;
    await this.tween(leap ? 230 : heavy ? 130 : 105, (k) => {
      f.root.x = lerp(start, reach, leap ? k : ease.in(k));
      f.root.y = a.home.y - Math.sin(k * Math.PI) * leap;
      f.body.y = 7 * (1 - k);
      f.stride = leap ? lerp(-0.2, 0.62, k) : Math.sin(k * Math.PI * 1.5) * 0.6;
      f.lean = lerp(-0.16, 0.24, k);
      f.swing = lerp(-1.25, 0.6, ease.in(k));
    });
    f.root.y = a.home.y;
    f.stride = 0.42;
    if (heavy) void this.fx(480, dust({ ...this.spot(a) }, 1.7));
    this.slash(this.centre(t), toward, def.element ? color : 0xffc13a, heavy);
    // Walk back while the hit plays out
    void this.wait(heavy ? 210 : 120).then(() => this.tween(230, (k) => {
      f.root.x = lerp(reach, a.home.x, ease.inOut(k));
      f.lean = lerp(0.24, 0, k);
      f.swing = lerp(0.6, 0, k);
      f.stride = Math.sin(k * Math.PI * 3) * 0.34 * (1 - k) + 0.42 * (1 - k) ** 3;
      f.root.y = a.home.y - Math.sin(k * Math.PI) * 20 * a.home.scale;
    }));
  }

  private async impact(e: Extract<BattleEvent, { type: "hit" }>) {
    const a = this.actor(e.target);
    if (!a) return;
    const total = e.amount + e.absorbed, max = setupOf(this.setup, e.target).stats.hp;
    const heavy = e.crit || total > max * 0.14, c = this.centre(a);
    a.shield = e.shield;
    sound.hit(heavy, this.struck);
    if (e.absorbed > 0) sound.ward();
    void this.fx(heavy ? 720 : 560, hitEffect(this.struck, this.spot(a), heavy));
    if (e.crit && this.struck) void this.fx(360, hitEffect(null, this.spot(a), true));
    this.flash(c.x, c.y, this.struck ? COLOR[this.struck] : 0xffd27a, (heavy ? 210 : 130) * a.home.scale);
    if (this.struck) this.debris(this.spot(a), this.struck, heavy ? 20 : 11, heavy ? 340 : 230);
    this.burst(c.x, c.y, e.absorbed > e.amount ? 0xcfe8ff : e.crit ? 0xffd27a : 0xff9d6b, heavy ? 18 : 9, heavy ? 380 : 250);
    // Lightning lights up everything, once
    if (this.struck === "storm" && heavy && !this.calm) void this.fx(150, (g, k) => g.rect(-60, -60, this.host.clientWidth + 120, this.host.clientHeight + 120).fill({ color: 0xf4efff, alpha: 0.34 * (1 - k) }));
    this.recoil(a, heavy ? 30 : 16);
    if (!this.calm) { this.frozen = heavy ? 85 : 40; this.shake(heavy ? 13 : 5); }
    const size = Math.min(66, 34 + (total / max) * 140);
    if (e.amount > 0) this.label(a, `${e.amount}${e.crit ? "!" : ""}`, e.crit ? 0xffd23f : e.matchup === "strong" ? 0xff9a3d : e.matchup === "weak" ? 0xc9c3dc : 0xfff6e0, size);
    if (e.absorbed > 0) this.label(a, `${e.absorbed} blocked`, 0xcfe8ff, 22, e.amount > 0 ? size * 0.72 : 0);
    if (e.matchup) this.label(a, e.matchup === "strong" ? "Strong element" : "Weak element", e.matchup === "strong" ? 0xffa35c : 0xb9b3cc, 19, size * 0.72 + (e.absorbed > 0 ? 24 : 0));
    return this.wait(heavy ? 300 : 210);
  }

  private async resonate(id: string, name: string, from: Element, into: Element) {
    const a = this.actor(id);
    if (!a) return;
    a.ring = null;
    sound.resonance(from, into);
    const c = this.centre(a), g = new Graphics();
    this.effects.addChild(g);
    this.label(a, name, 0xffe9bd, 38, -62);
    this.burst(c.x, c.y, COLOR[from], 18, 340);
    this.burst(c.x, c.y, COLOR[into], 18, 340);
    void this.tween(620, (t) => {
      g.clear();
      for (let i = 0; i < 4; i++) {
        const k = Math.max(0, ease.out(t) - i * 0.12);
        g.circle(c.x, c.y, k * 210 * a.home.scale).stroke({ width: 7 * (1 - t) + 0.5, color: COLOR[i % 2 ? from : into], alpha: 1 - t });
      }
    }).then(() => g.destroy());
    return this.wait(240);
  }

  /** The ultimate: the world goes dark, a great bell appears, and the blow lands with its toll. */
  private async finalToll(a: Actor, t: Actor) {
    const w = this.host.clientWidth, h = this.host.clientHeight, s = h / 420;
    const bell = new Graphics()
      .moveTo(-78, 90).quadraticCurveTo(-60, 60, -58, 0).quadraticCurveTo(-56, -84, 0, -90).quadraticCurveTo(56, -84, 58, 0).quadraticCurveTo(60, 60, 78, 90).closePath()
      .fill(0xf2b33d).stroke({ width: 7, color: INK, join: "round" }).poly([-60, 80, -46, 0, -44, -50, -20, -78, -30, 0, -34, 80]).fill({ color: 0xfff0b8, alpha: 0.75 }).moveTo(-62, 46).lineTo(62, 46).moveTo(-57, -26).lineTo(57, -26).stroke({ width: 7, color: 0x9c5a1c }).circle(0, 104, 15).fill(0xc9762a).stroke({ width: 6, color: INK }).circle(0, -102, 13).stroke({ width: 9, color: INK });
    bell.position.set(w / 2, h * 0.38);
    bell.scale.set(s);
    bell.alpha = 0;
    this.effects.addChildAt(bell, 0);
    await this.cutIn(a, "Final Toll", COLOR[a.elements[0] ?? "ember"]);
    this.feel(a, "shout", 1900);
    await this.tween(430, (k) => { a.figure.swing = -1.6 * ease.out(k); this.shade.alpha = 0.72 * k; bell.alpha = k; bell.rotation = -0.34 * ease.out(k); });
    await this.tween(190, (k) => { bell.rotation = lerp(-0.34, 0.22, ease.in(k)); });
    sound.finalToll();
    this.shake(18);
    const g = new Graphics();
    this.effects.addChild(g);
    void this.tween(900, (k) => {
      bell.rotation = 0.22 * Math.cos(k * 14) * (1 - k);
      g.clear();
      for (let i = 0; i < 5; i++) { const r = Math.max(0, ease.out(k) - i * 0.1); g.circle(w / 2, h * 0.38, r * w * 0.8).stroke({ width: 9 * (1 - k) + 0.5, color: i % 2 ? 0xf1e7d2 : COLOR[a.elements[0] ?? "ember"], alpha: 1 - k }); }
    }).then(() => g.destroy());
    await this.wait(260);
    const toward = Math.sign(t.home.x - a.home.x) || 1, reach = t.home.x - toward * 80 * a.home.scale;
    await this.tween(110, (k) => { a.figure.root.x = lerp(a.home.x, reach, ease.in(k)); a.figure.swing = lerp(-1.6, 0.7, k); });
    for (const tilt of [-0.6, 0.6]) this.slash(this.centre(t), toward, COLOR[a.elements[0] ?? "ember"], true, tilt);
    void this.wait(260).then(() => this.tween(420, (k) => {
      a.figure.root.x = lerp(reach, a.home.x, ease.inOut(k));
      a.figure.swing = lerp(0.7, 0, k);
      this.shade.alpha = 0.72 * (1 - k);
      bell.alpha = 1 - k;
    })).then(() => bell.destroy());
  }

  /** The face of whoever is about to do something great, on a strip that cuts across the picture. */
  private async cutIn(a: Actor, title: string, color: number) {
    if (!a.portrait || this.calm) return this.name(a, { name: title });
    const w = this.host.clientWidth, h = this.host.clientHeight, tall = Math.min(h * 0.42, 260), way = a.side === 0 ? 1 : -1, c = new Container(), slope = tall * 0.18;
    const strip = (grow: number) => [-w * 0.1, -tall / 2 + slope - grow, w * 1.1, -tall / 2 - slope - grow, w * 1.1, tall / 2 - slope + grow, -w * 0.1, tall / 2 + slope + grow];
    const edge = new Graphics().poly(strip(10)).fill(INK).poly(strip(5)).fill(0xffe9b0), band = new Graphics().poly(strip(0)).fill(INK).poly(strip(0)).fill({ color, alpha: 0.62 }), mask = new Graphics().poly(strip(0)).fill(0xffffff), lines = new Graphics();
    const face = new Sprite(a.portrait), size = tall * 1.7, near = size * 0.44, home = way > 0 ? near : w - near;
    face.anchor.set(0.5, 0.46);
    face.scale.set((size / a.portrait.width) * way, size / a.portrait.height);
    face.x = home;
    const t = new Text({ text: title, style: { fontFamily: "Potta One", fontSize: Math.min(tall * 0.3, 64), fill: 0xfff6e0, stroke: { color: INK, width: 12, join: "round" } } });
    t.anchor.set(0.5);
    t.scale.set(Math.min(1, (w * 0.46) / t.width));
    t.position.set(way > 0 ? w * 0.62 : w * 0.38, 0);
    c.addChild(edge, band, lines, face, t, mask);
    face.mask = mask;
    lines.mask = mask;
    c.position.set(0, h * 0.46);
    this.effects.addChild(c);
    sound.seal(a.elements[0] ?? null);
    const rows = Array.from({ length: 16 }, () => ({ y: (Math.random() - 0.5) * tall * 1.2, x: Math.random(), l: 0.15 + Math.random() * 0.3, thick: 1.5 + Math.random() * 5 }));
    const speed = (k: number) => { lines.clear(); for (const r of rows) { const x = ((((r.x - way * k * 2.2) % 1) + 1) % 1) * w * 1.5 - w * 0.25; lines.rect(x, r.y, r.l * w, r.thick).fill({ color: 0xffffff, alpha: 0.4 }); } };
    await this.tween(150, (k) => { c.scale.y = ease.out(k); speed(k * 0.2); face.x = home - way * w * 0.2 * (1 - ease.out(k)); t.alpha = k; });
    await this.tween(430, (k) => { speed(0.2 + k * 0.6); face.x = home + way * size * 0.05 * k; });
    await this.tween(110, (k) => { c.scale.y = 1 - ease.in(k); });
    c.destroy({ children: true });
  }

  // ───────────── Pieces ─────────────

  private shake(amount: number) { if (!this.calm) this.shaking = Math.max(this.shaking, amount); }

  private recoil(a: Actor, distance: number) {
    const back = (a.side === 0 ? -1 : 1) * distance * a.home.scale;
    if (!this.calm) a.figure.body.tint = 0xff9d8a;
    this.feel(a, "hurt", 520);
    void this.tween(300, (t) => {
      a.figure.root.x = a.home.x + back * Math.sin(t * Math.PI) * (1 - t * 0.4);
      a.figure.lean = -0.24 * Math.sin(t * Math.PI);
      a.figure.stride = -0.26 * Math.sin(t * Math.PI);
      if (t > 0.35) a.figure.body.tint = 0xffffff;
    });
  }

  private slash(c: { x: number; y: number }, toward: number, color: number, heavy: boolean, tilt = (Math.random() - 0.5) * 0.7) {
    const g = new Graphics(), r = (heavy ? 118 : 82) * (this.actors[0]?.home.scale ?? 1);
    g.position.set(c.x, c.y);
    g.rotation = tilt;
    g.scale.x = toward;
    this.effects.addChild(g);
    void this.tween(heavy ? 300 : 210, (t) => {
      const sweep = -1.5 + ease.out(t) * 2.9, tail = Math.max(-1.5, sweep - 1.9 * (1 - t * 0.5));
      g.clear().arc(-r * 0.4, 0, r, tail, sweep).arc(-r * 0.55, 0, r * (0.98 - 0.2 * (1 - t)), sweep, tail, true).closePath().fill({ color: 0xfffaf0, alpha: 1 - t }).stroke({ width: heavy ? 9 : 5, color, alpha: 1 - t });
    }).then(() => g.destroy());
  }

  private bolt(from: { x: number; y: number }, to: { x: number; y: number }, color: number) {
    const g = new Graphics();
    this.effects.addChild(g);
    const jag = Array.from({ length: 6 }, () => (Math.random() - 0.5) * 34);
    void this.tween(240, (t) => {
      g.clear().moveTo(from.x, from.y);
      jag.forEach((j, i) => g.lineTo(lerp(from.x, to.x, (i + 1) / 7), lerp(from.y, to.y, (i + 1) / 7) + j));
      g.lineTo(to.x, to.y).stroke({ width: 6 * (1 - t) + 1, color, alpha: 1 - t, join: "round" });
    }).then(() => g.destroy());
  }

  /** Floating text above a fighter. Positive `below` starts lower, so two labels do not overlap. */
  private label(a: Actor, text: string, color: number, size: number, below = 0) {
    const fit = Math.max(0.62, Math.min(1, this.host.clientWidth / 640, this.host.clientHeight / 300)), { left, right } = a.home;
    const t = new Text({ text, style: { fontFamily: "Potta One", fontSize: size * fit, fill: color, stroke: { color: INK, width: Math.max(6, size * 0.2) * fit, join: "round" } } });
    t.anchor.set(0.5);
    const half = Math.min(t.width / 2 + 6, (right - left) / 2), top = a.home.y - a.figure.height * a.home.scale * 0.96, cover = a.home.beside ? 0 : this.covered()?.heights[a.side] ?? 0, highest = cover + size * fit * 0.6;
    // The same for every size of text, or a small line would catch up with a large one above it
    const rise = Math.min(44 * fit, Math.max(26 * fit, top - cover - 20 * fit));
    let y = Math.max(highest + rise, top + below * fit);
    // Words that would touch line up below each other. All rise equally far, so comparing where they start is enough,
    // except that one placed above an older one also needs room for the older one to rise
    for (const other of [...a.labels].sort((p, q) => p.start - q.start)) {
      const gap = (other.size + size) * fit * 0.55;
      if (y > other.start - gap - rise && y < other.start + gap) y = other.start + gap;
    }
    const label = { start: y, size };
    t.position.set(Math.min(right - half, Math.max(left + half, a.home.x)), y);
    a.labels.add(label);
    this.effects.addChild(t);
    void this.tween(950, (k) => {
      t.y = y - ease.out(k) * rise;
      t.alpha = k < 0.65 ? 1 : 1 - (k - 0.65) / 0.35;
      if (!this.calm) t.scale.set(k < 0.1 ? lerp(1.9, 0.9, k / 0.1) : k < 0.18 ? lerp(0.9, 1, (k - 0.1) / 0.08) : 1);
    }).then(() => { a.labels.delete(label); t.destroy(); });
  }

  private name(a: Actor, def: Pick<ActionDef, "name">) { this.label(a, def.name, 0xf1e7d2, 24, -14); }
}
