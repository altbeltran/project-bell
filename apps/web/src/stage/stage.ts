// Lets PixiJS run under a content security policy that forbids generated code
import "pixi.js/unsafe-eval";
import { AccessibilitySystem, Application, Container, FillGradient, Graphics, Sprite, Text, Texture } from "pixi.js";
import { RESONANCES, STATUS_NAMES } from "@bell/content";
import { actionOf, setupOf } from "@bell/engine";
import type { ActionDef, BattleEvent, BattleSetup, Element, FighterState } from "@bell/engine";
import { sound } from "../audio/sound.ts";
import { COLOR, drawFigure } from "./figures.ts";
import type { Figure, Look } from "./figures.ts";

// The panels around the scene already carry its information for assistive technology. PixiJS would add
// an unexplained hidden button of its own, so its accessibility part is never registered
Object.assign(AccessibilitySystem.extension, { type: [] });

export interface Cast {
  id: string;
  look: Look;
  side: 0 | 1;
  elements: readonly Element[];
}

interface Actor extends Cast {
  figure: Figure;
  /** `clear` is how far down the scene is covered above this fighter. Words stay between `left` and `right`. */
  home: { x: number; y: number; scale: number; clear: number; left: number; right: number };
  /** Rings, shields and target marks. Drawn over the figure and not flipped. */
  marks: Graphics;
  ring: Element | null;
  shield: number;
  bracing: boolean;
  /** Words floating over this fighter right now. */
  labels: Set<{ start: number; size: number }>;
  charging: boolean;
  down: boolean;
}

const ease = {
  out: (t: number) => 1 - (1 - t) ** 3,
  in: (t: number) => t ** 3,
  inOut: (t: number) => (t < 0.5 ? 4 * t ** 3 : 1 - (-2 * t + 2) ** 3 / 2),
};
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;

interface Tween { elapsed: number; length: number; step: (t: number) => void; done: () => void }
interface Spark { sprite: Sprite; vx: number; vy: number; gravity: number; life: number; age: number; size: number }

/** Draws the fight. It is told what happened and never decides anything. */
export class Stage {
  private readonly app: Application;
  private readonly host: HTMLElement;
  private readonly world = new Container();
  private readonly backdrop = new Container();
  private readonly people = new Container();
  private readonly effects = new Container();
  private readonly shade = new Graphics();
  private readonly observer: ResizeObserver;
  private readonly dot: Texture;
  private actors: Actor[] = [];
  private tweens: Tween[] = [];
  private sparks: Spark[] = [];
  private shaking = 0;
  private frozen = 0;
  private time = 0;
  private emberClock = 0;
  private target: string | null = null;
  private setup: BattleSetup | null = null;
  speed = 1;
  /** Follows the system setting. Removes shaking and flashes and keeps movement short. */
  calm = matchMedia("(prefers-reduced-motion: reduce)").matches;
  onPick: (id: string) => void = () => {};
  /** What the panels at the top cover: the free space lies below `height`, and between `left` and `right`. */
  covered: () => { height: number; left: number; right: number } | null = () => null;

  static async create(host: HTMLElement): Promise<Stage> {
    const app = new Application();
    await Promise.all([
      app.init({ width: host.clientWidth || 300, height: host.clientHeight || 300, antialias: true, backgroundAlpha: 0, autoDensity: true, resolution: Math.min(devicePixelRatio || 1, 2), preference: "webgl" }),
      document.fonts.load("700 32px 'Shippori Mincho'"),
    ]);
    return new Stage(app, host);
  }

  private constructor(app: Application, host: HTMLElement) {
    this.app = app;
    this.host = host;
    app.canvas.setAttribute("aria-hidden", "true");
    host.appendChild(app.canvas);
    this.dot = app.renderer.generateTexture({ target: new Graphics().circle(8, 8, 8).fill(0xffffff), resolution: 2 });
    this.people.sortableChildren = true;
    this.shade.alpha = 0;
    this.world.addChild(this.backdrop, this.shade, this.people, this.effects);
    app.stage.addChild(this.world);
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
  }

