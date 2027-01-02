import "pixi.js/unsafe-eval";
import { AccessibilitySystem, Container, Graphics, Sprite, Texture, isWebGLSupported } from "pixi.js";
import type { Application } from "pixi.js";
import type { Key } from "../fx/books.ts";
import { TONES } from "../fx/brush.ts";
import type { AuraId } from "../art/auras.ts";
import type { PersonLook } from "../art/person.ts";
import { createActor } from "../motion/actor.ts";
import type { Actor } from "../motion/actor.ts";
import { clamp, lerp } from "../motion/bend.ts";
import { roofMoves } from "../motion/clips/roof.ts";
import type { Move } from "../motion/clips.ts";
import { Aura, TONE_OF } from "./aura.ts";
import { COURSES, HOME, TALL, lasts, momentOf } from "./course.ts";
import type { CourseId } from "./course.ts";
import { Library } from "./library.ts";
import { closeSurface, openSurface, whenLost } from "./surface.ts";

// The roof of the main menu, alive. The ninja comes over the roofs of Kagaribi, lands in front of the viewer, and has
// something to do for as long as somebody looks, without a sound and without being asked. One canvas over the painting, which is 1600 × 900. The ways are in
// course.ts, the movements in motion/clips/roof.ts and the auras in aura.ts.

// PixiJS would lay an invisible button over the page on phones. The page has buttons of its own
Object.assign(AccessibilitySystem.extension, { type: [] });

/** How strongly an aura burns while nothing happens. */
const STEADY = 0.72;
const INK = 0x2b1628, random = (a: number, b: number) => a + Math.random() * (b - a), wave = (x: number) => Math.sin(x * Math.PI * 2);
/** Where smoke rises: the mountain, and two chimneys. */
const SMOKE = [[712, 264, 30], [350, 498, 17], [1440, 508, 17]] as const;
const TOWER_BELL = [940, 490] as const;
/** What the ninja does between two rounds over the roofs. */
type Trick = "strikes" | "kindle" | "backflip" | "twirl" | "leap" | "dodge" | "jutsu";
const TRICKS: readonly Trick[] = ["twirl", "strikes", "kindle", "backflip", "leap", "dodge", "jutsu"];

/** What the page wants to know. `ready` is asked when everything is drawn: does a still picture already stand on the roof? */
export interface Ears { ready(): boolean; again(): void; gone(): boolean; landed(): void }
interface Bird { x: number; y: number; home: readonly [number, number]; phase: number; size: number; mode: "sit" | "away" | "back"; since: number; from: readonly [number, number]; to: readonly [number, number]; color: number }

export class RoofLife {
  private app: Application;
  private host: HTMLElement;
  private ears: Ears;
  private observer: ResizeObserver;
  private made: number;
  private clock = 0;
  private closed = false;
  private actor: Actor | null = null;
  private aura: Aura;
  private library: Library;
  private tone: ReturnType<typeof toneOf>;
  /** From the back to the front. */
  private far = new Container();
  private streak = new Graphics();
  private under = new Container();
  private stand = new Container();
  private over = new Container();
  private flock = new Graphics();
  private shade = new Graphics().ellipse(0, 0, 120, 20).fill({ color: 0x07050f, alpha: 0.34 });
  private moving: ((t: number, dt: number) => void)[] = [];
  private playing: { sprite: Sprite; key: Key; age: number; layer: Container }[] = [];
  private textures: Texture[] = [];
  private birds: Bird[] = [];
  private waiting: { at: number; done: () => void }[] = [];
  private trip: { id: CourseId; time: number; leg: number; clip: string; done: () => void } | null = null;
  /** Where the middle of the body was a moment ago, for the streak behind it. */
  private past: { x: number; y: number; tall: number; t: number }[] = [];
  private blaze = 0;
  private rung = -9;

