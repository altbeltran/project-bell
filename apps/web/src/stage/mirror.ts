import "pixi.js/unsafe-eval";
import { AccessibilitySystem, Container, Graphics, Sprite, isWebGLSupported } from "pixi.js";
import type { Application, Texture } from "pixi.js";
import type { AppearanceKey } from "@bell/content";
import type { Element } from "@bell/engine";
import type { AuraId } from "../art/auras.ts";
import { AURA_OF } from "../art/auras.ts";
import { PARTS, drawFace, drawParts } from "../art/person.ts";
import type { PersonLook } from "../art/person.ts";
import type { Key } from "../fx/books.ts";
import { TONES } from "../fx/brush.ts";
import { VIEW, createActor } from "../motion/actor.ts";
import type { Actor, Prints } from "../motion/actor.ts";
import { clamp, lerp, smooth } from "../motion/bend.ts";
import type { Move } from "../motion/clips.ts";
import { mirrorMoves } from "../motion/clips/mirror.ts";
import { raster } from "../motion/net.ts";
import { report } from "../report.ts";
import { Aura, TONE_OF } from "./aura.ts";
import { Library } from "./library.ts";
import { closeSurface, openSurface, whenLost } from "./surface.ts";

// The player's own ninja on a round stand, while they are being dressed and in their own room. They breathe, look at what the
// player points at, and never wait long before they do something. Whatever is chosen is put on in the middle of a movement,
// and they have an opinion about it. Everything is measured on the drawing grid: the feet are at 0, 0 and the head is at -610.

// PixiJS would lay an invisible button over the page on phones. The page has buttons of its own
Object.assign(AccessibilitySystem.extension, { type: [] });

/** What a player can ask for. */
export type Deed = "strike" | "cast" | "guard" | "hurt" | "victory" | "surprise";
/** Why somebody looks different: one piece, everything at once, or what they have learnt. */
export type Cause = AppearanceKey | "all" | "path" | null;
/** What the page does for the stage, and what it wants to know. */
export interface Ears { gone(): boolean; again(): void; ready(): void; heard(what: "swing" | "release" | "land", look: PersonLook): void }
type Act = "nod" | "admire" | "preen" | "stretch" | "wave" | "hop" | "bow" | "tap" | "glance" | "twirl" | "strikes" | "backflip" | "kindle" | "leap";

const TAU = Math.PI * 2, INK = 0x2b1628, random = (a: number, b: number) => a + Math.random() * (b - a), wave = (x: number) => Math.sin(x * TAU);
/** How strongly an aura burns while nothing happens, and how strongly for a moment. */
const STEADY = 0.74, FLARE = 1.6;
/** What there is to do beside the small mirrors: on the ground, so that each aura can be compared. */
const AT_HOME: readonly Act[] = ["glance", "admire", "twirl", "stretch", "hop", "wave", "kindle"];
/** What there is to do when nobody asks for anything: for the whole body, and for a head that fills the mirror. */
const PASTIMES: readonly Act[] = ["glance", "admire", "twirl", "stretch", "hop", "preen", "strikes", "tap", "backflip", "wave", "leap"], UP_CLOSE: readonly Act[] = ["glance", "nod", "preen", "glance", "wave"];
/** The answer to a new piece. It is short, and hides nothing of what has just been chosen. */
const ANSWERS: Partial<Record<AppearanceKey, Act>> = { weapon: "strikes", shoes: "tap", legs: "tap", frame: "stretch", voice: "wave", aura: "kindle", outfit: "admire", lower: "admire", back: "admire", shoulders: "admire", waist: "admire", arms: "admire" };
/** How far the camera goes back for movements that need room. */
const ROOM: Partial<Record<Move, number>> = { stretch: 0.8, victory: 0.8, strike: 0.9, second: 0.9, third: 0.9, special: 0.84, tuck: 0.84, drop: 0.84, cast: 0.94, twirl: 0.92 };

