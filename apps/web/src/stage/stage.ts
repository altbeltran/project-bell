// Lets PixiJS run under a content security policy that forbids generated code
import "pixi.js/unsafe-eval";
import { AccessibilitySystem, Application, Container, Graphics, Matrix, Rectangle, RenderTexture, Sprite, Text, Texture } from "pixi.js";
import { RESONANCES, STATUS_NAMES } from "@bell/content";
import { RULES, actionOf, setupOf } from "@bell/engine";
import type { ActionDef, BattleEvent, BattleSetup, Element, FighterState } from "@bell/engine";
import { sound } from "../audio/sound.ts";
import type { Edge, Extra, SoundName } from "../audio/sounds.ts";
import type { CryId } from "../audio/voice.ts";
import { throatOf } from "../art/cast.ts";
import type { Body } from "../art/cast.ts";
import { castsFromAfar } from "../art/person.ts";
import type { Play } from "../motion/animator.ts";
import { clamp, lerp } from "../motion/bend.ts";
import type { ClipName, Move } from "../motion/clips.ts";
import type { Mark } from "../motion/pose.ts";
import { keyOf } from "../fx/books.ts";
import type { Tone } from "../fx/books.ts";
import { COLOR, DEBRIS, INK, SHAPES, focus, rush, ward } from "./effects.ts";
import type { Paint, Shape, Spot } from "./effects.ts";
import { createFigure, createPortrait } from "./figures.ts";
import type { Figure } from "./figures.ts";
import { depth, formation, sizeOf } from "./formation.ts";
import { Letters } from "./letters.ts";
import { Library } from "./library.ts";
import { COMMON, COUNTER, lookOf, rally, sheetsFor, sheetsOf, toneOf } from "./looks.ts";
import type { At, Cue } from "./looks.ts";
import { GREAT, REPLIES, evades, stanceOf, wayOf } from "./moves.ts";
import { closeSurface, openSurface, textureOf } from "./surface.ts";

// The panels around the scene already carry its information for assistive technology. PixiJS would add
// an unexplained hidden button of its own, so its accessibility part is never registered
Object.assign(AccessibilitySystem.extension, { type: [] });

export interface Cast {
  id: string;
  look: Body;
  /** The side of the picture: 0 is the left, where whoever is looking always stands, with everybody on their team. */
  side: 0 | 1;
  row?: "front" | "back" | undefined;
  /** The fighter of whoever is looking. */
  mine: boolean;
  elements: readonly Element[];
}

interface Actor extends Cast {
  figure: Figure;
  /** A shouting face, for the player and for bosses. */
  portrait: Texture | null;
  home: { x: number; y: number; scale: number };
  /** Rings, shields and target marks. Drawn over the figure and not flipped. */
  marks: Graphics;
  ring: Element | null;
  shield: number;
  bracing: boolean;
  /** Off balance, after their stance has been broken. */
  reeling: boolean;
  /** Words floating over this fighter right now. */
  labels: Set<{ start: number; size: number }>;
  charging: boolean;
  down: boolean;
  /** Where the feet go while they are off the ground. It follows the movement and not the clock, so that nobody slides. */
  path: { clip: Move; leap: number; land: number; from: readonly [x: number, y: number]; to: readonly [x: number, y: number] } | null;
  /** On the way back to their own place. */
  returning: Promise<void> | null;
  /** Where the feet were a moment ago, for the wind in hair and cloth. */
  was: number;
  /** Seconds that this figure still has to catch up with, see `move`. */
  owed: number;
}

const ease = {
  out: (t: number) => 1 - (1 - t) ** 3,
  in: (t: number) => t ** 3,
  inOut: (t: number) => (t < 0.5 ? 4 * t ** 3 : 1 - (-2 * t + 2) ** 3 / 2),
};

interface Tween { elapsed: number; length: number; step: (t: number) => void; done: () => void }
interface Spark { sprite: Sprite; vx: number; vy: number; gravity: number; life: number; age: number; size: number; spin: number }

/** What floats through the air of a place. */
export type Air = "embers" | "fireflies" | "dust" | "spray" | "sparks" | "gusts" | "clear";
/** How long to wait between two of them, in ms. */
const OFTEN: Record<Exclude<Air, "clear">, number> = { embers: 150, fireflies: 320, dust: 320, spray: 110, sparks: 260, gusts: 210 };
/** Where a fighter stands: the feet, the top of the head, and how wide a sign under the feet may be. */
export interface Place { x: number; y: number; top: number; room: number }

/** How long an effect is drawn that is stretched from one fighter to the other. */
const LONG = 400;
/** The colour of words that say what a fighter suffers or gains. */
const CRY = 0xff3a22;

/** The sign of Water. A drop would look like a flame. */
const waves = () => { const g = new Graphics(); for (const y of [6, 18]) g.moveTo(2, y).quadraticCurveTo(9, y - 9, 16, y).quadraticCurveTo(23, y + 9, 30, y); return g.stroke({ width: 5, color: 0xffffff, cap: "round" }); };

/** What a fighter strikes with, for the ear. */
const edgeOf = (look: Body): Edge => "creature" in look ? (look.creature === "hound" ? "claw" : look.creature === "moth" ? "paper" : "blunt")
  : castsFromAfar(look.person) ? "paper" : ["warden", "hammer", "staff", "cane", "none"].includes(look.person.tool) ? "blunt" : "blade";

/** Bright in the middle and gone at the edge. */
function softLight(): Texture {
  const canvas = document.createElement("canvas"), pen = canvas.getContext("2d")!, fade = pen.createRadialGradient(64, 64, 0, 64, 64, 64);
  canvas.width = canvas.height = 128;
  for (const [at, a] of [[0, 0.5], [0.4, 0.3], [0.75, 0.12], [1, 0]] as const) fade.addColorStop(at, `rgb(255 255 255 / ${a})`);
  pen.fillStyle = fade; pen.fillRect(0, 0, 128, 128);
  return textureOf(canvas);
}

/** Draws the fight. It is told what happened and never decides anything. */
export class Stage {
  private readonly app: Application;
  private readonly host: HTMLElement;
  private readonly world = new Container();
  private readonly people = new Container();
  private readonly effects = new Container();
  /** Names and numbers. No effect may cover them. */
  private readonly words = new Container();
  /** What takes the whole picture for a moment: a face, a name, the night of a great jutsu. */
  private readonly over = new Container();
  private readonly shade = new Graphics();
  private readonly observer: ResizeObserver;
  private readonly shapes: Record<Shape, Texture>;
  /** The size of the stage. Asking the page for it in every frame would make the browser lay out the whole page again. */
  private wide = 0;
  private high = 0;
  /** How much of the top is covered on each side, and when the marks were last drawn. */
  private lid: [number, number] | null = null;
  private marked = 0;
  private frames = 0;
  /** How many events are being shown right now. The entrance counts as one. */
  private playing = 0;
  private readonly letters: Letters;
  /** The drawn frames of all effects that this fight can need. */
  private readonly books: Library;
  /** A soft round light, for flashes. */
  private readonly light = softLight();
  /** A picture of each fighter in the middle of a leap, for the afterimages. */
  private readonly traces = new Map<string, RenderTexture>();
  /** The painted layers of the place: behind the ground, the ground, and in front of the fighters. */
  private readonly far: HTMLElement | null;
  private readonly ground: HTMLElement | null;
  /** The glow of the fires, which lies on the ground and shakes with it. */
  private readonly fire: HTMLElement | null;
  private readonly front: HTMLElement | null;
  /** Where the camera leans, from −1 (left) to 1 (right), and where it wants to be for how long. */
  private lean = 0;
  private wish = { to: 0, until: 0 };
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
  /** The action being played and whose it is, so that the blow that follows can look like it. */
  private act: { def: ActionDef; by: Actor } | null = null;
  private gone = false;
  /** Whether teams stand here, and not one against a few. */
  private readonly crowded: boolean;
  private edge: Edge = "blade";
  speed = 1;
  air: Air = "clear";
  /** The light of the place, as a tint for everybody who stands in it. */
  private glow = 0xffffff;
  /** Follows the system setting. Removes shaking and flashes and keeps movement short. */
  calm = matchMedia("(prefers-reduced-motion: reduce)").matches;
  onPick: (id: string) => void = () => {};
  /** Called with everyone's place, whenever it has changed. */
  onLayout: (places: Record<string, Place>) => void = () => {};
  /** How far down the panels reach, on either side. Words stay below them. */
  covered: () => [number, number] = () => [0, 0];
  /** Called when the field disappears behind a great jutsu, and when it comes back. */
  onNight: (dark: boolean) => void = () => {};

  static async create(host: HTMLElement, cast: readonly Cast[], setup: BattleSetup): Promise<Stage> {
    const app = new Application(), resolution = Math.min(devicePixelRatio || 1, 2), most = Math.max(...([0, 1] as const).map((s) => cast.filter((c) => c.side === s).length)), size = Stage.sizeIn(host.clientWidth || 800, host.clientHeight || 450) * (cast.filter((c) => c.side === 0).length > 1 ? sizeOf(most) : 1);
    const [figures, portraits] = await Promise.all([
      Promise.all(cast.map((c) => createFigure(c.look, resolution * Math.max(0.8 * Math.min(1, size * 2), size * 1.2)))),
      Promise.all(cast.map((c) => (c.mine || setupOf(setup, c.id).boss ? createPortrait(c.look, Math.min(420, (host.clientHeight || 450) * 0.76) * resolution) : null))),
      openSurface(app, host.clientWidth || 300, host.clientHeight || 300, resolution),
      document.fonts.load("400 32px 'Potta One'"),
    ]);
    return new Stage(app, host, cast, figures, portraits, setup);
  }