  /** Gives null when there are no graphics to draw with. The still picture of the page stays then. */
  static async open(host: HTMLElement, look: PersonLook, aura: AuraId, ears: Ears): Promise<RoofLife | null> {
    if (!isWebGLSupported()) return null;
    const w = host.clientWidth || 844, h = host.clientHeight || 475;
    const resolution = Math.max(1, Math.min(devicePixelRatio || 1, 3, Math.sqrt(3.2e6 / (w * h))));
    const zoom = (HOME.tall / TALL) * (w / 1600) * resolution * 1.1;
    // The aura of the picture stands still. This one does not
    const [app, actor] = await Promise.all([openSurface(w, h, resolution), createActor({ ...look, aura: "none" }, 1 / TALL, zoom, roofMoves(look.tool))]);
    if (ears.gone()) { actor.destroy(); closeSurface(app); return null; }
    return new RoofLife(app, host, ears, actor, aura);
  }
  private constructor(app: Application, host: HTMLElement, ears: Ears, actor: Actor, aura: AuraId) {
    this.app = app; this.host = host; this.ears = ears; this.actor = actor; this.aura = new Aura(aura); this.tone = toneOf(aura); this.made = host.clientWidth / 1600;
    app.canvas.setAttribute("aria-hidden", "true");
    whenLost(app, () => ears.again());
    host.append(app.canvas);
    // Effects are drawn for a canvas where somebody is 205 units tall. Here they are a good deal larger
    this.library = new Library(Math.min(2, this.made * app.renderer.resolution * 2.2), ["none/dust", `${this.tone}/burst`, `${this.tone}/rise`], (t) => app.renderer.texture.initSource(t.source));
    void this.library.fill(() => new Promise((done) => setTimeout(done, 30)));
    app.stage.addChild(this.far, this.streak, this.shade, this.under, this.stand, this.over, this.flock);
    this.aura.addTo(this.under, this.over); this.stand.addChild(actor.root);
    this.smoke(); this.rings(); this.roost();
    actor.animator.onMark = (mark) => this.heard(mark);
    this.layout();
    this.observer = new ResizeObserver(() => this.layout());
    this.observer.observe(host);
    app.ticker.maxFPS = 60; app.ticker.add((t) => this.frame(Math.min(t.deltaMS, 50) / 1000));
    void actor.loadFaces(() => new Promise((done) => setTimeout(done, 60)));
    void this.live(ears.ready());
  }

  /** Another aura for the same ninja. They call it up at once, wherever they are in what they do. */
  wear(id: AuraId): void {
    if (this.closed || id === this.aura.kind) return;
    const { power } = this.aura; this.aura.destroy();
    this.aura = new Aura(id); this.aura.power = power * 0.4; this.aura.addTo(this.under, this.over); this.tone = toneOf(id);
    void this.library.hurry([`${this.tone}/rise`, `${this.tone}/burst`]);
    if (this.trip || !this.blaze) return;
    this.blaze = 1.9; this.scare();
    void this.wait(0.25).then(() => { if (!this.closed && !this.trip) this.show(`${this.tone}/rise`, HOME.x, HOME.y, 1.9, this.under); });
    void this.wait(1.1).then(() => { if (!this.closed && !this.trip && this.aura.kind === id) this.blaze = STEADY; });
  }

  private layout(): void {
    const w = this.host.clientWidth, h = this.host.clientHeight; if (!w || !h || this.closed) return;
    this.app.renderer.resize(w, h); this.app.stage.scale.set(w / 1600);
    if (w / 1600 > this.made * 1.35) this.ears.again();
  }

  // ───────────── What happens, one thing after the other ─────────────

  /** Resolves after so many seconds of this stage. They only go by while somebody looks. */
  private wait(seconds: number): Promise<void> { return new Promise((done) => this.waiting.push({ at: this.clock + seconds, done })); }
  private async live(seen: boolean): Promise<void> {
    if (seen) { this.settle(0); this.blaze = STEADY; } else await this.round("right");
    const todo: Trick[] = []; let rounds = 0, since = 0, last: Trick | null = null;
    while (!this.closed) {
      // Long enough to see them stand there, and no longer
      await this.wait(random(0.7, 1.4));
      if (this.closed) return;
      // After a few tricks it is time for another round
      if (++since > 4) { since = 0; await this.travel("away"); await this.round(rounds++ % 2 ? "right" : "left"); continue; }
      // All of them once in a new order, and never the same one twice in a row
      if (!todo.length) { todo.push(...[...TRICKS].sort(() => Math.random() - 0.5)); if (todo[0] === last) todo.push(todo.shift()!); }
      await this.trick((last = todo.shift()!));
    }
  }