export class MirrorLife {
  private app: Application;
  private host: HTMLElement;
  private ears: Ears;
  private observer: ResizeObserver;
  private clock = 0;
  private closed = false;
  private zoom: number;
  private actor: Actor;
  private look: PersonLook;
  private worn: string;
  private wanted: { look: PersonLook; cause: Cause } | null = null;
  private dressing = false;
  /** Drawings that are still needed, by what is on them. Whoever changes their shoes keeps the rest. */
  private drawings: Drawings;
  private places: ReturnType<typeof placesOf>;
  private sent = new WeakSet<Texture>();
  private library: Library;
  // From the back to the front
  private ground = new Container();
  private seal = new Container();
  private marks = new Graphics();
  private rings = new Graphics();
  private figure = new Container();
  private under = new Container();
  private stand = new Container();
  private over = new Container();
  /** Smoke and light. They belong to the large mirror alone. */
  private fore = new Container();
  private aft = new Container();
  private air = new Graphics();
  private auras: { id: AuraId; aura: Aura; want: number }[] = [];
  private blaze = STEADY;
  /** An aura that is only shown for a moment, by whoever has none. */
  private lent = 0;
  private playing: { sprite: Sprite; key: Key; age: number }[] = [];
  private waiting: { at: number; done: () => void }[] = [];
  /** Counts what is done. Whoever began something before the last one stops. */
  private turn = 0;
  private busyUntil = 0;
  private asked = false;
  private blows = 0;
  private last: Act | null = null;
  private element: Element;
  private face: 1 | -1 = 1;
  private facing = 1;
  private close = false;
  private nearness: number;
  private lens = 1;
  private gazes: { to: number; until: number } = { to: 0, until: 0 };
  private gaze = 0;
  private flight: { began: number; time: number } | null = null;
  private pulse = 0;
  private motes = Array.from({ length: 9 }, (_, i) => ({ x: random(-250, 250), phase: i / 9, size: random(3, 6), pace: random(5, 9) }));
  /** Small mirrors in which the same ninja stands with other auras. */
  private windows = new Map<string, { canvas: HTMLCanvasElement; aura: Aura | null; last: number; wide: number; tall: number }>();
  private nextWindow = 0;
  private measured = -9;

  /** Gives null when there are no graphics to draw with. The still picture of the page stays then. */
  static async open(host: HTMLElement, look: PersonLook, element: Element, close: boolean, ears: Ears): Promise<MirrorLife | null> {
    if (!isWebGLSupported()) return null;
    const w = host.clientWidth || 320, h = host.clientHeight || 360, resolution = Math.max(1, Math.min(devicePixelRatio || 1, 2, Math.sqrt(2.6e6 / (w * h))));
    // Sharp from head to foot, and nearly so up close, where three times as many dots would be needed
    const zoom = clamp(placesOf(host).near.size * resolution * 0.9, 0.7, 1.9), drawings: Drawings = new Map();
    const [app, actor] = await Promise.all([openSurface(w, h, resolution), figureOf(look, zoom, drawings)]);
    if (ears.gone()) { actor.destroy(); closeSurface(app); return null; }
    return new MirrorLife(app, host, ears, actor, look, element, close, zoom, drawings);
  }
  private constructor(app: Application, host: HTMLElement, ears: Ears, actor: Actor, look: PersonLook, element: Element, close: boolean, zoom: number, drawings: Drawings) {
    this.places = placesOf(host); this.app = app; this.host = host; this.ears = ears; this.actor = actor; this.look = look; this.worn = keyOf(look); this.element = element; this.close = close; this.nearness = close ? 1 : 0; this.zoom = zoom; this.drawings = drawings;
    app.canvas.setAttribute("aria-hidden", "true");
    whenLost(app, () => ears.again());
    host.append(app.canvas);
    const { size } = this.places.far;
    this.library = new Library(clamp(size * 3 * app.renderer.resolution, 0.6, 2), ["none/dust", `${this.tone}/rise`, `${this.tone}/burst`], (t) => app.renderer.texture.initSource(t.source));
    void this.library.fill(() => new Promise((done) => setTimeout(done, 40)));
    this.build();
    this.figure.addChild(this.under, this.stand, this.over);
    app.stage.addChild(this.ground, this.aft, this.figure, this.fore, this.air);
    this.enter(actor); this.shine(look.aura);
    this.layout(1);
    this.observer = new ResizeObserver(() => this.layout(1));
    this.observer.observe(host);
    app.ticker.maxFPS = 60; app.ticker.add((t) => this.frame(Math.min(t.deltaMS, 50) / 1000));
    ears.ready();
    void this.live();
  }
  private get tone(): Element | "none" { return this.look.aura !== "none" ? TONE_OF[this.look.aura] : this.element; }