  private constructor(app: Application, host: HTMLElement, cast: readonly Cast[], figures: readonly Figure[], portraits: readonly (Texture | null)[], setup: BattleSetup) {
    this.app = app;
    this.host = host;
    this.setup = setup;
    this.crowded = cast.filter((c) => c.side === 0).length > 1;
    app.canvas.setAttribute("aria-hidden", "true");
    host.appendChild(app.canvas);
    [this.far, this.ground, this.fire, this.front] = ["far", "ground", "fire", "front"].map((layer) => host.parentElement?.querySelector<HTMLElement>(`.scene.${layer}`) ?? null) as [HTMLElement | null, HTMLElement | null, HTMLElement | null, HTMLElement | null];
    this.shapes = Object.fromEntries(Object.entries(SHAPES).map(([k, draw]) => [k, app.renderer.generateTexture({ target: draw(new Graphics()), resolution: 2 })])) as Record<Shape, Texture>;
    this.shade.alpha = 0;
    this.world.addChild(this.shade, this.people, this.effects, this.words, this.over);
    app.stage.addChild(this.world);
    this.actors = cast.map((c, i) => {
      const figure = figures[i]!, marks = new Graphics();
      this.people.addChild(figure.root);
      this.effects.addChild(marks);
      if (c.side === 1) {
        figure.root.eventMode = "static";
        figure.root.cursor = "pointer";
        figure.root.hitArea = new Rectangle(-figure.height * 0.4, -figure.height * 1.05, figure.height * 0.8, figure.height * 1.1);
        figure.root.on("pointertap", () => this.onPick(c.id));
      }
      return { ...c, figure, portrait: portraits[i]!, marks, home: { x: 0, y: 0, scale: 1 }, ring: null, shield: 0, bracing: false, reeling: false, labels: new Set(), charging: false, down: false, path: null, returning: null, was: 0, owed: 0 };
    });
    this.people.sortableChildren = true;
    this.letters = new Letters(this.actors.flatMap((a) => setupOf(setup, a.id).actions.filter((d) => this.grand(a, d)).map((d) => d.name)));
    app.ticker.add((t) => this.frame(Math.min(t.deltaMS, 50)));
    this.observer = new ResizeObserver(() => this.layout());
    this.observer.observe(host);
    this.layout();
    // As sharp as the figures, up to a point: a sheet that is twice as sharp takes four times the memory, and phones have little
    const wanted = this.actors.flatMap((a) => setupOf(setup, a.id).actions.map((def, i) => ({ def, i }))).sort((p, q) => p.i - q.i);
    this.books = new Library(Math.min(this.high < 561 ? 0.75 : 1, Math.max(...this.actors.map((a) => a.home.scale)) * app.renderer.resolution), [...COMMON, ...wanted.flatMap(({ def }) => sheetsOf(def)), ...sheetsFor(COUNTER, "none"), ...this.actors.flatMap((a) => { const tone = a.elements[0] ?? "none"; return setupOf(setup, a.id).rally ? sheetsFor(rally(tone), tone) : []; })], (t) => { app.renderer.texture.initSource(t.source); });
    void this.prepare();
  }

  /** Hands everything to the graphics chip that a blow will need. Each new picture makes it wait, and nobody notices that while the fight opens. */
  private async prepare() {
    const send = (t: Texture) => { this.app.renderer.texture.initSource(t.source); };
    for (const t of [this.light, ...Object.values(this.shapes)]) send(t);
    // The rest once everybody has arrived, one at a time and never during a blow. What the first blow needs comes first
    await this.wait(200);
    const quiet = async () => { do await this.wait(70); while (this.playing && !this.gone); };
    void this.books.fill(quiet);
    sound.ready(this.actors.map((a) => throatOf(a.look)), [...new Set(this.actors.flatMap((a) => setupOf(this.setup, a.id).actions.flatMap((d) => d.element ?? [])))]);
    for (const t of this.letters.textures) { await quiet(); if (this.gone) return; send(t); }
    for (const a of this.actors) { await a.figure.finish(quiet); if (this.gone) return; }
    // Afterimages and close-ups, which calm fights do without
    if (this.calm) return;
    for (const a of this.actors) for (const t of [this.traceOf(a), a.portrait]) {
      await quiet();
      if (this.gone) return;
      if (t) send(t);
    }
  }

  destroy() {
    this.gone = true;
    this.observer.disconnect();
    // Whoever waits for a movement or a while goes on, and finds the stage closed
    for (const a of this.actors) { a.path = null; a.figure.animator.letGo(); }
    for (const t of this.tweens) t.done();
    this.tweens = [];
    for (const a of this.actors) a.figure.destroy();
    closeSurface(this.app, { texture: true });
    this.letters.destroy();
    this.books.destroy();
    for (const t of [this.light, ...this.traces.values(), ...Object.values(this.shapes), ...this.actors.flatMap((a) => (a.portrait ? [a.portrait] : []))]) if (!t.destroyed) t.destroy(true);
  }

  // ───────────── Scene ─────────────

  /** The fighters run onto the field. A boss is announced first. */
  async enter() {
    this.playing++;
    try { await this.arrive(); } finally { this.playing--; }
  }

  private async arrive() {
    const boss = this.actors.find((a) => setupOf(this.setup, a.id).boss), others = this.actors.filter((a) => a !== boss), ms = 620;
    // As far as somebody runs or flies in that time. What stands on a post hops onto the field
    const runs = (a: Actor) => a.figure.animator.move("run").speed !== undefined;
    const start = (a: Actor) => a.home.x - (a.side === 0 ? 1 : -1) * a.figure.unit * a.home.scale * (runs(a) ? (a.figure.animator.move("run").speed! * ms) / 1000 : 420);
    for (const a of this.actors) { a.figure.root.alpha = 0; if (a !== boss) a.was = a.figure.root.x = start(a); }
    const banner = boss && this.banner(setupOf(this.setup, boss.id).name, 60);
    const arrival = boss && ({ tone: boss.elements[0] ?? "none", cues: [{ book: "rise", at: "me.feet", size: 1.2, layer: "back" }, { book: "burst", at: "me", size: 1.2, layer: "back" }, { book: "cracks", at: "me.feet", layer: "ground" }] satisfies Cue[] } as const);
    if (arrival) void this.books.hurry(arrival.cues.map((c) => keyOf(c.book, arrival.tone)));
    if (boss) { this.aside(true); sound.play("boss"); void this.tween(500, (k) => { this.shade.alpha = 0.7 * k; }); }
    for (const a of others) if (runs(a)) a.figure.animator.play("run", { fade: 0 }); else this.leapTo(a, "dash", a.home.x, a.home.y);
    await this.tween(ms, (k) => { for (const a of others) { a.figure.root.alpha = Math.min(1, k * 2.4); if (runs(a)) a.figure.root.x = lerp(start(a), a.home.x, k); } });
    if (this.gone) return;
    for (const a of others) { a.figure.root.position.set(a.home.x, a.home.y); a.figure.animator.play("idle", { fade: 0.16 }); }
    if (boss && arrival) {
      const root = boss.figure.root, tall = boss.figure.height * boss.home.scale;
      await this.wait(420);
      if (this.gone) return;
      sound.play("strike", boss.elements[0] ?? "ember", true);
      this.cry(boss, "roar", { delay: 0.1 });
      this.shake(16);
      this.show(arrival.cues, boss, boss, arrival.tone);
      for (let i = 0; i < 40; i++) this.spark(boss.home.x + (Math.random() - 0.5) * tall, boss.home.y, i % 3 ? 0xff7a2d : 0xffd27a, { vx: (Math.random() - 0.5) * 90, vy: -120 - Math.random() * 260, gravity: -30, life: 1 + Math.random(), size: 0.25 + Math.random() * 0.4 });
      await this.tween(700, (k) => { root.alpha = Math.min(1, k * 2); root.y = boss.home.y + tall * 0.35 * (1 - ease.out(k)); });
      await this.wait(500);
      if (this.gone) return;
      this.aside(false);
      void this.tween(500, (k) => { this.shade.alpha = 0.7 * (1 - k); });
    }
    // The first of them says what they think of you
    const foe = others.find((a) => a.side === 1); if (foe && !boss) this.cry(foe, "person" in foe.look ? "scoff" : "gather", { gain: 0.8 });
    if (banner) void this.tween(320, (k) => { banner.alpha = 1 - k; }).then(() => banner.destroy({ children: true }));
  }

  /** Whether this jutsu begins with the face of whoever does it. */
  private grand(a: Actor, def: ActionDef): boolean { return def.target === "enemy" && (def.power >= GREAT || def.kind === "heavy") && a.portrait !== null; }

  private banner(text: string, size: number): Container {
    const w = this.wide, h = this.high, fit = Math.max(0.5, Math.min(1, w / 1000)), c = new Container();
    const t = new Text({ text, style: { fontFamily: "Potta One", fontSize: size * fit, fill: 0xffe9b0, letterSpacing: 1, stroke: { color: INK, width: 12, join: "round" } } });
    t.anchor.set(0.5);
    if (t.width > w * 0.9) t.scale.set((w * 0.9) / t.width);
    const half = Math.min(w * 0.48, t.width / 2 + 90 * fit), cut = new Graphics().poly([-half, 0, -half * 0.8, -t.height * 0.42, half, -t.height * 0.5, half * 0.86, t.height * 0.42]).fill({ color: 0xd8402a, alpha: 0.94 }).stroke({ width: 5, color: INK, join: "round" });
    cut.y = t.height * 0.04;
    c.addChild(cut, t);
    c.position.set(w / 2, h * 0.42);
    this.over.addChild(c);
    void this.tween(260, (k) => { c.alpha = k; cut.scale.x = ease.out(k); if (!this.calm) t.scale.x = t.scale.y * lerp(1.25, 1, ease.out(k)); });
    return c;
  }