  /** Stands at home and breathes. */
  private settle(fade: number): void {
    const a = this.actor!; a.root.position.set(HOME.x, HOME.y); a.root.scale.set(HOME.tall); a.root.rotation = 0; a.shadow.visible = true;
    a.animator.play("stand", { fade });
  }
  /** Over the roofs, and down in front of the viewer. */
  private async round(way: "left" | "right"): Promise<void> {
    await this.travel(way);
    if (this.closed) return;
    this.settle(0); this.actor!.animator.play("touchdown", { fade: 0.05 });
    this.show("none/dust", HOME.x, HOME.y + 10, 2.1, this.over); this.scare(); this.ears.landed();
    await this.wait(0.3); this.blaze = 1.7; this.show(`${this.tone}/rise`, HOME.x, HOME.y, 1.9, this.under);
    await this.wait(0.5); this.blaze = STEADY;
    await this.end(0.5);
  }
  private travel(id: CourseId): Promise<void> {
    this.blaze = 0; this.past = [];
    return new Promise((done) => { this.trip = { id, time: 0, leg: -1, clip: "", done }; this.follow(0); });
  }
  /** Until the move is over, and then slowly back to standing. */
  private async end(fade: number): Promise<void> { await this.actor!.animator.until(); if (!this.closed) this.actor!.animator.play("stand", { fade }); }

  private async trick(name: Trick): Promise<void> {
    const a = this.actor!.animator;
    if (name === "strikes") { a.play("strike", { fade: 0.18 }); await a.until(0.58); if (this.closed) return; a.play("special", { fade: 0.14 }); await this.end(0.5); }
    else if (name === "twirl") { a.play("twirl", { fade: 0.2 }); await this.end(0.5); }
    else if (name === "dodge") { a.play("dodge", { fade: 0.14 }); await a.until(0.9); if (this.closed) return; a.play("strike", { fade: 0.1 }); await this.end(0.5); }
    else if (name === "leap") { a.play("special", { fade: 0.2 }); await this.end(0.5); }
    else if (name === "jutsu") {
      a.play("cast", { fade: 0.2 }); this.blaze = 1.3; await a.until("release"); if (this.closed) return;
      this.blaze = 1.8; this.show(`${this.tone}/burst`, HOME.x + 265, HOME.y - 300, 1.5, this.over); this.show(`${this.tone}/rise`, HOME.x + 265, HOME.y, 1.5, this.under); this.scare();
      await this.end(0.5); if (!this.closed) this.blaze = STEADY;
    } else if (name === "kindle") {
      // All chakra drawn in, and then let go at once
      a.play("charge", { fade: 0.3 }); this.blaze = 1.25;
      await this.wait(1.25); if (this.closed) return;
      a.play("victory", { fade: 0.14 }); this.blaze = 2; this.show(`${this.tone}/burst`, HOME.x, HOME.y - 250, 2.5, this.under); this.show(`${this.tone}/rise`, HOME.x, HOME.y, 2.1, this.under); this.scare();
      await this.wait(1.5); if (this.closed) return;
      this.blaze = STEADY; a.play("stand", { fade: 0.55 });
    } else {
      a.play("charge", { fade: 0.14 }); await this.wait(0.2); if (this.closed) return;
      const was = this.blaze; await this.travel("backflip"); if (this.closed) return;
      this.settle(0); this.actor!.root.x = momentOf(COURSES.backflip, 9).x; this.show("none/dust", this.actor!.root.x, HOME.y + 10, 1.8, this.over); this.blaze = was || STEADY;
      a.play("touchdown", { fade: 0.06 }); await a.until(0.95); if (this.closed) return;
      // Back to the old place in one low step
      a.play("dash", { fade: 0.12 }); const from = this.actor!.root.x, began = this.clock, slide = (t: number) => { const k = clamp((t - began - 0.1) / 0.24, 0, 1); if (this.actor && !this.trip) this.actor.root.x = lerp(from, HOME.x, k); };
      this.moving.push(slide); await this.wait(0.42); this.moving.splice(this.moving.indexOf(slide), 1); if (this.closed) return;
      this.settle(0.45);
    }
  }
  private heard(mark: string): void {
    const a = this.actor!.animator, x = this.actor!.root.x + (a.pose.x / TALL) * HOME.tall;
    if (this.trip) return;
    if (mark === "land" && a.playing !== "touchdown") this.show("none/dust", x + 40, HOME.y + 8, a.playing === "special" ? 1.9 : 1.5, this.over);
    if (mark === "impact" && a.playing === "special") this.show(`${this.tone}/rise`, x + 250, HOME.y, 1.5, this.under);
  }