  // ───────────── Dressing ─────────────

  /** Puts something else on. Whoever is quicker than the drawing only gets to see the last one. */
  dress(look: PersonLook, cause: Cause): void { this.wanted = { look, cause }; if (!this.dressing) void this.change(); }
  private async change(): Promise<void> {
    this.dressing = true;
    while (this.wanted && !this.closed) {
      const { look, cause } = this.wanted, was = this.look; this.wanted = null;
      try {
        const next = keyOf(look) === this.worn ? null : await figureOf(look, this.zoom, this.drawings, () => new Promise(requestAnimationFrame));
        // One or two parts for each picture, or a whole new outfit would hold up everything for a moment
        if (next) { const fresh = [...this.drawings.values()].filter((t) => !this.sent.has(t)); for (const [i, t] of fresh.entries()) { if (this.closed) break; this.app.renderer.texture.initSource(t.source); this.sent.add(t); if (i % 2) await new Promise(requestAnimationFrame); } }
        if (this.closed) { next?.destroy(); return; }
        this.look = look; this.worn = keyOf(look);
        if (look.aura !== was.aura) this.shine(look.aura);
        if (next) this.swap(next, was.tool !== look.tool);
        this.answer(cause);
      } catch (error) { report("The mirror could not show a new look", error); }
    }
    this.dressing = false;
  }
  /** The new figure goes on in the middle of whatever the old one did. */
  private swap(next: Actor, armed: boolean): void {
    const old = this.actor, { playing, time, clip } = old.animator;
    if (!armed && next.animator.has(playing)) next.animator.seek(playing, clip.loop ? time % clip.length : time);
    this.enter(next); next.root.position.copyFrom(old.root.position); next.root.rotation = old.root.rotation;
    // Cloth comes to rest before anybody sees it
    for (let i = 0; i < 10; i++) next.update(1 / 30, -110);
    old.animator.letGo(); old.destroy();
  }
  private enter(actor: Actor): void {
    this.actor = actor; this.stand.addChild(actor.root); actor.animator.rest("stand", 0);
    actor.animator.onMark = (mark) => this.heard(mark);
    const { look, drawings, zoom } = this, used = new Set<Texture>(), bare = { ...look, aura: "none" as const };
    void actor.loadFaces(() => new Promise((done) => setTimeout(done, 24)), async (mood) => { const face = await drawn(drawings, drawFace({ ...bare, mood }), "head", zoom); used.add(face); return face; }).then(() => {
      // What nobody wears any more is forgotten, but not while the next thing is being drawn
      if (this.closed || this.actor !== actor || this.dressing) return;
      for (const print of Object.values(partsOf(bare))) { const t = print && drawings.get(print); if (t) used.add(t); }
      for (const [key, t] of drawings) if (!used.has(t)) { drawings.delete(key); t.destroy(true); }
    });
  }
  private shine(id: AuraId | "none"): void {
    for (const a of this.auras) a.want = 0;
    this.lent = 0;
    if (id === "none") return;
    const known = this.auras.find((a) => a.id === id); if (known) { known.want = 1; return; }
    const aura = new Aura(id); aura.pace = 1 / 30; aura.addTo(this.under, this.over); this.auras.push({ id, aura, want: 1 });
    void this.library.hurry([`${TONE_OF[id]}/rise`, `${TONE_OF[id]}/burst`]);
  }
  /** What they think of it. */
  private answer(cause: Cause): void {
    if (cause === null) return;
    this.pulse = 1;
    if (cause === "all") { this.puff(); this.facing = -this.face; return void this.perform(["twirl", "victory", "wave", "strikes"][Math.floor(Math.random() * 4)] as Act); }
    if (cause === "path") return void this.perform("strikes");
    if (cause === "aura" && this.look.aura === "none") return void this.perform("nod");
    void this.perform(this.close ? "nod" : ANSWERS[cause] ?? "nod");
  }
  /** The element that somebody begins with, shown even by whoever wears no aura. */
  learn(element: Element): void {
    if (element === this.element) return;
    this.element = element; this.pulse = 1;
    void this.library.hurry([`${element}/rise`, `${element}/burst`]);
    if (this.look.aura === "none") { this.shine(AURA_OF[element]); this.lent = this.clock + 3.4; }
    void this.perform("kindle");
  }

  // ───────────── What the player does ─────────────