  /** Brings lasting visuals in line with the true state, for example after reopening a fight. */
  sync(fighters: readonly FighterState[]) {
    this.lid = this.covered();
    for (const f of fighters) {
      const a = this.actors.find((x) => x.id === f.id);
      if (!a) continue;
      Object.assign(a, { ring: f.ring, shield: f.shield, bracing: f.statuses.some((s) => s.id === "guard" || s.id === "riposte"), charging: f.announced !== null, reeling: f.broken > 0 });
      this.settle(a);
      a.figure.setHeat(f.heat);
      if (f.hp <= 0 && !a.down) { a.down = true; this.lay(a); }
    }
  }

  /** People stay where they fell. Beasts and the Kiln Mother leave nothing behind. */
  private lay(a: Actor) {
    const falls = "person" in a.look;
    a.figure.root.visible = falls;
    if (!falls) return;
    const { animator } = a.figure;
    if (animator.playing !== "defeat") a.figure.seek("defeat", animator.move("defeat").length);
    a.figure.root.alpha = 1;
    a.figure.body.tint = 0xb9a9b8;
    // Whoever is still fighting stands in front of whoever lies there
    a.figure.root.zIndex = a.home.y - 40;
  }

  /** The stance between two movements: behind the guard, gathering strength for what was announced, or simply ready. */
  private settle(a: Actor) { if (!a.down) a.figure.animator.rest(stanceOf(a)); }

  /** Lets everything that is being shown run out at once, because nobody wants to watch it any more. */
  hurry() { this.speed = 12; }
  setTarget(id: string | null) { this.target = id; }
  shine(light: number) { this.glow = light; for (const a of this.actors) if (!a.down) a.figure.body.tint = light; }

  /** Places everyone again, after the window or the panels around the scene have changed. */
  layout() {
    const w = this.host.clientWidth, h = this.host.clientHeight;
    // The renderer is gone once the fight has been closed
    this.wide = w; this.high = h; this.lid = null;
    if (!w || !h || !this.app.renderer) return;
    this.app.renderer.resize(w, h);
    this.shade.clear().rect(-60, -60, w + 120, h + 120).fill(INK);
    // On a low screen everybody stands a little higher, because the card with the rules lies below the player
    const apart = w < 1150, [allies, foes] = ([0, 1] as const).map((s) => this.actors.filter((a) => a.side === s).length) as [number, number], team = allies > 1, size = Stage.sizeIn(w, h) * (team ? sizeOf(Math.max(allies, foes)) : 1), lift = h < 561 && !team ? 0.027 : 0, spots = formation(this.actors, apart);
    for (const a of this.actors) {
      const [x, y] = spots[a.id]!, great = a.figure.height > 240;
      const home = { x: w * (x + (great && !apart ? 0.025 : 0)), y: h * (y - lift + (great ? 0.02 : 0)), scale: size * depth(y) * (great ? 0.94 : 1) };
      // Browsers also report sizes that have not changed. Nobody is called back from a leap for that
      if (home.x === a.home.x && home.y === a.home.y && home.scale === a.home.scale) continue;
      a.home = home;
      a.path = null;
      a.was = a.home.x;
      a.figure.root.position.set(a.home.x, a.home.y);
      a.figure.root.scale.set(a.home.scale * (a.side === 0 ? 1 : -1), a.home.scale);
      a.figure.root.zIndex = a.home.y;
    }
    this.onLayout(Object.fromEntries(this.actors.map((a) => [a.id, { x: a.home.x, y: a.home.y, top: a.home.y - a.figure.height * a.home.scale, room: Math.min(w * (team ? 0.11 : foes > 2 ? 0.15 : 0.17), 2 * a.home.x, 2 * (w - a.home.x)) - 6 }])));
  }
  /** The scale of a person in the middle of the field. Everybody is seen from far back. On a low screen people are a little larger, so that they can still be recognised. */
  private static sizeIn(w: number, h: number): number {
    return Math.min(h * (h < 561 ? 0.245 : 0.205), w * 0.17) / 205;
  }

  // ───────────── Every frame ─────────────

  private frame(ms: number) {
    // Out of sight while the player is asked to turn the phone: everything waits
    if (!this.wide || !this.high) return;
    this.time += ms / 1000;
    this.drift(ms);
    // Everything stands still for a moment when a blow lands
    if (this.frozen > 0) { this.frozen -= ms; return; }
    const scaled = ms * this.speed;
    this.frames++;
    for (const [i, a] of this.actors.entries()) this.move(a, scaled / 1000 / (this.calm ? 0.6 : 1), (this.frames + i) % 2 === 0);
    this.drawMarks();
    for (const t of [...this.tweens]) {
      t.elapsed += scaled;
      t.step(Math.min(1, t.elapsed / t.length));
      if (t.elapsed >= t.length) { this.tweens.splice(this.tweens.indexOf(t), 1); t.done(); }
    }
    this.moveSparks(scaled / 1000);
    this.shaking = Math.max(0, this.shaking - scaled * 0.05);
    this.world.position.set((Math.random() - 0.5) * this.shaking, (Math.random() - 0.5) * this.shaking);
    if (this.shaking !== this.shaken) for (const layer of [this.ground, this.fire]) if (layer) layer.style.transform = this.shaking ? `scale(1.03) translate(${(this.world.x * -0.5).toFixed(1)}px, ${(this.world.y * -0.5).toFixed(1)}px)` : "";
    this.shaken = this.shaking;
    this.pan(scaled / 1000);
  }

  /**
   * The camera leans towards whatever is going on, and sways a little while nothing is. The ground stays under everybody's
   * feet. What lies far behind it goes along with the camera, and what is close to the viewer is left behind.
   */
  private pan(dt: number) {
    if (this.calm) return;
    const goal = this.time < this.wish.until ? this.wish.to : Math.sin(this.time * 0.4) * 0.22;
    this.lean += (goal - this.lean) * (1 - Math.exp(-dt * 4.2));
    // In steps of a quarter pixel: at rest the camera sways so slowly that moving the layers in every frame would be wasted work
    const step = (n: number) => Math.round(n * 4) / 4, move = (layer: HTMLElement | null, size: number, depth: number, shake: number) => {
      if (!layer) return;
      const at = `scale(${size}) translate(${step(this.lean * depth * this.wide + this.world.x * shake)}px, ${step(this.world.y * shake)}px)`;
      if (layer.dataset.at !== at) layer.style.transform = layer.dataset.at = at;
    };
    move(this.far, 1.04, 0.013, -0.3);
    move(this.front, 1.06, -0.022, 0.9);
  }
  /** What is close to the viewer steps aside while something fills the whole picture. */
  private aside(on: boolean) { this.front?.toggleAttribute("data-aside", on); }
  /** Turns the camera towards one side of the field, for as long as an action takes. */
  private watch(side: number, seconds: number) { this.wish = { to: side, until: this.time + seconds / this.speed }; }

  /** `rests`: in a crowd, whoever only stands there moves in every second frame. Nobody sees that, and it leaves the time to whoever acts. */
  private move(a: Actor, dt: number, rests: boolean) {
    const { root, animator, unit } = a.figure;
    // Whoever lies on the ground only waits until hair and cloth have come to rest
    if (!root.visible || (a.down && animator.time > animator.clip.length + 1.2)) return;
    const stands = this.crowded && !a.path && animator.playing === animator.resting && root.x === a.was;
    if (stands && rests) { a.owed += dt; return; }
    if (stands) dt += a.owed;
    a.owed = 0;
    const wind = clamp(((root.x - a.was) * Math.sign(root.scale.x)) / (a.home.scale * unit * Math.max(dt, 1e-3)), -1500, 1500);
    a.was = root.x;
    a.figure.update(dt, -wind, this.time + a.home.x * 0.01);
    const p = a.path; if (!p) return;
    if (animator.playing !== p.clip) { a.path = null; return; }
    const k = clamp((animator.time - p.leap) / (p.land - p.leap), 0, 1);
    root.position.set(lerp(p.from[0], p.to[0], k), lerp(p.from[1], p.to[1], k));
    if (k >= 1) a.path = null;
  }

  /** Plays a movement that leaves the ground, and takes the figure along between the leap and the landing. */
  private leapTo(a: Actor, clip: Move, x: number, y: number, more: Play = {}) {
    const { root, animator } = a.figure, at = (mark: Mark) => animator.move(clip).marks!.find((m) => m.mark === mark)!.t;
    animator.play(clip, more);
    a.path = { clip, leap: at("leap"), land: at("land"), from: [root.x, root.y], to: [x, y] };
  }

  /** Back to one's own place in one long leap. A blow on the way only delays it. */
  private return(a: Actor): Promise<void> {
    return (a.returning ??= (async () => {
      const { root, animator } = a.figure, away = () => !this.gone && !a.down && Math.hypot(root.x - a.home.x, root.y - a.home.y) > 1;
      if (away() && !animator.clip.marks?.some((m) => m.mark === "impact")) await animator.until();
      while (away()) {
        this.leapTo(a, "jump", a.home.x, a.home.y, { from: 0.03, fade: 0.08, rate: 1.1 });
        await animator.until("land");
        if (animator.playing !== "jump") await animator.until();
        else if (!this.gone) this.dust(a, 0.7);
      }
      if (!this.gone) root.zIndex = a.home.y;
      a.returning = null;
    })());
  }

  private tween(length: number, step: (t: number) => void): Promise<void> {
    return new Promise((done) => this.tweens.push({ elapsed: 0, length: this.calm ? length * 0.6 : length, step, done }));
  }
  private wait = (ms: number) => this.tween(ms, () => {});