  // ───────────── Scene ─────────────

  show(cast: Cast[], setup: BattleSetup | null = null) {
    this.setup = setup;
    this.target = null;
    this.shade.alpha = 0;
    this.people.removeChildren().forEach((c) => c.destroy({ children: true }));
    this.effects.removeChildren().forEach((c) => c.destroy({ children: true }));
    this.sparks = [];
    this.actors = cast.map((c) => {
      const figure = drawFigure(c.look, c.elements[0] ?? "ember", c.elements[1] ?? c.elements[0] ?? "ember");
      const marks = new Graphics();
      this.people.addChild(figure.root);
      this.effects.addChild(marks);
      if (c.side === 1) {
        figure.root.eventMode = "static";
        figure.root.cursor = "pointer";
        figure.root.on("pointertap", () => this.onPick(c.id));
      }
      return { ...c, figure, marks, home: { x: 0, y: 0, scale: 1, clear: 0, left: 0, right: 0 }, ring: null, shield: 0, bracing: false, labels: new Set(), charging: false, down: false };
    });
    this.layout();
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

  private layout() {
    const w = this.host.clientWidth, h = this.host.clientHeight;
    if (!w || !h) return;
    this.app.renderer.resize(w, h);
    this.shade.clear().rect(-60, -60, w + 120, h + 120).fill(0x07060d);
    const ground = h * 0.86;
    const sides = [0, 1].map((s) => this.actors.filter((a) => a.side === s));
    const alone = sides[1]!.length === 0;
    // On the start screen the title is at the top, so the moon hangs lower
    if (alone) this.paintBackdrop(w, h, w * 0.8, h * 0.34); else this.paintBackdrop(w, h, w * 0.62, h * 0.22);
    const size = (n: number) => (n > 2 ? 0.8 : n > 1 ? 0.92 : 1);
    const covered = this.covered() ?? { height: h * 0.2, left: 0, right: w }, free = covered.right - covered.left;
    /** The largest scale at which these fighters fit under what covers the top of the scene. */
    const fit = (team: Actor[], top: number) => Math.min(...team.map((a) => (ground - Math.min(top, h * 0.3) - h * 0.03) / ((a.figure.height + 22) * size(team.length))));
    // Half the room a face needs, and the distance of each duellist from the middle, at scale 1
    const FACE = 32, APART = 140;
    // A single fighter may stand between the panels, which leaves more height. Groups stand below them.
    const below = Math.min(...sides.filter((t) => t.length).map((t) => fit(t, covered.height)));
    const duel = sides.every((t) => t.length === 1), between = Math.min(fit(sides[0]!, 0), duel ? Math.min(fit(sides[1]!, 0), free / 2 / (FACE + APART)) : below);
    const beside = !alone && (duel ? between > below : free > between * FACE * 2);
    const scale = Math.min(w / 470, 1.9, beside ? between : below), face = FACE * scale;
    const apart = Math.min(free / 2 - face, Math.max(w * 0.13, APART * scale));
    const middle = Math.max(covered.left + face + apart, Math.min(w * 0.5, covered.right - face - apart));
    for (const team of sides) team.forEach((a, i) => {
      const n = team.length, spread = Math.min(w * 0.17, 130 * scale), inside = beside && n === 1;
      let x = w * 0.5;
      if (a.side === 1) x = inside ? middle + apart : w * (n < 3 ? 0.76 : 0.71) + (i - (n - 1) / 2) * spread;
      else if (!alone) x = !inside ? w * 0.23 : duel ? middle - apart : Math.max(covered.left + face, Math.min(w * 0.36, covered.right - face));
      a.home = {
        x, y: ground - (n > 1 ? (i % 2) * 26 * scale : 0), scale: scale * size(n), clear: inside ? 0 : covered.height,
        left: inside ? covered.left : 0, right: inside ? covered.right : w,
      };
      a.figure.root.position.set(a.home.x, a.home.y);
      a.figure.root.scale.set(a.home.scale * (a.side === 0 ? 1 : -1), a.home.scale);
      a.figure.root.zIndex = a.home.y;
    });
  }

  /** Kagaribi at night: a caldera rim, kiln chimneys with lit windows, and a low red glow. */
  private paintBackdrop(w: number, h: number, moonX: number, moonY: number) {
    this.backdrop.removeChildren().forEach((c) => c.destroy());
    const sky = new FillGradient({ type: "linear", start: { x: 0, y: 0 }, end: { x: 0, y: 1 }, colorStops: [{ offset: 0, color: 0x14122a }, { offset: 0.5, color: 0x3a2145 }, { offset: 0.8, color: 0x9a4335 }, { offset: 1, color: 0xd9743d }] });
    const g = new Graphics().rect(-60, -60, w + 120, h * 0.8 + 60).fill(sky);
    const u = Math.min(w / 900, 1.3), moon = Math.min(w, h) * 0.11;
    g.circle(moonX, moonY, moon * 1.5).fill({ color: 0xffe2b0, alpha: 0.06 });
    g.moveTo(moonX + moon * 0.5, moonY - moon * 0.866).arc(moonX, moonY, moon, -Math.PI / 3, Math.PI / 6, true)
      .quadraticCurveTo(moonX - moon * 0.55, moonY + moon * 0.35, moonX + moon * 0.5, moonY - moon * 0.866).closePath().fill(0xf6deb0);
    const ridge = (base: number, height: number, color: number, seed: number) => {
      g.moveTo(-60, h);
      for (let i = 0; i <= 16; i++) g.lineTo(-60 + ((w + 120) * i) / 16, h * base - Math.abs(Math.sin(i * 1.7 + seed) * 0.6 + Math.sin(i * 0.9 + seed * 2) * 0.4) * h * height);
      g.lineTo(w + 60, h).closePath().fill(color);
    };
    ridge(0.62, 0.2, 0x4a2742, 1.2);
    ridge(0.7, 0.13, 0x331c36, 4.1);
    for (let i = 0; i < 9; i++) {
      const x = w * (0.04 + i * 0.118), tall = h * (0.12 + ((i * 37) % 10) / 90), width = (16 + ((i * 13) % 12)) * u + 6, base = h * 0.78;
      g.poly([x - width, base, x - width * 0.6, base - tall, x + width * 0.6, base - tall, x + width, base]).fill(0x22142b);
      g.poly([x - width * 0.95, base - tall, x, base - tall - 12 * u - 4, x + width * 0.95, base - tall]).fill(0x1a0f22);
      if (i % 3 !== 1) g.roundRect(x - 3, base - tall * 0.6, 6, 9, 2).fill(0xffc46b);
    }
    const floor = new FillGradient({ type: "linear", start: { x: 0, y: 0 }, end: { x: 0, y: 1 }, colorStops: [{ offset: 0, color: 0x3b2233 }, { offset: 1, color: 0x15101f }] });
    g.rect(-60, h * 0.77, w + 120, h * 0.23 + 60).fill(floor);
    for (let i = 0; i < 6; i++) g.moveTo(-60, h * (0.8 + i * 0.035)).lineTo(w + 60, h * (0.8 + i * 0.035)).stroke({ width: 1 + i * 0.4, color: 0x0d0b15, alpha: 0.35 });
    this.backdrop.addChild(g);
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
        g.ellipse(x, y, r * 1.25, r * 0.3).stroke({ width: 3, color: 0xf1e7d2, alpha: 0.9 });
      }
      if (a.ring) for (let i = 0; i < 2; i++) {
        const k = (this.time * 0.8 + i / 2) % 1;
        g.ellipse(x, mid, (40 + k * 46) * s, (52 + k * 50) * s).stroke({ width: 3.5 * (1 - k) + 0.5, color: COLOR[a.ring], alpha: 1 - k });
      }
      if (a.shield > 0) g.ellipse(x, mid, 72 * s, 0.62 * a.figure.height * s).fill({ color: 0x9fd4ff, alpha: 0.1 }).stroke({ width: 3, color: 0xcfe8ff, alpha: 0.55 + Math.sin(this.time * 3) * 0.15 });
      if (a.bracing) {
        // Without moveTo, the arc would be joined to whatever was drawn before it
        const cx = x + (a.side === 0 ? 34 : -34) * s, r = 58 * s, from = a.side === 0 ? -0.9 : Math.PI - 0.9;
        g.moveTo(cx + Math.cos(from) * r, mid + Math.sin(from) * r).arc(cx, mid, r, from, from + 1.8).stroke({ width: 5, color: 0xd9a441, alpha: 0.8 });
      }
      if (a.charging) for (let i = 0; i < 3; i++) {
        const k = 1 - ((this.time * 1.1 + i / 3) % 1);
        g.ellipse(x, mid, (30 + k * 100) * s, (40 + k * 110) * s).stroke({ width: 3, color: 0xff5a1f, alpha: 0.7 * (1 - k) });
      }
    }
  }

  /** Embers rising through the scene. */
  private drift(ms: number) {
    if (this.calm) return;
    this.emberClock += ms;
    if (this.emberClock < 170) return;
    this.emberClock = 0;
    this.spark(Math.random() * this.host.clientWidth, this.host.clientHeight * (0.7 + Math.random() * 0.3), 0xffa35c, { vx: 8 + Math.random() * 14, vy: -20 - Math.random() * 30, gravity: -4, life: 3.4, size: 0.12 + Math.random() * 0.14 });
  }

  private spark(x: number, y: number, color: number, o: Omit<Spark, "sprite" | "age">) {
    if (this.sparks.length > 240) return;
    const sprite = new Sprite(this.dot);
    sprite.anchor.set(0.5);
    sprite.position.set(x, y);
    sprite.tint = color;
    sprite.scale.set(o.size);
    this.effects.addChild(sprite);
    this.sparks.push({ sprite, age: 0, ...o });
  }

  private moveSparks(dt: number) {
    this.sparks = this.sparks.filter((p) => {
      p.age += dt;
      if (p.age >= p.life) { p.sprite.destroy(); return false; }
      p.vy += p.gravity * dt;
      p.sprite.x += p.vx * dt;
      p.sprite.y += p.vy * dt;
      p.sprite.alpha = 1 - p.age / p.life;
      return true;
    });
  }

  private burst(x: number, y: number, color: number, count: number, force: number) {
    for (let i = 0; i < (this.calm ? count / 3 : count); i++) {
      const a = Math.random() * Math.PI * 2, v = force * (0.3 + Math.random() * 0.7);
      this.spark(x, y, i % 4 ? color : 0xfff3d6, { vx: Math.cos(a) * v, vy: Math.sin(a) * v - force * 0.25, gravity: force * 1.6, life: 0.35 + Math.random() * 0.4, size: 0.2 + Math.random() * 0.45 });
    }
  }

  // ───────────── Playing events ─────────────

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
        const def = this.setup && actionOf(setupOf(this.setup, e.actor), e.action);
        this.label(a, `Preparing: ${def?.name ?? ""}`, 0xffb08a, 28);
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
        void this.tween(700, (t) => { a.figure.body.rotation = Math.sin(t * Math.PI) * -0.16; });
        return this.wait(560);
      }
      case "heat": this.actor(e.target)?.figure.setHeat(e.heat); return;
      case "defeat": {
        const a = this.actor(e.target);
        if (!a) return;
        Object.assign(a, { ring: null, shield: 0, bracing: false, charging: false });
        const c = this.centre(a), root = a.figure.root;
        sound.bell(130, 1.6, 0.22);
        this.burst(c.x, c.y, 0x8e86a8, 30, 220);
        await this.tween(520, (t) => { a.figure.body.rotation = ease.in(t) * -1.2; root.alpha = 1 - ease.in(t); });
        a.down = true;
        root.visible = false;
        return;
      }
      case "turn": return this.wait(60);
      case "end": return this.wait(350);
    }
  }

  private async perform(actorId: string, actionId: string, targetId: string) {
    const a = this.actor(actorId), t = this.actor(targetId);
    const def = this.setup && actionOf(setupOf(this.setup, actorId), actionId);
    if (!a || !t || !def) return;
    if (def.kind === "ultimate") return this.finalToll(a, t);
    if (a !== t) this.name(a, def);
    if (def.target === "self") {
      sound.seal(def.element);
      const c = this.centre(a);
      if (def.element) this.burst(c.x, c.y, COLOR[def.element], 12, 170);
      if (def.kind !== "windup") this.name(a, def);
      return this.tween(260, (k) => { a.figure.body.y = Math.sin(k * Math.PI) * -9; });
    }
    const heavy = def.power >= 180, ranged = a.look === "weaver" || a.look === "moth" || a.look === "kiln-mother";
    a.charging = false;
    const toward = Math.sign(t.home.x - a.home.x) || 1;
    // Lean back, then go. The pause before a blow is what gives it weight
    await this.tween(heavy ? 260 : 150, (k) => {
      a.figure.body.rotation = -0.13 * ease.out(k);
      a.figure.root.x = a.home.x - toward * 14 * a.home.scale * ease.out(k);
      if (a.figure.arm) a.figure.arm.rotation = -1.1 * ease.out(k);
    });
    sound.swing(heavy);
    const reach = ranged ? a.home.x + toward * 22 * a.home.scale : t.home.x - toward * 96 * Math.max(a.home.scale, t.home.scale);
    const start = a.figure.root.x;
    if (ranged) void this.throwAt(this.centre(a), this.centre(t), def.element ? COLOR[def.element] : 0xf1e7d2, heavy);
    await this.tween(ranged ? 190 : heavy ? 130 : 95, (k) => {
      a.figure.root.x = lerp(start, reach, ease.in(k));
      a.figure.body.rotation = lerp(-0.13, 0.2, k);
      if (a.figure.arm) a.figure.arm.rotation = lerp(-1.1, 0.55, ease.in(k));
    });
    if (!ranged) this.slash(this.centre(t), toward, def.element ? COLOR[def.element] : 0xf1e7d2, heavy);
    // Walk back while the hit plays out
    void this.wait(heavy ? 190 : 110).then(() => this.tween(230, (k) => {
      a.figure.root.x = lerp(reach, a.home.x, ease.inOut(k));
      a.figure.body.rotation = lerp(0.2, 0, k);
      if (a.figure.arm) a.figure.arm.rotation = lerp(0.55, 0, k);
    }));
  }

  private async impact(e: Extract<BattleEvent, { type: "hit" }>) {
    const a = this.actor(e.target);
    if (!a) return;
    const total = e.amount + e.absorbed, max = this.setup ? setupOf(this.setup, e.target).stats.hp : 1000;
    const heavy = e.crit || total > max * 0.14, c = this.centre(a);
    a.shield = e.shield;
    sound.hit(heavy, null);
    if (e.absorbed > 0) sound.ward();
    this.burst(c.x, c.y, e.absorbed > e.amount ? 0xcfe8ff : e.crit ? 0xffd27a : 0xff9d6b, heavy ? 26 : 13, heavy ? 380 : 250);
    this.recoil(a, heavy ? 30 : 16);
    if (!this.calm) { this.frozen = heavy ? 85 : 40; this.shake(heavy ? 13 : 5); }
    const size = Math.min(58, 30 + (total / max) * 130);
    if (e.amount > 0) this.label(a, `${e.amount}${e.crit ? "!" : ""}`, e.crit ? 0xffd27a : e.matchup === "strong" ? 0xffa35c : e.matchup === "weak" ? 0xb9b3cc : 0xfff3d6, size);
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

  /** The ultimate: the night goes dark, a great bell appears, and the blow lands with its toll. */
  private async finalToll(a: Actor, t: Actor) {
    const w = this.host.clientWidth, h = this.host.clientHeight, s = h / 420;
    const bell = new Graphics()
      .moveTo(-78, 90).quadraticCurveTo(-60, 60, -58, 0).quadraticCurveTo(-56, -84, 0, -90).quadraticCurveTo(56, -84, 58, 0).quadraticCurveTo(60, 60, 78, 90).closePath()
      .fill({ color: 0xd9a441, alpha: 0.95 }).moveTo(-62, 46).lineTo(62, 46).moveTo(-57, -26).lineTo(57, -26).stroke({ width: 6, color: 0x7a5418 }).circle(0, 102, 15).fill(0xb5842c).circle(0, -100, 12).stroke({ width: 7, color: 0xb5842c });
    bell.position.set(w / 2, h * 0.38);
    bell.scale.set(s);
    bell.alpha = 0;
    this.effects.addChildAt(bell, 0);
    this.name(a, { name: "Final Toll" });
    await this.tween(430, (k) => { this.shade.alpha = 0.72 * k; bell.alpha = k; bell.rotation = -0.34 * ease.out(k); });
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
    await this.tween(110, (k) => { a.figure.root.x = lerp(a.home.x, reach, ease.in(k)); });
    for (const tilt of [-0.6, 0.6]) this.slash(this.centre(t), toward, COLOR[a.elements[0] ?? "ember"], true, tilt);
    void this.wait(260).then(() => this.tween(420, (k) => {
      a.figure.root.x = lerp(reach, a.home.x, ease.inOut(k));
      this.shade.alpha = 0.72 * (1 - k);
      bell.alpha = 1 - k;
    })).then(() => bell.destroy());
  }

  // ───────────── Pieces ─────────────

  private shake(amount: number) { if (!this.calm) this.shaking = Math.max(this.shaking, amount); }

  private recoil(a: Actor, distance: number) {
    const back = (a.side === 0 ? -1 : 1) * distance * a.home.scale;
    if (!this.calm) a.figure.body.tint = 0xff9d8a;
    void this.tween(260, (t) => {
      a.figure.root.x = a.home.x + back * Math.sin(t * Math.PI) * (1 - t * 0.4);
      a.figure.body.rotation = -0.12 * Math.sin(t * Math.PI);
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

  private throwAt(from: { x: number; y: number }, to: { x: number; y: number }, color: number, heavy: boolean) {
    const g = new Graphics();
    this.effects.addChild(g);
    return this.tween(190, (t) => {
      const x = lerp(from.x, to.x, t), y = lerp(from.y, to.y, t) - Math.sin(t * Math.PI) * 26, r = heavy ? 17 : 11;
      g.clear().circle(x, y, r * 1.7).fill({ color, alpha: 0.3 }).circle(x, y, r).fill(color).circle(x, y, r * 0.5).fill(0xfffaf0);
      this.spark(x, y, color, { vx: 0, vy: 20, gravity: 0, life: 0.3, size: 0.5 });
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
    const t = new Text({ text, style: { fontFamily: "Shippori Mincho", fontWeight: "700", fontSize: size * fit, fill: color, stroke: { color: 0x0d0b15, width: 5, join: "round" } } });
    t.anchor.set(0.5);
    const half = Math.min(t.width / 2 + 6, (right - left) / 2), top = a.home.y - a.figure.height * a.home.scale * 0.96, highest = a.home.clear + size * fit * 0.6;
    const rise = Math.min(44 * fit, Math.max(26 * fit, top - highest));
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
      if (!this.calm) t.scale.set(k < 0.12 ? lerp(1.5, 1, k / 0.12) : 1);
    }).then(() => { a.labels.delete(label); t.destroy(); });
  }

  private name(a: Actor, def: Pick<ActionDef, "name">) { this.label(a, def.name, 0xf1e7d2, 24, -14); }
}