  near(on: boolean): void { this.close = on; }
  turnTo(face: 1 | -1): void { if (this.face === face) return; this.face = face; this.pulse = Math.max(this.pulse, 0.5); }
  get turned(): boolean { return this.face < 0; }
  /** Looks at a point of the page for as long as something goes on there. */
  watch(x: number, y: number): void {
    const box = this.app.canvas.getBoundingClientRect(), head = this.headAt(), dx = (x - box.left - head.x) * this.face, dy = y - box.top - head.y;
    this.gazes = { to: dx < 20 ? 0 : clamp((Math.atan2(dy, dx) * 180) / Math.PI, -40, 48) * 0.34, until: this.clock + 2.6 };
  }
  /** Shows a move. Each blow is followed by the next one that the weapon knows. */
  act(deed: Deed): void {
    this.asked = true; this.pulse = Math.max(this.pulse, 0.6);
    void this.perform(deed === "surprise" ? (this.close ? UP_CLOSE : PASTIMES.filter((a) => a !== "glance" && a !== this.last))[Math.floor(Math.random() * (this.close ? UP_CLOSE.length : PASTIMES.length - 2))]! : deed);
  }
  /** The canvases in which the same ninja shows other auras. An empty name is no aura. */
  show(windows: ReadonlyMap<string, HTMLCanvasElement>): void {
    for (const [id, w] of this.windows) if (windows.get(id) !== w.canvas) { w.aura?.destroy(); this.windows.delete(id); }
    for (const [id, canvas] of windows) if (!this.windows.has(id)) {
      const aura = id === "none" ? null : new Aura(id as AuraId);
      if (aura) { aura.power = STEADY; aura.addTo(this.under, this.over); aura.behind.renderable = aura.before.renderable = false; }
      this.windows.set(id, { canvas, aura, last: this.clock, wide: 0, tall: 0 });
    }
    this.measured = -9;
  }

  // ───────────── What happens, one thing after the other ─────────────