  private drawMarks() {
    // Thirty times a second, except for whoever is on the way
    const fresh = this.time - this.marked > 0.03;
    if (fresh) this.marked = this.time;
    for (const a of this.actors) {
      if (!fresh && !a.path) continue;
      const { marks: g, home } = a, s = home.scale, y = a.figure.root.y, { x, y: mid } = this.centre(a);
      g.clear();
      if (a.down) continue;
      // Among many, your own feet stand in a ring of light
      if (a.mine && this.crowded) g.ellipse(x, y, 50 * s, 13 * s).fill({ color: 0x9ff0c8, alpha: 0.28 }).stroke({ width: 5, color: INK, alpha: 0.6 }).ellipse(x, y, 50 * s, 13 * s).stroke({ width: 2.5, color: 0xb9ffd8 });
      if (this.target === a.id) {
        const r = 46 * s + Math.sin(this.time * 5) * 2;
        g.ellipse(x, y, r * 1.25, r * 0.3).stroke({ width: 8, color: INK, alpha: 0.8 }).ellipse(x, y, r * 1.25, r * 0.3).stroke({ width: 4, color: 0xffc13a });
        // An arrow over the head, so that the choice is clear even in a crowd
        const top = y - a.figure.height * s - 10 * s - Math.abs(Math.sin(this.time * 4)) * 8 * s, q = Math.max(9, 11 * s);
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
      // Little bells go round the head of whoever is off balance
      if (a.reeling) {
        const top = y - a.figure.height * s * 1.02, r = 34 * s, q = Math.max(4.5, 6 * s);
        for (const [i, at] of [0, 1, 2].map((n) => this.time * 4.2 + (n / 3) * Math.PI * 2).entries()) {
          const bx = x + Math.cos(at) * r, by = top + Math.sin(at) * r * 0.32, k = 0.82 + Math.sin(at) * 0.18, lean = Math.sin(this.time * 9 + i) * 0.35;
          const p = (u: number, v: number): [number, number] => [bx + (u * Math.cos(lean) - v * Math.sin(lean)) * q * k, by + (u * Math.sin(lean) + v * Math.cos(lean)) * q * k];
          g.poly([p(-0.35, -1.1), p(0.35, -1.1), p(0.75, 0.3), p(1.15, 0.8), p(-1.15, 0.8), p(-0.75, 0.3)].flat()).fill(0xffd166).stroke({ width: 2.5, color: INK, join: "round" }).circle(...p(0, 1.15), q * 0.3 * k).fill(INK);
        }
      }
      if (a.charging) for (let i = 0; i < 3; i++) {
        const k = 1 - ((this.time * 1.1 + i / 3) % 1);
        g.ellipse(x, mid, (30 + k * 100) * s, (40 + k * 110) * s).stroke({ width: 3, color: 0xff5a1f, alpha: 0.7 * (1 - k) });
      }
    }
  }

  private spot = (a: Actor): Spot => ({ ...this.centre(a), feet: a.figure.root.y, s: a.home.scale });

  /** Draws an effect over the fighters for a while. Thirty pictures a second are enough for fire and dust, as in a drawn film, and not all effects have to be drawn in the same frame. */
  private fx(ms: number, paint: Paint): Promise<void> {
    const g = new Graphics();
    this.effects.addChild(g);
    let drawn = -1, late = Math.random() * 0.8;
    return this.tween(ms, (k) => { const at = Math.floor((k * ms) / 33 + late); if (at === drawn) return; drawn = at; g.clear(); paint(g, k); }).then(() => g.destroy());
  }
  /** Where something is shown. */
  private place(at: At, me: Actor, foe: Actor): { x: number; y: number } {
    const [who, part] = at.split(".") as ["me" | "foe", "feet" | "head" | undefined], a = who === "me" ? me : foe, { root, height } = a.figure;
    return !part ? this.centre(a) : { x: root.x, y: root.y - (part === "head" ? height * a.home.scale : 0) };
  }
  /** Shows drawn effects. Each of them goes its own way and ends by itself. */
  private show(cues: readonly Cue[], me: Actor, foe: Actor, tone: Tone, more = 1, landed = false) {
    const way = Math.sign(foe.home.x - me.home.x) || (me.side === 0 ? 1 : -1);
    for (const c of cues) if (!(this.calm && c.more)) this.cue(c, me, foe, tone, way, more, landed);
  }
  private cue(c: Cue, me: Actor, foe: Actor, tone: Tone, way: number, more: number, landed: boolean) {
    const sheet = this.books.get(keyOf(c.book, c.tone ?? tone)), who = c.at.startsWith("me") ? me : foe;
    if (!sheet) return;
    // Large foes get larger effects, but not by as much
    const { book, density, frames } = sheet, unit = who.home.scale * clamp(who.figure.height / 240, 0.85, 1.3), wait = c.after ?? 0, skip = landed && !wait && !book.loop && book.frames > 1 ? 1 : 0, life = c.ms ?? ((book.frames - skip) / book.fps) * 1000, [small, large] = typeof c.size === "object" ? c.size : [c.size ?? 1, c.size ?? 1];
    const put = (at: At, x = 0, y = 0) => { const p = this.place(at, me, foe); return { x: p.x + x * unit * way, y: p.y + y * unit }; };
    const sprite = new Sprite(frames[0]!), [left, top, w, h] = book.box, side = way * (c.flip ? -1 : 1);
    sprite.anchor.set(-left / w, -top / h);
    sprite.visible = false;
    if (c.layer) { sprite.zIndex = c.layer === "back" ? who.figure.root.zIndex - 1 : -1; this.people.addChild(sprite); } else this.effects.addChild(sprite);
    let from = put(c.at, c.x, c.y), to = c.to ? put(...c.to) : from, begun = false;
    const path = (k: number): [number, number] => [lerp(from.x, to.x, k), lerp(from.y, to.y, k) - Math.sin(k * Math.PI) * (c.arc ?? 0) * unit];
    const step = (all: number) => {
      const ms = all * (wait + life) - wait, k = clamp(ms / life, 0, 1);
      if (ms < 0) return;
      // Whoever is meant may have moved in the meantime
      if (!begun) { begun = true; sprite.visible = true; from = put(c.at, c.x, c.y); to = c.to ? put(...c.to) : from; }
      const drawn = Math.floor((ms / 1000) * book.fps) + skip, on = c.go ? Math.min(1, ms / c.go) : k, t = c.ease === "in" ? ease.in(on) : c.ease === "out" ? ease.out(on) : on, size = lerp(small, large, ease.out(on)) * unit * more;
      sprite.texture = frames[book.loop ? drawn % book.frames : Math.min(book.frames - 1, drawn)]!;
      if (c.stretch) {
        sprite.position.set(from.x, from.y);
        sprite.scale.set(Math.hypot(to.x - from.x, to.y - from.y) / (LONG * density), size / density);
        sprite.rotation = Math.atan2(to.y - from.y, to.x - from.x);
      } else {
        const [x, y] = path(t);
        sprite.position.set(x, y);
        sprite.scale.set((size * side) / density, (size * (c.flat ?? 1)) / density);
        const [ax, ay] = c.aim ? path(Math.max(0, t - 0.04)) : [x, y], [bx, by] = c.aim ? path(Math.min(1, t + 0.04)) : [x, y];
        sprite.rotation = way * ((c.turn ?? 0) + (this.calm ? 0 : (c.spin ?? 0) * t * Math.PI * 2)) + (c.aim ? Math.atan2((by - ay) * way, (bx - ax) * way) : 0);
      }
      // What has no last frame of its own fades, unless it arrives somewhere
      sprite.alpha = (book.loop || book.frames === 1) && (!c.to || c.ease === "out" || c.stretch) ? Math.min(1, (life - ms) / 90) : 1;
    };
    // A blow holds the whole picture for a moment, and what it looks like has to be there by then: from its second frame on
    if (!wait) step(0);
    void this.tween(wait + life, step).then(() => { if (!sprite.destroyed) sprite.destroy(); });
  }
  private dust(a: Actor, size: number) { if (!a.figure.flies) this.show([{ book: "dust", at: "me.feet", size }], a, a, "none"); }

  /** Lights up the place where something strikes, behind whoever stands there. */
  private flash(x: number, y: number, color: number, size: number, z: number, ms = 260) {
    if (this.calm) return;
    const s = new Sprite(this.light);
    s.anchor.set(0.5); s.position.set(x, y); s.width = s.height = size * 2; s.tint = color; s.zIndex = z - 2;
    this.people.addChild(s);
    void this.tween(ms, (k) => { s.alpha = 1 - k; }).then(() => s.destroy());
  }

  /** Where a point of the painted ground (1600 × 900) lies in this window. The stylesheet crops it the same way. */
  private painted(x: number, y: number): [number, number] {
    const k = Math.max(this.wide / 1600, this.high / 900);
    return [this.wide * 0.5 + (x - 800) * k, y * k - (900 * k - this.high) * 0.32];
  }
  /** What the air of a place is full of. */
  private drift(ms: number) {
    if (this.calm || this.air === "clear") return;
    this.emberClock += ms;
    if (this.emberClock < OFTEN[this.air]) return;
    this.emberClock = 0;
    if (this.air === "fireflies") this.spark(Math.random() * this.wide, this.high * (0.3 + Math.random() * 0.6), 0xe6ffa0, { vx: (Math.random() - 0.5) * 30, vy: -6 - Math.random() * 12, gravity: 0, life: 3.6, size: 0.2 + Math.random() * 0.2 });
    else if (this.air === "dust") this.spark(Math.random() * this.wide, this.high * (0.1 + Math.random() * 0.5), 0xfff0c8, { vx: (Math.random() - 0.5) * 12, vy: 4 + Math.random() * 6, gravity: 0, life: 4.5, size: 0.08 + Math.random() * 0.1 });
    // Where the three falls meet the water, on the brass rods, and on the wind that blows from the left
    else if (this.air === "spray") this.spark(...this.painted([396, 780, 830, 1222][Math.floor(Math.random() * 4)]! + (Math.random() - 0.5) * 150, 306 + Math.random() * 40), 0xffffff, { vx: (Math.random() - 0.5) * 34, vy: -14 - Math.random() * 30, gravity: 22, life: 1.7, size: 0.1 + Math.random() * 0.2 });
    else if (this.air === "sparks") { const rod = Math.floor(Math.random() * 4); this.spark(...this.painted([250, 540, 1060, 1350][rod]!, (rod % 3 ? 110 : 64) + Math.random() ** 2 * 190), 0xe0d4ff, { vx: (Math.random() - 0.5) * 130, vy: -20 - Math.random() * 60, gravity: 260, life: 0.7, size: 0.1 + Math.random() * 0.14 }); }
    else if (this.air === "gusts") this.spark(-10 + Math.random() * this.wide * 0.3, this.high * (0.12 + Math.random() * 0.7), Math.random() < 0.5 ? 0xf4ffd0 : 0xcfe89a, { vx: 260 + Math.random() * 190, vy: -16 + Math.random() * 40, gravity: 0, life: 3.4, size: 0.2 + Math.random() * 0.18 }, "leaf");
    else this.spark(Math.random() * this.wide, this.high * (0.7 + Math.random() * 0.3), 0xffa35c, { vx: 8 + Math.random() * 14, vy: -20 - Math.random() * 30, gravity: -4, life: 3.4, size: 0.12 + Math.random() * 0.14 });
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

  private actor = (id: string) => this.actors.find((a) => a.id === id);
  /** Heard from where this fighter stands. */
  private heard<N extends SoundName>(a: Actor, name: N, ...extra: Extra<N>) { sound.from((a.home.x / this.wide) * 2 - 1, name, ...extra); }
  /** Somebody calls out. Most small blows are taken in silence now and then, or a long fight would sound like a drill. */
  private cry(a: Actor, what: CryId, { often = 1, ...more }: { often?: number; delay?: number; gain?: number } = {}) {
    if (a.down || Math.random() > often) return;
    sound.cry(throatOf(a.look), what, { side: (a.home.x / this.wide) * 2 - 1, mouth: a.id, ...more });
  }
  /** The middle of the body, wherever the movement has taken it. */
  private centre = (a: Actor) => { const { root, height, unit, animator: { pose } } = a.figure, k = unit * a.home.scale; return { x: root.x + pose.x * k * Math.sign(root.scale.x), y: root.y - (height * a.home.scale) / 2 + Math.min(0, pose.y) * k }; };

  /** Plays one event. Resolves when the next one may start; some movement carries on underneath. `next` is what will happen after it, as far as it is known. */
  async play(e: BattleEvent, next: readonly BattleEvent[] = []): Promise<void> {
    this.playing++;
    try { await this.tell(e, next); } finally { this.playing--; }
  }

  private async tell(e: BattleEvent, next: readonly BattleEvent[]): Promise<void> {
    switch (e.type) {
      case "action": return this.perform(e.actor, e.action, e.target, evades(next, e.target));
      case "hit": return this.impact(e);
      case "miss": {
        const a = this.actor(e.target);
        if (!a) return;
        const dodged = e.reason === "evade";
        this.heard(a, "miss");
        this.label(a, dodged ? "Dodged!" : "Miss", dodged ? 0x9ff0c8 : 0xcfcadf, dodged ? 31 : 26);
        if (dodged) { this.heard(a, "dodge"); this.cry(a, "hop", { delay: 0.05 }); }
        // Whoever saw it coming is out of reach by now
        if (a.figure.animator.playing !== "dodge") this.reply(a, REPLIES.miss!(e, { heavy: false, guarding: false }), { rate: 1.2 });
        // An answer comes at once, while the attacker still stands there
        return this.wait(next.slice(0, 2).some((x) => x.type === "counter") ? 60 : 300);
      }
      case "resonance": return this.resonate(e.target, RESONANCES[e.resonance].name, e.from, e.into);
      case "ring": {
        const a = this.actor(e.target);
        if (a) a.ring = e.element;
        sound.play("ring", e.element);
        return this.wait(110);
      }
      case "shield": {
        const a = this.actor(e.target);
        if (!a) return;
        a.shield = e.shield;
        this.heard(a, "ward");
        return this.wait(220);
      }
      case "shieldBreak": {
        const a = this.actor(e.target);
        if (!a) return;
        a.shield = 0;
        this.heard(a, "shatter");
        this.cry(a, "hurt", { delay: 0.05 });
        const c = this.centre(a);
        this.burst(c.x, c.y, 0xcfe8ff, 26, 320);
        this.reply(a, REPLIES.shieldBreak!(e, { heavy: false, guarding: false }));
        this.label(a, "Shield broken", CRY, 25);
        return this.wait(160);
      }
      case "dot": {
        const a = this.actor(e.target);
        if (!a) return;
        const c = this.centre(a), color = e.status === "burn" ? COLOR.ember : 0xe0566a;
        this.heard(a, e.status === "burn" ? "burn" : "bleed");
        this.cry(a, "hurt", { often: 0.5, gain: 0.7 });
        this.burst(c.x, c.y, color, 10, 150);
        this.reply(a, REPLIES.dot!(e, { heavy: false, guarding: false }), { rate: 1.3 });
        this.label(a, `${STATUS_NAMES[e.status]} -${e.amount}`, CRY, 25);
        return this.wait(260);
      }
      case "riposte": case "arc": {
        const from = this.actor(e.source), to = this.actor(e.target);
        if (!from || !to) return;
        this.bolt(this.centre(from), this.centre(to), e.type === "arc" ? COLOR.storm : 0xd9a441);
        if (e.type === "arc") this.heard(to, "strike", "storm", false); else { this.heard(from, "block"); this.heard(to, "hit", "blunt", null, false, false); }
        this.cry(to, "hurt", { often: 0.6, delay: 0.04 });
        this.recoil(to, REPLIES[e.type]!(e as never, { heavy: false, guarding: false }));
        this.label(to, String(e.amount), 0xfff3d6, 28);
        return this.wait(240);
      }
      case "status": {
        const a = this.actor(e.target);
        if (!a) return;
        if (e.status === "guard" || e.status === "riposte") { a.bracing = true; this.settle(a); }
        // Raising a guard is an action, and has been heard already
        if (e.status !== "guard") sound.status(e.status);
        // Dodging also softens what gets through. Saying it twice would hide the one who dodges
        if (e.status === "guard" && this.act?.def.id === "dodge") return;
        this.label(a, `${STATUS_NAMES[e.status]} (${e.turns})`, CRY, 25, 30);
        return this.wait(130);
      }
      case "statusEnd": {
        const a = this.actor(e.target);
        if (a && (e.status === "guard" || e.status === "riposte")) { a.bracing = false; this.settle(a); }
        return;
      }
      case "delay": {
        const a = this.actor(e.target);
        sound.play("delay");
        if (a) this.label(a, "Turn delayed", CRY, 25, 30);
        return this.wait(110);
      }
      case "announce": {
        const a = this.actor(e.actor);
        if (!a) return;
        a.charging = true;
        this.settle(a);
        this.heard(a, "warn");
        this.cry(a, "gather", { delay: 0.1 });
        this.label(a, `Preparing: ${actionOf(setupOf(this.setup, e.actor), e.action).name}`, CRY, 28);
        return this.wait(620);
      }
      case "poiseBreak": {
        const a = this.actor(e.target);
        if (!a) return;
        a.charging = false;
        a.reeling = true;
        this.settle(a);
        this.heard(a, "poise");
        this.cry(a, "agony", { delay: 0.08 });
        const c = this.centre(a);
        this.burst(c.x, c.y, 0xd9a441, 40, 420);
        this.shake(14);
        this.label(a, e.cancelled ? "Poise broken! Attack stopped" : "Poise broken!", CRY, 30);
        this.reply(a, REPLIES.poiseBreak!(e, { heavy: true, guarding: false }));
        return this.wait(560);
      }
      case "poise": {
        const a = this.actor(e.target);
        if (a && !this.calm) { const c = this.centre(a); this.burst(c.x, c.y + a.figure.height * a.home.scale * 0.2, 0xffd166, 4, 170); }
        return;
      }
      case "poiseBack": {
        const a = this.actor(e.target);
        if (!a) return;
        a.reeling = false;
        this.heard(a, "guard");
        this.cry(a, "brace", { gain: 0.8 });
        this.label(a, "Firm again", 0xfff3d6, 24, 30);
        return this.wait(160);
      }
      case "recover": {
        const a = this.actor(e.target);
        if (!a) return;
        sound.play("boon");
        const c = this.centre(a), s = a.home.scale;
        for (let i = 0; i < (this.calm ? 5 : 16); i++) this.spark(c.x + (Math.random() - 0.5) * 110 * s, a.home.y - Math.random() * 40 * s, i % 3 ? 0x9ff0a8 : 0xf6fff0, { vx: 0, vy: -90 - Math.random() * 170, gravity: 0, life: 0.6 + Math.random() * 0.5, size: 0.2 + Math.random() * 0.3 });
        this.label(a, e.amount > 0 ? `+${e.amount} health` : `+${RULES.poise.recover.chakra} chakra`, 0x9ff0a8, 28);
        return this.wait(240);
      }
      case "combo": if (e.count > 1 && this.actor(e.actor)?.mine) sound.play("combo", e.count); return;
      case "counter": {
        const from = this.actor(e.source), to = this.actor(e.target);
        if (!from || !to) return;
        // Out of the way and forward again in one movement
        const { animator } = from.figure, blow = animator.move("strike").marks!.find((m) => m.mark === "impact")!.t;
        animator.play("strike", { fade: 0.06, from: Math.max(0, blow - 0.2) });
        this.heard(from, "swing", edgeOf(from.look), false);
        this.cry(from, "strike");
        await animator.until("impact");
        if (this.gone) return;
        this.show(COUNTER, from, to, "none");
        this.heard(to, "hit", edgeOf(from.look), null, false, false);
        if (edgeOf(from.look) === "blade") this.heard(to, "block");
        this.cry(to, "hurt", { delay: 0.05 });
        const c = this.centre(to);
        this.flash(c.x, c.y, 0xffe9a8, 170 * to.home.scale, to.figure.root.zIndex);
        this.recoil(to, REPLIES.counter!(e, { heavy: false, guarding: false }));
        this.label(to, `Counter! ${e.amount}`, 0xffd23f, 32);
        return this.wait(260);
      }
      case "rally": {
        const a = this.actor(e.target);
        if (!a) return;
        // Whoever was struck at somebody else's side gets back to their own first
        await a.returning;
        if (this.gone) return;
        const { animator } = a.figure, c = this.centre(a);
        this.heard(a, "rally");
        this.cry(a, "roar", { delay: 0.28 });
        this.show(rally(a.elements[0] ?? "none"), a, a, a.elements[0] ?? "none");
        animator.play(REPLIES.rally!(e, { heavy: false, guarding: false }), { fade: 0.12 });
        this.label(a, "Second wind!", CRY, 30);
        this.shake(9);
        this.flash(c.x, c.y, COLOR[a.elements[0] ?? "ember"], 300 * a.home.scale, a.figure.root.zIndex, 600);
        await this.wait(720);
        if (animator.playing === "charge" && animator.resting !== "charge") animator.play(animator.resting, { fade: 0.2 });
        return;
      }
      case "heat": this.actor(e.target)?.figure.setHeat(e.heat); return;
      case "defeat": {
        const a = this.actor(e.target);
        if (!a) return;
        // Whoever is struck down at the foe's side gets back first
        await this.return(a);
        if (this.gone) return;
        Object.assign(a, { ring: null, shield: 0, bracing: false, charging: false, reeling: false });
        const c = this.centre(a), { root, animator } = a.figure, person = "person" in a.look, big = a.figure.height > 240;
        this.burst(c.x, c.y, 0x8e86a8, 30, 220);
        this.heard(a, "fall", big);
        this.cry(a, "fall");
        if (big) { this.shake(20); this.flash(c.x, c.y, 0xff7a2d, 320 * a.home.scale, root.zIndex, 900); }
        animator.play(REPLIES.defeat!(e, { heavy: true, guarding: false }), { fade: 0.05 });
        await animator.until("land");
        if (this.gone) return;
        this.dust(a, big ? 2 : 1.2);
        this.shake(big ? 14 : 5);
        // Beasts leave nothing behind. They lie there for a moment first
        if (!person) await this.tween(big ? 1100 : 620, (t) => { root.alpha = t < 0.45 ? 1 : 1 - ease.in((t - 0.45) / 0.55); });
        a.down = true;
        this.lay(a);
        return this.wait(person ? 260 : 0);
      }
      // Long enough to see everybody run on, and who arrives
      case "turn": this.lid = this.covered(); await Promise.all([this.wait(330), ...this.actors.map((a) => a.returning)]); return;
      case "end": {
        const winners = this.actors.filter((a) => setupOf(this.setup, a.id).side === e.winner && !a.down);
        await Promise.all(winners.map((a) => a.returning));
        // One voice is enough for a victory, and nobody wants to hear the foe laugh
        if (winners[0]?.side === 0) this.cry(winners[0], "won", { delay: 0.25 });
        for (const a of winners) this.reply(a, REPLIES.end!(e, { heavy: false, guarding: false }), { fade: 0.14 });
        return this.wait(900);
      }
    }
  }

  private async perform(actorId: string, actionId: string, targetId: string, evaded: boolean) {
    const a = this.actor(actorId), t = this.actor(targetId), def = actionOf(setupOf(this.setup, actorId), actionId);
    if (!a || !t) return;
    const f = a.figure, { animator } = f, color = def.element ? COLOR[def.element] : 0xe2a740, way = wayOf(def, a.look), look = lookOf(def), tone = toneOf(def), own = way.clip === def.id || way.kind === "leap" && way.clip === "strike";
    this.act = { def, by: a };
    if (a !== t) this.watch(Math.sign(t.home.x - a.home.x), 1.15);
    this.edge = edgeOf(a.look);
    // In the very first moments of a fight they may still be on the drawing board
    await Promise.all([a.returning, Promise.race([this.books.hurry(sheetsOf(def)), this.wait(500)])]);
    if (this.gone) return;
    if (def.kind === "ultimate") return this.finalToll(a, t);
    const grand = this.grand(a, def);
    if (grand) await this.cutIn(a, def.name, color);
    if (way.kind === "self") {
      if (way.clip === "charge") {
        this.heard(a, "gather");
        this.cry(a, "gather", { delay: 0.04, gain: 0.85 });
        this.show(look.self ?? [], a, a, tone);
        if (def.chakra < 0) this.label(a, `+${-def.chakra} chakra`, 0x9fe4ff, 28);
        for (let i = 0; i < (this.calm ? 6 : 22); i++) this.spark(a.home.x + (Math.random() - 0.5) * 130 * a.home.scale, a.home.y + Math.random() * 8, i % 3 ? COLOR[def.element ?? "tide"] : 0xf6fdff, { vx: 0, vy: -70 - Math.random() * 190, gravity: 0, life: 0.6 + Math.random() * 0.5, size: 0.2 + Math.random() * 0.35 });
        animator.play("charge", { fade: 0.14 });
        await this.wait(860);
        if (animator.playing === "charge" && animator.resting !== "charge") animator.play(animator.resting, { fade: 0.2 });
        return;
      }
      if (way.clip === "dodge") {
        this.heard(a, "dodge");
        this.cry(a, "hop", { delay: 0.04 });
        this.sidestep(a, 1.5);
        return this.wait(380);
      }
      if (way.clip === "block") {
        this.heard(a, "guard");
        this.cry(a, "brace");
        a.bracing = true;
        this.settle(a);
        return this.wait(300);
      }
      animator.play(way.clip, { fade: 0.08, rate: own ? 1 : 1.15 });
      await animator.until("release");
      if (this.gone) return;
      this.heard(a, "seal", def.element);
      this.cry(a, "brace", { gain: 0.8 });
      this.show(look.self ?? [], a, a, tone);
      if (look.doubles) this.doubles(a);
      return this.wait(200);
    }
    const heavy = def.power >= GREAT, toward = Math.sign(t.home.x - a.home.x) || 1, edge = this.edge;
    a.charging = false;
    this.settle(a);
    if (way.kind === "send") {
      const at = (mark: Mark) => animator.move(way.clip).marks!.find((m) => m.mark === mark)!.t;
      animator.play(way.clip, own ? { fade: 0.07 } : { fade: 0.07, from: 0.04, rate: heavy ? 1.35 : 1.15 });
      // The seal on the ground opens while the hands are still together
      await animator.until(at("release") * 0.45);
      if (this.gone) return;
      this.heard(a, "seal", def.element);
      this.show(look.cast ?? [], a, t, tone);
      const c = this.centre(a);
      for (let i = 0; i < (heavy ? 10 : 5); i++) this.spark(c.x + (Math.random() - 0.5) * 90 * a.home.scale, a.home.y, color, { vx: 0, vy: -90 - Math.random() * 160, gravity: 0, life: 0.5 + Math.random() * 0.3, size: 0.3 + Math.random() * 0.4 }, def.element ? DEBRIS[def.element] : "dot");
      await animator.until("release");
      if (this.gone) return;
      this.heard(a, "flight", def.element, heavy);
      this.cry(a, heavy ? "mighty" : "cast");
      const arrive = look.arrive ?? 200;
      this.show(look.travel ?? [], a, t, tone);
      if (evaded) void this.wait(arrive - 190).then(() => { if (!this.gone) this.sidestep(t); });
      return this.wait(arrive - 10);
    }
    const wide = "creature" in t.look && t.look.creature === "kiln-mother" ? 76 : 0, near = t.home.y + 3, x = t.home.x - toward * (f.reach(way.clip) * a.home.scale + wide * t.home.scale), blow = animator.move(way.clip).marks!.find((m) => m.mark === "impact")!.t;
    // What a foe is about to do is shown at full length, so that everybody can see it coming
    this.leapTo(a, way.kind === "leap" ? way.clip : "dash", x, near, own ? { fade: 0.07 } : way.kind === "leap" ? { fade: 0.08, from: 0.12, rate: 1.3 } : { fade: 0.06, rate: 1.12 });
    await animator.until("leap");
    if (this.gone) return;
    this.heard(a, heavy ? "leap" : "step");
    // A great shout begins in the air and is loudest when the blow lands
    if (heavy) this.cry(a, "mighty", { delay: Math.max(0, way.kind === "leap" ? blow - animator.time - 0.34 : 0) });
    // Whoever strikes stands in front of whoever is struck
    f.root.zIndex = near + 1;
    this.afterimages(a, x, near);
    void this.fx(280, rush(this.spot(a), { ...this.spot(t), x, feet: near }, color));
    this.dust(a, heavy ? 1.2 : 0.85);
    if (way.kind === "dash") {
      await animator.until("land");
      if (this.gone) return;
      animator.play("strike", { fade: 0.05, from: Math.max(0, blow - 0.15) });
    } else await animator.until(blow - 0.24);
    if (evaded) this.sidestep(t);
    // The blade is heard just before it arrives
    void animator.until("swing").then(() => { if (this.gone) return; this.heard(t, "swing", edge, heavy); if (!heavy) this.cry(a, "strike", { often: 0.85 }); });
    await animator.until("impact");
    if (this.gone) return;
    if (heavy) this.dust(a, 1.3);
    // Back again as soon as the blow has gone through
    void animator.until(blow + (heavy ? 0.3 : 0.2)).then(() => this.return(a));
  }

  /** Shows what happens to somebody. Those who are down already feel nothing. */
  private reply(a: Actor, clip: ClipName, more: Play = {}) { if (!a.down) a.figure.animator.play(clip, { fade: 0.04, ...more }); }

  /** Out of the way, and back. */
  private sidestep(a: Actor, dusty = 0.95) {
    if (a.down) return;
    a.figure.animator.play("dodge", { fade: 0.05, from: 0.05 });
    this.afterimages(a, a.figure.root.x - Math.sign(a.figure.root.scale.x) * 190 * a.figure.unit * a.home.scale, a.home.y);
    this.dust(a, dusty);
  }

  /** Two of the same person step out of them, one to each side, and nobody can say who is real. */
  private doubles(a: Actor) { const reach = 290 * a.figure.unit * a.home.scale; for (const s of [-1, 1]) this.afterimages(a, a.figure.root.x + s * reach, a.home.y, [1], 620); }

  /** Pictures of somebody who has already moved on. */
  private afterimages(a: Actor, to: number, y: number, places: readonly number[] = [0.12, 0.34, 0.56, 0.78], ms = 440) {
    if (this.calm) return;
    const { body, root } = a.figure, from = root.x, scale = body.scale.x, whole = body.getLocalBounds(), left = whole.x * scale + body.x;
    // Whoever rears up or reaches out needs more room than whoever stands
    const size = Math.max(a.figure.height * 1.5, (-whole.y * scale - body.y) / 0.84, -left * 2.04, (left + whole.width * scale) * 2.04), area = new Rectangle((-size / 2 - body.x) / scale, (-size * 0.85 - body.y) / scale, size / scale, size / scale);
    const texture = this.traceOf(a);
    this.app.renderer.render({ container: body, target: texture, clear: true, transform: new Matrix().translate(-area.x, -area.y).scale(texture.width / area.width, texture.height / area.height) });
    const ghosts = places.map((at) => {
      const g = new Sprite(texture);
      g.anchor.set(0.5, 0.85);
      g.scale.set((root.scale.x * size) / texture.width, (root.scale.y * size) / texture.height);
      g.position.set(lerp(from, to, at), lerp(a.home.y, y, at));
      g.tint = places.length === 1 ? 0xe4dcff : COLOR[a.elements[0] ?? "ember"];
      g.zIndex = y - 1;
      g.alpha = 0;
      this.people.addChild(g);
      return { g, at };
    });
    // One alone is seen walking there. Many show the way that somebody has taken
    void this.tween(ms, (k) => { for (const { g, at } of ghosts) if (places.length === 1) { g.x = lerp(from, to, ease.out(k)); g.alpha = 0.85 * (1 - k ** 4); } else g.alpha = k < at * 0.4 ? 0 : 0.5 * Math.max(0, 1 - (k - at * 0.4) / 0.55); }).then(() => { for (const { g } of ghosts) g.destroy(); });
  }

  /** The picture that the afterimages of this fighter are drawn into, always the same one. */
  private traceOf(a: Actor): RenderTexture {
    const known = this.traces.get(a.id); if (known) return known;
    const side = Math.ceil(a.figure.height * 1.5 * Math.min(1.5, a.home.scale)), t = RenderTexture.create({ width: side, height: side });
    this.traces.set(a.id, t);
    return t;
  }

  private async impact(e: Extract<BattleEvent, { type: "hit" }>) {
    const a = this.actor(e.target);
    if (!a) return;
    const total = e.amount + e.absorbed, max = setupOf(this.setup, e.target).stats.hp;
    const heavy = e.crit || total > max * 0.14, c = this.centre(a), act = this.act, struck = act?.def.element ?? null;
    a.shield = e.shield;
    // A shield that takes the whole blow rings, and nobody is hurt
    if (e.absorbed > 0) this.heard(a, "block");
    if (e.amount > 0) this.heard(a, "hit", this.edge, struck, heavy, e.crit);
    if (e.amount > 0) this.cry(a, heavy ? "agony" : "hurt", { often: heavy ? 1 : 0.7, delay: 0.05 }); else this.cry(a, "brace", { delay: 0.03 });
    if (act) this.show(lookOf(act.def).hit ?? [], act.by, a, toneOf(act.def), heavy ? 1.06 : 0.94, true);
    if (e.crit) this.show([{ book: "burst", tone: "none", at: "foe", size: 1.2, layer: "back" }], act?.by ?? a, a, "none");
    if (e.absorbed > e.amount) this.show([{ book: "clash", at: "foe", size: 0.9 }], act?.by ?? a, a, "none");
    this.flash(c.x, c.y, struck ? COLOR[struck] : 0xffd27a, (heavy ? 250 : 170) * a.home.scale, a.figure.root.zIndex);
    if (struck) this.debris(this.spot(a), struck, heavy ? 9 : 5, heavy ? 340 : 230);
    this.burst(c.x, c.y, e.absorbed > e.amount ? 0xcfe8ff : e.crit ? 0xffd27a : struck ? COLOR[struck] : 0xff9d6b, heavy ? 12 : 6, heavy ? 380 : 250);
    // Lightning lights up everything, once
    if (struck === "storm" && heavy && !this.calm) void this.fx(150, (g, k) => g.rect(-60, -60, this.wide + 120, this.high + 120).fill({ color: 0xf4efff, alpha: 0.34 * (1 - k) }));
    if (heavy && !this.calm) {
      const rays = focus(new Graphics(), this.wide, this.high);
      rays.position.set(c.x, c.y);
      this.effects.addChild(rays);
      void this.tween(300, (k) => { rays.scale.set(1 + k * 0.5); rays.alpha = 1 - k; }).then(() => rays.destroy());
    }
    this.recoil(a, REPLIES.hit!(e, { heavy, guarding: a.bracing }));
    if (!this.calm) { this.frozen = heavy ? 85 : 40; this.shake(heavy ? 13 : 5); }
    const size = Math.min(66, 34 + (total / max) * 140);
    if (e.amount > 0) this.label(a, `${e.amount}${e.crit ? "!" : ""}`, e.crit ? 0xffd23f : e.matchup === "strong" ? 0xff9a3d : e.matchup === "weak" ? 0xc9c3dc : 0xfff6e0, size);
    if (e.absorbed > 0) this.label(a, `${e.absorbed} blocked`, 0xcfe8ff, 22, e.amount > 0 ? size * 0.72 : 0);
    if (e.matchup) this.label(a, e.matchup === "strong" ? "Strong element" : "Weak element", e.matchup === "strong" ? CRY : 0xd8d0e4, 21, size * 0.72 + (e.absorbed > 0 ? 24 : 0));
    return this.wait(heavy ? 300 : 210);
  }

  private async resonate(id: string, name: string, from: Element, into: Element) {
    const a = this.actor(id);
    if (!a) return;
    a.ring = null;
    this.heard(a, "resonance", from, into);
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

  /**
   * The ultimate. The field is gone: in the dark stands the spirit of whoever calls it, five signs light up one after the other,
   * a great bell swings behind them, and the blow lands with its toll.
   */
  private async finalToll(a: Actor, t: Actor) {
    const w = this.wide, h = this.high, s = h / 420, color = COLOR[a.elements[0] ?? "ember"], night = new Container(), dark = new Graphics().rect(-60, -60, w + 120, h + 120).fill(0x0b0512);
    const bell = new Graphics()
      .moveTo(-78, 90).quadraticCurveTo(-60, 60, -58, 0).quadraticCurveTo(-56, -84, 0, -90).quadraticCurveTo(56, -84, 58, 0).quadraticCurveTo(60, 60, 78, 90).closePath()
      .fill(0xf2b33d).stroke({ width: 7, color: INK, join: "round" }).poly([-60, 80, -46, 0, -44, -50, -20, -78, -30, 0, -34, 80]).fill({ color: 0xfff0b8, alpha: 0.75 }).moveTo(-62, 46).lineTo(62, 46).moveTo(-57, -26).lineTo(57, -26).stroke({ width: 7, color: 0x9c5a1c }).circle(0, 104, 15).fill(0xc9762a).stroke({ width: 6, color: INK }).circle(0, -102, 13).stroke({ width: 9, color: INK });
    bell.position.set(w / 2, h * 0.36);
    bell.scale.set(s * 1.7);
    const light = new Graphics(), signs = new Container(), spirit = a.portrait && new Sprite(a.portrait);
    night.addChild(dark, light, bell);
    // The spirit looks out of a round seal
    const seal = new Container(), size = h * 0.74;
    if (spirit) {
      const disc = new Graphics().circle(0, 0, size * 0.47).fill(0xffffff);
      spirit.anchor.set(0.5, 0.46);
      spirit.width = spirit.height = size * 1.02;
      spirit.tint = color;
      spirit.mask = disc;
      seal.addChild(new Graphics().circle(0, 0, size * 0.47).fill({ color: 0x1c1030, alpha: 0.75 }), disc, spirit, new Graphics().circle(0, 0, size * 0.47).stroke({ width: 9 * s, color: INK }).circle(0, 0, size * 0.47).stroke({ width: 4 * s, color: 0xfff3d2 }).circle(0, 0, size * 0.5).stroke({ width: 2 * s, color }));
      seal.position.set(w / 2, h * 0.5);
      night.addChild(seal);
    }
    night.addChild(signs);
    this.over.addChild(night);
    this.cry(a, "gather", { delay: 0.15 });
    this.onNight(true);
    this.aside(true);
    // Behind the spirit the bell hangs still, and light pours out from both
    const grow = (k: number, all: number) => {
      light.clear();
      for (let i = 6; i > 0; i--) light.ellipse(w / 2, h * 0.5, h * 0.11 * i * k, h * 0.13 * i * k).fill({ color, alpha: 0.1 * all });
      for (let i = 0; i < 18; i++) { const q = (i / 18) * Math.PI * 2 + this.time * 0.25, r = Math.max(w, h); light.poly([w / 2, h * 0.5, w / 2 + Math.cos(q) * r, h * 0.5 + Math.sin(q) * r, w / 2 + Math.cos(q + 0.09) * r, h * 0.5 + Math.sin(q + 0.09) * r]).fill({ color, alpha: 0.16 * all }); }
    };
    const show = (k: number, more = 0) => { seal.scale.set(0.9 + 0.1 * k + more); seal.alpha = k; bell.alpha = 0.42 * k; };
    await this.tween(260, (k) => { night.alpha = Math.min(1, k * 1.6); grow(ease.out(k), k); show(ease.out(k)); });
    // In a team fight everybody can do this. The signs are shown for your own, and the others come to the toll at once
    const brief = this.crowded && !a.mine;
    // Five realms, five signs, and the caller's own element last
    const own = a.elements[0] ?? "ember", order = [...(["ember", "thorn", "stone", "storm", "tide"] as const).filter((e) => e !== own), own];
    const marks = (brief ? [] : order).map((e, i) => {
      const c = new Container(), sign = e === "tide" ? waves() : SHAPES[DEBRIS[e]](new Graphics()), box = sign.getLocalBounds(), [x, y] = ([[0.17, 0.27], [0.83, 0.27], [0.13, 0.7], [0.87, 0.7], [0.5, 0.87]] as const)[i]!;
      sign.pivot.set(box.x + box.width / 2, box.y + box.height / 2);
      sign.scale.set(1.3);
      c.addChild(new Graphics().circle(0, 0, 36).fill({ color: 0x0b0512, alpha: 0.8 }).stroke({ width: 5, color: COLOR[e] }).circle(0, 0, 43).stroke({ width: 1.5, color: 0xfff6e0, alpha: 0.7 }), sign);
      c.position.set(w * x, h * y);
      c.alpha = 0;
      signs.addChild(c);
      return c;
    });
    for (const [i, mark] of marks.entries()) {
      sound.play("sign", order[i]!, i);
      await this.tween(this.calm ? 60 : 125, (k) => { grow(1, 1); show(1, 0.012 * (i + k)); mark.alpha = Math.min(1, k * 2); mark.scale.set(s * lerp(this.calm ? 1 : 2.4, 1, ease.out(k))); });
    }
    await this.tween(240, (k) => { grow(1, 1); show(1, 0.06 + 0.03 * k); bell.rotation = -0.3 * ease.out(k); bell.alpha = lerp(0.42, 1, k); });
    await this.tween(150, (k) => { bell.rotation = lerp(-0.3, 0.24, ease.in(k)); seal.alpha = 1 - k; signs.alpha = 1 - k; });
    sound.play("finalToll");
    this.shake(18);
    const g = new Graphics();
    this.over.addChild(g);
    void this.tween(900, (k) => {
      g.clear();
      for (let i = 0; i < 5; i++) { const r = Math.max(0, ease.out(k) - i * 0.1); g.circle(w / 2, h * 0.36, r * w * 0.8).stroke({ width: 9 * (1 - k) + 0.5, color: i % 2 ? 0xf1e7d2 : color, alpha: 1 - k }); }
    }).then(() => g.destroy());
    this.onNight(false);
    this.aside(false);
    void this.tween(420, (k) => { bell.rotation = 0.24 * Math.cos(k * 9) * (1 - k); night.alpha = 1 - ease.in(k); }).then(() => night.destroy({ children: true }));
    await this.wait(180);
    if (this.gone) return;
    // Out of the night with one leap, and down
    const toward = Math.sign(t.home.x - a.home.x) || 1, near = t.home.y + 3, { animator, root } = a.figure, x = t.home.x - toward * a.figure.reach("special") * a.home.scale;
    this.leapTo(a, "special", x, near, { from: 0.46, fade: 0, rate: 1.45 });
    this.cry(a, "mighty", { gain: 1.15 });
    root.zIndex = near + 1;
    this.afterimages(a, x, near);
    await animator.until("impact");
    if (this.gone) return;
    void animator.until().then(() => this.return(a));
  }

  /** The face of whoever is about to do something great, on a strip that cuts across the picture. */
  private async cutIn(a: Actor, title: string, color: number) {
    if (!a.portrait || this.calm) return;
    const w = this.wide, h = this.high, tall = Math.min(h * 0.42, 260), way = a.side === 0 ? 1 : -1, c = new Container(), slope = tall * 0.18;
    const strip = (grow: number) => [-w * 0.1, -tall / 2 + slope - grow, w * 1.1, -tall / 2 - slope - grow, w * 1.1, tall / 2 - slope + grow, -w * 0.1, tall / 2 + slope + grow];
    const edge = new Graphics().poly(strip(10)).fill(INK).poly(strip(5)).fill(0xffe9b0), band = new Graphics().poly(strip(0)).fill(INK).poly(strip(0)).fill({ color, alpha: 0.5 }).poly(strip(-tall * 0.13)).fill({ color, alpha: 0.5 }).poly(strip(-tall * 0.3)).fill({ color: 0xfff2cc, alpha: 0.3 }), mask = new Graphics().poly(strip(0)).fill(0xffffff), lines = new Graphics();
    const face = new Sprite(a.portrait), size = tall * 1.72, near = size * 0.4, home = way > 0 ? near : w - near;
    face.anchor.set(0.5, 0.6);
    face.scale.set((size / a.portrait.width) * way, size / a.portrait.height);
    face.x = home;
    const { view: t, width } = this.letters.write(title, Math.min(tall * 0.3, 64), 0xfff6e0);
    t.scale.set(Math.min(1, (w * 0.46) / width));
    t.position.set(way > 0 ? w * 0.62 : w * 0.38, 0);
    c.addChild(edge, band, lines, face, t, mask);
    face.mask = mask;
    lines.mask = mask;
    c.position.set(0, h * 0.46);
    this.over.addChild(c);
    this.aside(true);
    sound.play("cutIn", a.elements[0] ?? null);
    // Streaks that end in a point, dense along the edges and thin where the face is
    const rows = Array.from({ length: 46 }, (_, i) => { const edge = Math.random() ** 0.6 * (i % 2 ? 1 : -1); return { y: edge * tall * 0.56, x: Math.random(), l: 0.18 + Math.random() * 0.42, thick: 1.5 + Math.abs(edge) * (2 + Math.random() * 7), dark: i % 5 < 2 }; });
    const speed = (k: number) => {
      lines.clear();
      for (const r of rows) {
        const x = ((((r.x - way * k * 2.6) % 1) + 1) % 1) * w * 1.7 - w * 0.35, l = r.l * w * way, y = r.y - (x / w - 0.5) * slope * 2;
        lines.poly([x, y - r.thick / 2, x + l, y - (l / w) * slope * 2, x, y + r.thick / 2]).fill({ color: r.dark ? INK : 0xffffff, alpha: r.dark ? 0.5 : 0.62 });
      }
    };
    await this.tween(150, (k) => { c.scale.y = ease.out(k); speed(k * 0.2); face.x = home - way * w * 0.2 * (1 - ease.out(k)); t.alpha = k; });
    await this.tween(430, (k) => { speed(0.2 + k * 0.6); face.x = home + way * size * 0.05 * k; });
    this.aside(false);
    await this.tween(110, (k) => { c.scale.y = 1 - ease.in(k); });
    c.destroy({ children: true });
  }

  // ───────────── Pieces ─────────────

  private shake(amount: number) { if (!this.calm) this.shaking = Math.max(this.shaking, amount); }

  private recoil(a: Actor, clip: ClipName) {
    this.reply(a, clip, { fade: 0.03 });
    if (this.calm) return;
    a.figure.body.tint = 0xff9d8a;
    void this.wait(110).then(() => { if (!a.down && !this.gone) a.figure.body.tint = this.glow; });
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
    const fit = Math.max(0.62, Math.min(1.1, this.wide / 860, this.high / 480));
    const { view: t, width } = this.letters.write(text, size * fit, color, color === CRY);
    const right = this.wide, half = Math.min(width / 2 + 6, right / 2), top = a.home.y - a.figure.height * a.home.scale * 0.96, cover = (this.lid ??= this.covered())[a.side], highest = cover + size * fit * 0.6;
    // The same for every size of text, or a small line would catch up with a large one above it
    const rise = Math.min(44 * fit, Math.max(26 * fit, top - cover - 20 * fit));
    let y = Math.max(highest + rise, (a.down ? a.home.y - 60 * a.home.scale : top) + below * fit);
    // Words that would touch line up below each other. All rise equally far, so comparing where they start is enough,
    // except that one placed above an older one also needs room for the older one to rise
    for (const other of [...a.labels].sort((p, q) => p.start - q.start)) {
      const gap = (other.size + size) * fit * 0.55;
      if (y > other.start - gap - rise && y < other.start + gap) y = other.start + gap;
    }
    const label = { start: y, size };
    t.position.set(Math.min(right - half, Math.max(half, a.home.x)), y);
    // It jumps out at first, a long line only as far as there is room
    const pop = Math.max(1, Math.min(1.6, (Math.min(t.x, right - t.x) * 2) / width));
    a.labels.add(label);
    this.words.addChild(t);
    void this.tween(950, (k) => {
      t.y = y - ease.out(k) * rise;
      t.alpha = k < 0.65 ? 1 : 1 - (k - 0.65) / 0.35;
      if (!this.calm) t.scale.set(k < 0.1 ? lerp(pop, 0.9, k / 0.1) : k < 0.18 ? lerp(0.9, 1, (k - 0.1) / 0.08) : 1);
    }).then(() => { a.labels.delete(label); t.destroy({ children: true }); });
  }
}