  // ───────────── Every frame ─────────────

  private frame(dt: number): void {
    this.clock += dt;
    for (const w of this.waiting.filter((w) => w.at <= this.clock)) { this.waiting.splice(this.waiting.indexOf(w), 1); w.done(); }
    for (const move of [...this.moving]) move(this.clock, dt);
    const a = this.actor; if (!a) return;
    if (this.trip) this.follow(dt); else a.update(dt, -130 - 90 * wave(this.clock / 6.3));
    // The aura lives around the body wherever a move takes it, a little late
    const { pose } = a.animator, home = !this.trip || this.trip.id === "backflip", want = home ? this.blaze * (1 + 0.1 * wave(this.clock / 3.1)) : 0;
    this.aura.power += (want - this.aura.power) * (1 - Math.exp(-dt * (want > this.aura.power ? 7 : home ? 3.4 : 12)));
    const size = HOME.tall / TALL;
    for (const g of [this.aura.behind, this.aura.before]) g.scale.set(size);
    const up = this.trip?.id === "backflip" ? a.root.y - HOME.y : Math.min(0, pose.y) * size;
    this.aura.lean = -0.3 - 0.22 * wave(this.clock / 6.3); this.aura.update(dt);
    for (const g of [this.aura.behind, this.aura.before]) g.position.set(a.root.x + pose.x * size * 0.8, HOME.y + up * 0.55);
    this.trail(); this.fly(dt);
    for (const e of [...this.playing]) {
      e.age += dt;
      const sheet = this.library.get(e.key), i = Math.floor(e.age * (sheet?.book.fps ?? 1));
      if (!sheet || i >= sheet.book.frames) { e.sprite.destroy(); this.playing.splice(this.playing.indexOf(e), 1); } else e.sprite.texture = sheet.frames[i]!;
    }
  }
  /** One step further on the way over the roofs. */
  private follow(dt: number): void {
    const trip = this.trip!, a = this.actor!, course = COURSES[trip.id]; trip.time += dt;
    const m = momentOf(course, trip.time), { root, animator } = a;
    if (m.clip !== trip.clip || (m.leg !== trip.leg && m.clip === "run")) { animator.play(m.clip as Move, { fade: trip.clip ? 0.07 : 0, rate: m.rate }); trip.clip = m.clip; }
    if (m.leg !== trip.leg) {
      trip.leg = m.leg;
      // Whoever runs up the tower makes its bell sound
      if (m.clip === "run" && Math.abs(Math.sin(m.turn)) > 0.9) this.rung = this.clock;
      if (m.clip === "perch") this.scare(true);
    }
    root.position.set(m.x, m.y); root.scale.set(m.tall * m.face, m.tall); root.rotation = m.turn;
    a.shadow.visible = !m.air && Math.abs(Math.sin(m.turn)) < 0.1;
    a.update(dt, m.clip === "run" ? -1050 * m.rate * 0.6 : m.air ? -520 : -130);
    const h = m.tall * 0.49; this.past.push({ x: m.x + Math.sin(m.turn) * h, y: m.y - Math.cos(m.turn) * h, tall: m.tall, t: this.clock });
    // Whoever comes down has a shadow waiting for them
    const near = m.air && (course.legs[m.leg] as { to?: unknown }).to === HOME ? m.k ** 2 : trip.id === "backflip" ? 0.6 + 0.4 * Math.abs(m.k * 2 - 1) : 0;
    this.shade.visible = near > 0; this.shade.position.set(trip.id === "backflip" ? m.x : HOME.x, HOME.y + 4); this.shade.scale.set(0.5 + near * 0.55); this.shade.alpha = near;
    if (trip.time >= lasts(course)) { this.trip = null; this.shade.visible = false; if (trip.id === "away") { root.visible = false; } trip.done(); }
    else root.visible = true;
  }
  /** Chakra that stays in the air for a moment, so that somebody so small and so fast can be followed. */
  private trail(): void {
    const g = this.streak, long = 0.34; g.clear();
    this.past = this.past.filter((p) => this.clock - p.t < long);
    if (this.past.length < 3) return;
    const { base, light } = TONES[this.tone], rim = (wide: number) => {
      const left: number[] = [], right: number[] = [];
      this.past.forEach((p, i) => { const a = this.past[Math.max(0, i - 1)]!, b = this.past[Math.min(this.past.length - 1, i + 1)]!, dx = b.x - a.x, dy = b.y - a.y, d = Math.hypot(dx, dy) || 1, w = p.tall * wide * (1 - (this.clock - p.t) / long) ** 1.2; left.push(p.x - (dy / d) * w, p.y + (dx / d) * w); right.unshift(p.x + (dy / d) * w, p.y - (dx / d) * w); });
      return [...left, ...right];
    };
    g.poly(rim(0.19)).fill({ color: base, alpha: 0.75 }).poly(rim(0.1)).fill({ color: light, alpha: 0.95 });
  }