  /** Resolves after so many seconds of this stage. They only go by while somebody looks. */
  private wait(seconds: number): Promise<void> { return new Promise((done) => this.waiting.push({ at: this.clock + seconds, done })); }
  /** Something to do for as long as nobody asks for anything. */
  private async live(): Promise<void> {
    await this.wait(0.5); if (!this.closed) void this.perform(this.close ? "nod" : "wave");
    const todo: Act[] = [];
    while (!this.closed) {
      await this.wait(0.3);
      if (this.closed) return;
      if (this.clock < this.busyUntil || this.dressing || this.flight) continue;
      const list = this.close ? UP_CLOSE : this.windows.size ? AT_HOME : PASTIMES;
      if (!todo.length) todo.push(...[...list].sort(() => Math.random() - 0.5));
      const act = todo.pop()!; if (!list.includes(act) || act === this.last) continue;
      this.asked = false;
      // An aura has something to show as well
      if (this.look.aura === "none" && act === "kindle") continue;
      void this.perform(this.look.aura !== "none" && act === "leap" && Math.random() < 0.5 ? "kindle" : act);
    }
  }
  private async perform(act: Act | Deed): Promise<void> {
    const mine = ++this.turn, on = () => mine === this.turn && !this.closed, a = () => this.actor.animator;
    // Long enough for the whole of it. What follows decides how long they really rest
    this.busyUntil = Infinity; this.last = act as Act; this.blaze = STEADY;
    if (this.flight) this.land();
    /** Until the move is over, and slowly back to standing. */
    const end = async (fade = 0.45) => { await a().until(); if (on()) a().play("stand", { fade }); };
    /** In new clothes the same move goes on, so whoever waits has to wait again. */
    const until = async (mark: "release" | "impact" | number) => { const { playing } = a(); for (;;) { const now = this.actor; await now.animator.until(mark); if (!on() || this.actor === now || a().playing !== playing) return; } };
    if (act === "strikes" || act === "strike") {
      const all = (["strike", "second", "third"] as const).filter((m) => a().has(m)), once = act === "strike";
      for (const move of once ? [all[this.blows++ % all.length]!] : all.slice(0, 2)) { a().play(move, { fade: 0.14 }); await until(a().clip.length - 0.12); if (!on()) return; }
      await end();
    } else if (act === "cast") {
      a().play(Math.random() < 0.5 ? "cast" : "cast-heavy", { fade: 0.18 }); this.blaze = 1.3; await until("release"); if (!on()) return;
      this.blaze = FLARE; this.effect("burst", 215 * this.face, -300, 0.66); this.effect("rise", 205 * this.face, 4, 0.7); await end();
    } else if (act === "guard") {
      a().play("block", { fade: 0.16 }); await this.wait(1.1); if (!on()) return;
      a().play("brace", { fade: 0.05 }); this.pulse = 1; await until(0.3); if (!on()) return; a().play("block", { fade: 0.14 }); await this.wait(0.7); if (on()) a().play("stand", { fade: 0.4 });
    } else if (act === "hurt") { a().play("hit-heavy", { fade: 0.05 }); this.blaze = 0.3; await end(0.5); }
    else if (act === "victory") { a().play("victory", { fade: 0.16 }); this.blaze = 1.4; await this.wait(1.9); if (on()) a().play("stand", { fade: 0.5 }); }
    else if (act === "kindle") {
      // All chakra drawn in, and then let go at once
      a().play("charge", { fade: 0.24 }); this.blaze = 1.2; await this.wait(0.75); if (!on()) return;
      a().play("victory", { fade: 0.14 }); this.blaze = FLARE; this.effect("burst", 0, -290, 1.05); this.effect("rise", 0, 4, 1); this.pulse = 1; await this.wait(1.35); if (on()) a().play("stand", { fade: 0.5 });
    } else if (act === "leap") { a().play("special", { fade: 0.18 }); await end(); }
    else if (act === "backflip") {
      a().play("charge", { fade: 0.14 }); await this.wait(0.22); if (!on()) return;
      a().play("tuck", { fade: 0.08 }); this.flight = { began: this.clock, time: 0.74 }; this.effect("dust", 0, 6, 0.7); await this.wait(0.52); if (!on()) return;
      a().play("drop", { fade: 0.1 }); await this.wait(0.22); if (!on()) return;
      this.land(); a().play("touchdown", { fade: 0.05 }); this.effect("dust", 0, 8, 0.85); this.pulse = 1; await end(0.4);
    } else if (act !== "surprise") { a().play(act, { fade: 0.2 }); await end(0.35); }
    if (!on()) return;
    this.blaze = STEADY; this.busyUntil = this.clock + random(1.3, 3.2);
  }
  private land(): void { this.flight = null; this.actor.root.position.set(0, 0); this.actor.root.rotation = 0; this.actor.shadow.visible = true; }
  private heard(mark: string): void {
    const { playing } = this.actor.animator;
    if (mark === "land" && playing !== "touchdown") this.effect("dust", this.actor.animator.pose.x * this.face, 8, 0.72);
    if (mark === "step" && playing === "hop") this.effect("dust", 0, 8, 0.42);
    if (!this.asked) return;
    if (mark === "swing" || mark === "release" || mark === "land") this.ears.heard(mark, this.look);
  }

  // ───────────── Every frame ─────────────

  private frame(dt: number): void {
    this.clock += dt;
    for (const w of this.waiting.filter((w) => w.at <= this.clock)) { this.waiting.splice(this.waiting.indexOf(w), 1); w.done(); }
    if (this.closed) return;
    const { actor } = this, { pose, playing } = actor.animator, ease = (k: number) => 1 - Math.exp(-dt * k), breeze = -95 - 60 * wave(this.clock / 6.3);
    // Turning around, over the edge of a coin
    this.facing += clamp(this.face - this.facing, -dt * 8.5, dt * 8.5);
    const wide = Math.sin((this.facing * Math.PI) / 2); actor.root.scale.set(Math.abs(wide) < 0.06 ? 0.06 * this.face : wide, 1);
    if (this.flight) {
      const k = clamp((this.clock - this.flight.began) / this.flight.time, 0, 1), turn = -TAU * smooth(k) * this.face, up = 4 * k * (1 - k) * 210;
      // Around the middle of the body, and not around the feet
      actor.root.rotation = turn; actor.root.position.set(-Math.sin(turn) * 290, -up - 290 + Math.cos(turn) * 290); actor.shadow.visible = false;
    }
    const wander = this.clock < this.gazes.until ? this.gazes.to : 4 * wave(this.clock / 7.7) * (Math.abs(wave(this.clock / 11)) > 0.4 ? 1 : 0), looks = playing === "stand" || playing === "glance" ? wander : 0;
    this.gaze += (looks - this.gaze) * ease(7); actor.gaze(this.gaze);
    actor.update(dt, breeze);

    if (this.lent && this.clock > this.lent && this.look.aura === "none") this.shine("none");
    const lean = (-0.2 - 0.16 * wave(this.clock / 6.3)) * 1, up = Math.min(0, pose.y) + Math.min(0, actor.root.y + 290 - Math.cos(actor.root.rotation) * 290);
    for (const one of [...this.auras]) {
      const { aura } = one, want = one.want * this.blaze * (1 + 0.1 * wave(this.clock / 3.1));
      aura.power += (want - aura.power) * ease(want > aura.power ? 7 : one.want ? 3.4 : 6); aura.lean = lean; aura.update(dt);
      for (const g of [aura.behind, aura.before]) g.position.set(pose.x * this.face * 0.8, up * 0.55);
      if (!one.want && aura.power < 0.03) { aura.destroy(); this.auras.splice(this.auras.indexOf(one), 1); }
    }
    for (const e of [...this.playing]) {
      e.age += dt;
      const sheet = this.library.get(e.key), i = Math.floor(e.age * (sheet?.book.fps ?? 1));
      if (!sheet || i >= sheet.book.frames) { e.sprite.destroy(); this.playing.splice(this.playing.indexOf(e), 1); } else e.sprite.texture = sheet.frames[i]!;
    }
    this.pulse = Math.max(0, this.pulse - dt * 1.5); this.turnSeal(dt); this.drift();
    const room = this.close ? 1 : ROOM[playing] ?? 1; this.lens += (room - this.lens) * ease(room < this.lens ? 7 : 3);
    this.nearness += ((this.close ? 1 : 0) - this.nearness) * ease(8);
    this.reflect();
    this.layout();
  }
  /** Where the camera stands. `all` is for a mirror of another size. */
  private layout(all = 0): void {
    if (this.closed) return;
    // Asking the page for sizes makes it stop and measure, so that is only done when something changes
    if (all) { const w = this.host.clientWidth, h = this.host.clientHeight; if (!w || !h) return; this.app.renderer.resize(w, h); this.places = placesOf(this.host); }
    const { far, near } = this.places, k = this.nearness, size = Math.exp(lerp(Math.log(far.size * this.lens), Math.log(near.size), k));
    const x = lerp(far.x, near.x, k), y = lerp(far.y, near.y - near.head * size, k);
    for (const c of [this.ground, this.aft, this.figure, this.fore, this.air]) { c.scale.set(size); c.position.set(x, y); }
  }
  private headAt() { const { x, y, scale } = this.figure; return { x, y: y - 500 * scale.y }; }
  /** One of the small mirrors after the other. They are drawn where the large one will be a moment later, and copied from there. */
  private reflect(): void {
    const all = [...this.windows.values()]; if (!all.length) return;
    const one = all[this.nextWindow++ % all.length]!, { canvas } = one, { renderer, stage } = this.app, dots = Math.min(2, devicePixelRatio || 1);
    if (this.clock > this.measured + 1) { this.measured = this.clock; for (const o of all) { o.wide = Math.round(o.canvas.clientWidth * dots); o.tall = Math.round(o.canvas.clientHeight * dots); } }
    const { wide: w, tall: h } = one; if (!w || !h) return;
    const r = renderer.resolution, size = Math.min(h / 800, w / 520) / r, hidden = [this.ground, this.aft, this.fore, this.air, ...this.auras.flatMap(({ aura }) => [aura.behind, aura.before])], shown = one.aura ? [one.aura.behind, one.aura.before] : [];
    if (one.aura) { one.aura.update(Math.min(0.2, this.clock - one.last)); one.last = this.clock; }
    for (const c of hidden) c.renderable = false; for (const c of shown) c.renderable = true;
    this.figure.scale.set(size); this.figure.position.set((w / r) * 0.5, (h / r) * 0.93);
    renderer.render(stage);
    if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; }
    const pen = canvas.getContext("2d")!; pen.clearRect(0, 0, w, h); pen.drawImage(this.app.canvas, 0, 0, w, h, 0, 0, w, h);
    for (const c of hidden) c.renderable = true; for (const c of shown) c.renderable = false;
    canvas.dataset.live = "";
  }

  // ───────────── The stand, the seal, and what is in the air ─────────────

  private build(): void {
    const g = new Graphics(), rx = 272, ry = 57, deep = 42;
    g.ellipse(0, deep + 22, rx * 1.1, ry * 1.06).fill({ color: 0x2b1628, alpha: 0.34 });
    const side = (from: number, to: number, r: number, color: number) => { g.moveTo(-r, from).lineTo(-r, to).ellipse(0, to, r, (ry * r) / rx).fill(color).rect(-r, from, r * 2, to - from).fill(color); };
    // A drum of dark wood with a rope of brass around it, and a floor of pale boards
    side(8, deep + 10, rx + 5, INK); side(8, deep + 4, rx, 0x6a3a22); side(8, deep * 0.52, rx, 0x8f5730);
    for (let i = 0; i < 13; i++) { const a = Math.PI * ((i + 0.5) / 13), x = Math.cos(a) * rx * 0.985, y = Math.sin(a) * ry + deep * 0.64; g.ellipse(x, y, 7 * Math.max(0.35, Math.sin(a)), 7).fill(0xe8b04a).stroke({ color: INK, width: 2.5 }); }
    g.ellipse(0, 8, rx + 5, ry + 4).fill(INK).ellipse(0, 7, rx, ry).fill(0xb87a45).ellipse(0, 4, rx * 0.965, ry * 0.95).fill(0xeecb95);
    for (const k of [-0.72, -0.42, -0.14, 0.14, 0.42, 0.72]) { const half = Math.sqrt(1 - k * k) * rx * 0.95; g.moveTo(-half, 4 + k * ry).lineTo(half, 4 + k * ry).stroke({ color: 0xc99a63, width: 2.4 }); }
    // Behind them hangs a pale disc, so that they stand out from any place
    const disc = new Graphics().circle(0, -318, 318).fill({ color: 0xfff1d0, alpha: 0.16 }).circle(0, -318, 272).fill({ color: 0xfff1d0, alpha: 0.14 }).circle(0, -318, 318).stroke({ color: 0xfff1d0, width: 4, alpha: 0.5 });
    this.seal.position.set(0, 4); this.seal.scale.set(1, ry / rx); this.seal.addChild(this.marks);
    this.ground.addChild(disc, this.rings, g, this.seal);
    this.paintSeal();
  }
  private painted = "";
  /** The signs on the floor, in the colour of whoever stands on them. */
  private paintSeal(): void {
    const { deep, base } = TONES[this.tone], g = this.marks; this.painted = this.tone; g.clear();
    g.circle(0, 0, 236).stroke({ color: deep, width: 8 }).circle(0, 0, 198).stroke({ color: deep, width: 4 });
    for (let i = 0; i < 24; i++) { const a = (i / 24) * TAU, c = Math.cos(a), s = Math.sin(a), long = i % 3 ? 214 : 205; g.moveTo(c * long, s * long).lineTo(c * 228, s * 228).stroke({ color: deep, width: i % 3 ? 5 : 10 }); }
    for (let i = 0; i < 6; i++) { const a = ((i + 0.5) / 6) * TAU, at = (r: number, d: number) => [Math.cos(a + d) * r, Math.sin(a + d) * r] as const; g.poly([...at(190, 0), ...at(150, 0.16), ...at(108, 0), ...at(150, -0.16)]).fill(base).stroke({ color: deep, width: 5 }); }
  }
  private turnSeal(dt: number): void {
    if (this.painted !== this.tone) this.paintSeal();
    this.marks.rotation += dt * (0.16 + 1.8 * this.pulse); this.marks.alpha = 0.55 + 0.45 * this.pulse;
    // A ring of light runs over the disc when something changes
    const { light, base } = TONES[this.tone], g = this.rings, k = 1 - this.pulse; g.clear();
    for (let i = 0; i < 36; i++) { const a = (i / 36) * TAU - this.clock * 0.07, c = Math.cos(a), s = Math.sin(a), near = i % 3 ? 300 : 290; g.moveTo(c * near, s * near - 318).lineTo(c * 312, s * 312 - 318).stroke({ color: light, width: i % 3 ? 3 : 6, alpha: 0.14 + 0.7 * this.pulse }); }
    if (this.pulse > 0) for (const [late, color] of [[0, light], [0.16, base]] as const) { const q = clamp((k - late) / (1 - late), 0, 1); if (q > 0 && q < 1) g.circle(0, -318, 120 + 260 * (1 - (1 - q) ** 2)).stroke({ color, width: 16 * (1 - q) + 1, alpha: 0.75 * (1 - q) }); }
  }
  /** Sparks of chakra that rise around the stand, a few at a time. */
  private drift(): void {
    const g = this.air, { light, core } = TONES[this.tone]; g.clear();
    this.motes.forEach((m, i) => {
      const k = (this.clock / m.pace + m.phase) % 1, r = m.size * Math.sin(Math.PI * k), x = m.x + 26 * wave(k * 1.3 + m.phase), y = 20 - k * 640;
      g.poly([x, y - r * 1.5, x + r, y, x, y + r * 1.5, x - r, y]).fill({ color: i % 3 ? light : core, alpha: 0.85 });
    });
  }
  private effect(kind: "dust" | "burst" | "rise", x: number, y: number, size: number): void {
    const key: Key = kind === "dust" ? "none/dust" : `${this.tone}/${kind}`, sheet = this.library.get(key); if (!sheet) return;
    const sprite = new Sprite(sheet.frames[0]!), [left, top, w, h] = sheet.book.box;
    // Effects are drawn for a field where somebody is 240 tall
    sprite.anchor.set(-left / w, -top / h); sprite.position.set(x, y); sprite.scale.set((size * 2.2) / sheet.density); (kind === "dust" ? this.fore : this.aft).addChild(sprite);
    this.playing.push({ sprite, key, age: 0 });
  }
  /** Smoke, and behind it somebody has changed all their clothes. */
  private puff(): void { this.effect("dust", -30, 10, 1.15); this.effect("dust", 30, -160, 1.15); this.effect("dust", -10, -330, 1.05); }

  destroy(): void {
    if (this.closed) return;
    this.closed = true; this.turn++;
    this.observer.disconnect(); this.library.destroy();
    for (const w of this.windows.values()) { w.aura?.destroy(); delete w.canvas.dataset.live; }
    for (const { aura } of this.auras) aura.destroy();
    this.actor.animator.letGo(); this.actor.destroy();
    for (const w of this.waiting.splice(0)) w.done();
    for (const t of this.drawings.values()) t.destroy(true);
    this.drawings.clear(); this.windows.clear();
    closeSurface(this.app);
  }
}