  // ───────────── What else lives up here ─────────────

  private show(key: Key, x: number, y: number, size: number, layer: Container): void {
    const sheet = this.library.get(key); if (!sheet) return;
    const sprite = new Sprite(sheet.frames[0]!), [left, top, w, h] = sheet.book.box;
    sprite.anchor.set(-left / w, -top / h); sprite.position.set(x, y); sprite.scale.set(size / sheet.density); layer.addChildAt(sprite, 0);
    this.playing.push({ sprite, key, age: 0, layer });
  }
  private paint(g: Graphics, resolution = 3): Texture { const t = this.app.renderer.generateTexture({ target: g, resolution, antialias: true }); g.destroy(); this.textures.push(t); return t; }
  private smoke(): void {
    const puff = new Graphics(); for (const [x, y, r] of [[-9, 2, 9], [8, 3, 10], [0, -6, 11], [-3, 5, 9], [5, -2, 9]] as const) puff.circle(x, y, r).fill(0xffe9d6);
    puff.ellipse(-4, 8, 9, 4).fill({ color: 0xb58aa8, alpha: 0.4 });
    const texture = this.paint(puff);
    for (const [x, y, size] of SMOKE) for (let i = 0; i < 8; i++) {
      const s = new Sprite(texture), spin = random(-0.5, 0.5); s.anchor.set(0.5); this.far.addChild(s);
      this.moving.push((t) => { const k = (t / 8 + i / 8) % 1; s.position.set(x - size * 4.4 * k ** 1.4 + wave(t / 5 + i * 0.3) * 4 * k, y - size * 5.2 * k ** 0.85); s.scale.set((size / 15) * (0.35 + k * 1.2)); s.rotation = spin * k * 3; s.alpha = 0.7 * Math.min(1, k * 8) * (1 - k) ** 1.1; });
    }
  }
  /** The great bell in the tower, when somebody runs by: rings in the air. */
  private rings(): void {
    const g = new Graphics(); this.far.addChild(g);
    this.moving.push((t) => {
      g.clear(); const since = t - this.rung; if (since > 2.6) return;
      for (let i = 0; i < 4; i++) { const k = (since - i * 0.3) / 1.5; if (k > 0 && k < 1) g.circle(TOWER_BELL[0], TOWER_BELL[1], 24 + k * 170).stroke({ color: 0xfff1c4, width: 7 * (1 - k) + 1, alpha: 0.85 * (1 - k) }); }
    });
  }
  /** Sparrows on the ridge, until somebody lands among them. */
  private roost(): void {
    this.birds = ([[1376, 780], [1432, 779], [1484, 779], [1546, 779], [1590, 780], [912, 281], [968, 281]] as const).map((home, i) => ({ x: home[0], y: home[1], home, phase: i * 0.37, size: i > 4 ? 0.52 : random(0.95, 1.15), mode: "sit", since: 0, from: home, to: home, color: [0x8a5a3c, 0xa86f48, 0x7a4f3a][i % 3]! }));
  }
  private scare(tower = false): void {
    for (const b of this.birds) if (b.mode === "sit" && tower === b.home[1] < 400) { b.mode = "away"; b.since = -random(0, 0.16); b.from = [b.x, b.y]; b.to = tower ? [b.home[0] + random(-420, -200), random(-60, 40)] : [b.home[0] + random(60, 420), random(-120, 60)]; }
  }
  private fly(dt: number): void {
    const g = this.flock; g.clear();
    for (const b of this.birds) {
      b.since += dt;
      const time = b.mode === "away" ? 1.9 : 2.4, k = clamp(b.since / time, 0, 1), air = b.mode !== "sit" && b.since > 0;
      if (air) { const e = b.mode === "away" ? k ** 1.25 : 1 - (1 - k) ** 1.6; b.x = lerp(b.from[0], b.to[0], e); b.y = lerp(b.from[1], b.to[1], e) + Math.sin(k * Math.PI) * (b.mode === "away" ? 40 : -50); }
      if (b.mode === "away" && b.since > time + 5 + b.phase * 4) { b.mode = "back"; b.since = 0; b.from = [b.x, b.y]; b.to = b.home; }
      else if (b.mode === "back" && k >= 1) { b.mode = "sit"; [b.x, b.y] = b.home; }
      if (b.mode === "away" && k >= 1) continue;
      this.bird(g, b, air);
    }
  }
  private bird(g: Graphics, b: Bird, air: boolean): void {
    const s = b.size, t = this.clock + b.phase * 5, face = air ? Math.sign(b.to[0] - b.from[0]) || 1 : wave(t / 9) > 0 ? 1 : -1, hop = air ? 0 : Math.max(0, wave(t / 1.3) - 0.86) * 40 * s, peck = !air && wave(t / 3.1) > 0.8 ? 5 * s : 0;
    const { x } = b, y = b.y - hop, p = (px: number, py: number): [number, number] => [x + px * face * s, y + py * s], line = { color: INK, width: 2 * s + 0.6, join: "round" } as const;
    g.poly([...p(-10, -9), ...p(-25, air ? -12 : -5), ...p(-23, air ? -6 : 1), ...p(-8, -4)]).fill(b.color).stroke(line).ellipse(...p(0, -10), 13 * s, 9.5 * s).fill(b.color).stroke(line).ellipse(...p(3, -6.5), 8 * s, 5 * s).fill(0xf6e3c4);
    const [hx, hy] = p(11, -18 + peck); g.poly([hx + 5 * face * s, hy - 2 * s, hx + 14 * face * s, hy + 1 * s, hx + 5 * face * s, hy + 4 * s]).fill(0xf0a030).stroke(line).circle(hx, hy, 7.4 * s).fill(b.color).stroke(line).circle(hx + 2.6 * face * s, hy - 1.2 * s, 1.7 * s).fill(INK);
    if (!air) { g.moveTo(...p(-7, -12)).quadraticCurveTo(...p(2, -4), ...p(8, -11)).stroke({ color: INK, width: 1.6 * s }); return; }
    const flap = wave(t * 5.4) * 22; for (const k of [0.8, 1]) g.moveTo(...p(-7 * k, -13)).quadraticCurveTo(...p(-14, -14 - flap * k), ...p(-10 * k - 4, -18 - flap * 1.25 * k)).quadraticCurveTo(...p(4, -18 - flap * 0.5 * k), ...p(7, -13)).closePath().fill(k < 1 ? 0x5e3c30 : b.color).stroke(line);
  }

  destroy(): void {
    if (this.closed) return;
    this.closed = true; this.observer.disconnect();
    for (const w of this.waiting.splice(0)) w.done();
    this.trip?.done(); this.trip = null; this.actor?.animator.letGo();
    closeSurface(this.app);
    this.actor?.destroy(); this.actor = null; this.library.destroy();
    for (const t of this.textures) if (!t.destroyed) t.destroy(true);
  }
}
const toneOf = (aura: AuraId) => TONE_OF[aura];