/** Where the feet stand when all of the body is seen, and where the head is when only that is. The page keeps the space below free, and what lies on the right is behind the panel. */
function placesOf(host: HTMLElement) {
  const style = getComputedStyle(host), free = Number.parseFloat(style.paddingBottom) || 0, w = (host.clientWidth || 320) - (Number.parseFloat(style.paddingRight) || 0), h = host.clientHeight || 360;
  return { far: { x: w * 0.5, y: h - free, size: Math.min((h - free - 6) / 705, w / 560) }, near: { x: w * 0.47, y: h * 0.47, head: -505, size: Math.min((h * 0.84) / 300, w / 330) } };
}
const keyOf = (look: PersonLook) => JSON.stringify({ ...look, aura: "none" });
const partsOf = (look: PersonLook) => drawParts({ ...look, aura: "none" });
/** What has been drawn so far, by what is on it. */
type Drawings = Map<string, Texture>;
/** A drawing as dots. The same one is never made twice. */
async function drawn(drawings: Drawings, art: string, view: keyof typeof VIEW, zoom: number): Promise<Texture> {
  const known = drawings.get(art); if (known) return known;
  const texture = await raster(art, VIEW[view], zoom), twin = drawings.get(art); if (twin) { texture.destroy(true); return twin; }
  drawings.set(art, texture); return texture;
}
/** With a `pause` only one part is drawn in each frame, so that whoever moves goes on moving. */
async function figureOf(look: PersonLook, zoom: number, drawings: Drawings, pause?: () => Promise<unknown>): Promise<Actor> {
  const art = partsOf(look);
  if (pause) for (const k of PARTS) if (art[k] && !drawings.has(art[k])) { await pause(); await drawn(drawings, art[k], k, zoom); }
  const prints = Object.fromEntries(await Promise.all(PARTS.map(async (k) => [k, art[k] ? await drawn(drawings, art[k], k, zoom) : null] as const))) as Prints;
  return createActor({ ...look, aura: "none" }, 1, zoom, mirrorMoves(look.tool), prints);
}
