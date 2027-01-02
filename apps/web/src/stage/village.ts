import "pixi.js/unsafe-eval";
import { AccessibilitySystem, Container, Graphics, Sprite, Texture, isWebGLSupported } from "pixi.js";
import type { Application } from "pixi.js";
import { TOWNSFOLK, VILLAGERS } from "../art/cast.ts";
import { ARENA, BRIDGES, CANAL, FALLS, KILNS, PERCH, PLACES, RING, ROUTES, SMOKE, polesOf, tallAt, walkAlong } from "../art/kagaribi.ts";
import type { Step } from "../art/kagaribi.ts";
import type { PersonLook } from "../art/person.ts";
import { createActor, printsOf } from "../motion/actor.ts";
import type { Actor, Prints } from "../motion/actor.ts";
import { clamp, lerp } from "../motion/bend.ts";
import { townMoves } from "../motion/clips/town.ts";
import { closeSurface, openSurface, textureOf, whenLost } from "./surface.ts";

// Everything that moves in the village, on one canvas over the painting. Places are those of the painting, 1600 × 900, and
// come from art/kagaribi.ts. Nothing here can be touched: the buttons lie above it. Whoever wants to see less movement gets
// the same picture, standing still.

// PixiJS would lay an invisible button over the page on phones. The page has buttons of its own
Object.assign(AccessibilitySystem.extension, { type: [] });

type PlaceId = keyof typeof PLACES;
/** Grid units from head to foot, and how flat the ground looks from the hill. */
const TALL = 610, FLAT = 0.56, STEP = 4, INK = 0x2b1628;
const random = (a: number, b: number) => a + Math.random() * (b - a), wave = (x: number) => Math.sin(x * Math.PI * 2);

/** Somebody on their way through the village. */
class Walker {
  readonly actor: Actor;
  private way: readonly Step[];
  private closed: boolean;
  private doors: readonly [boolean, boolean];
  private at: number;
  private dir: 1 | -1;
  private facing: 1 | -1 = 1;
  private waits = 0;
  private inside = false;
  private nextStop = random(9, 24);
  constructor(actor: Actor, way: readonly Step[], from: number, dir: 1 | -1, doors: readonly [boolean, boolean] | null) {
    this.actor = actor; this.way = way; this.closed = !doors; this.doors = doors ?? [false, false]; this.at = from * (way.length - 1); this.dir = dir;
    actor.animator.play("walk", { fade: 0, from: random(0, 1) });
    this.put();
  }
  /** Where they are between two points of the road, and which way it goes there. */
  private here(): Step {
    const n = this.way.length, i = Math.floor(this.at), a = this.way[((i % n) + n) % n]!, b = this.way[this.closed ? (i + 1) % n : Math.min(n - 1, i + 1)]!, k = this.at - i;
    return { x: lerp(a.x, b.x, k), y: lerp(a.y, b.y, k), dx: a.dx, dy: a.dy };
  }
  private put(): number {
    const { x, y, dx, dy } = this.here(), { root } = this.actor, tall = tallAt(y), last = this.way.length - 1;
    // A road that leads straight at the viewer does not turn anybody around
    if (Math.abs(dx) > 0.3) this.facing = dx * this.dir > 0 ? 1 : -1;
    root.position.set(x, y); root.scale.set(tall * this.facing, tall); root.zIndex = y;
    const near = Math.min(this.doors[0] ? this.at : 99, this.doors[1] ? last - this.at : 99) * STEP;
    root.alpha = this.inside ? 0 : clamp(near / 12, 0, 1); root.visible = root.alpha > 0.02;
    return ((this.actor.animator.clip.speed ?? 0) * tall) / TALL / Math.hypot(dx, dy / FLAT) / STEP;
  }
  private stand(seconds: number): void { this.waits = seconds; this.actor.animator.play("idle", { fade: 0.25 }); }
  update(dt: number): void {
    const { animator } = this.actor, last = this.way.length - 1;
    if (this.waits > 0) {
      if ((this.waits -= dt) <= 0) { this.inside = false; animator.play("walk", { fade: 0.25 }); }
    } else {
      this.at += this.dir * this.put() * dt;
      if (this.closed) { const n = this.way.length; this.at = ((this.at % n) + n) % n; if ((this.nextStop -= dt) <= 0) { this.nextStop = random(14, 34); this.stand(random(2, 4.5)); } }
      else if (this.at <= 0 || this.at >= last) { const end = this.at <= 0 ? 0 : 1; this.at = clamp(this.at, 0, last); this.dir = end ? -1 : 1; this.inside = this.doors[end]!; this.stand(this.inside ? random(4, 11) : random(3, 6)); }
    }
    this.put();
    if (this.actor.root.visible) this.actor.update(dt, this.waits > 0 ? -60 : -(animator.clip.speed ?? 0));
  }
}

/** Everybody who lives here, as they were drawn on the last visit. People come home after every errand, and drawing them all anew each time would fill the memory of a phone. */
const wardrobe = new Map<string, Prints>();
let sewnFor = 0;

/** What the page wants to know. `again` means that the pictures no longer fit, and somebody should open the village anew. */
export interface Ears { arrived(who: PlaceId): void; again(): void; gone(): boolean }

export class VillageLife {
  private app: Application;
  private host: HTMLElement;
  private ears: Ears;
  private still: boolean;
  private observer: ResizeObserver;
  private clock = 0;
  private made = 1;
  /** From the ground up: water and fire, then people and what stands among them, then smoke, birds and the shadows of clouds. */
  private low = new Container();
  private people = new Container();
  private high = new Container();
  private walkers: Walker[] = [];
  private standing: Actor[] = [];
  private pupils: Actor[] = [];
  private pause = 2;
  private turn = false;
  private moving: ((t: number, dt: number) => void)[] = [];
  private textures: Texture[] = [];
  private closed = false;

  /** Gives null, and has told nobody anything, when there are no graphics to draw with. The still pictures of the page stay then. */
  static async open(host: HTMLElement, self: PersonLook, ears: Ears): Promise<VillageLife | null> {
    if (!isWebGLSupported()) return null;
    const w = host.clientWidth || 844, h = host.clientHeight || 475;
    // As sharp as the screen, up to a point: nobody sees more than five million dots, but every one of them costs power
    const resolution = Math.max(1, Math.min(devicePixelRatio || 1, 3, Math.sqrt(5e6 / (w * h))));
    const app = await openSurface(w, h, resolution);
    if (ears.gone()) { closeSurface(app); return null; }
    const life = new VillageLife(app, host, ears);
    void life.gather(self);
    return life;
  }
  private constructor(app: Application, host: HTMLElement, ears: Ears) {
    this.app = app; this.host = host; this.ears = ears;
    this.still = matchMedia("(prefers-reduced-motion: reduce)").matches;
    app.canvas.setAttribute("aria-hidden", "true");
    whenLost(app, () => ears.again());
    host.append(app.canvas);
    this.people.sortableChildren = true;
    app.stage.addChild(this.low, this.people, this.high);
    this.made = host.clientWidth / 1600;
    this.water(); this.koi(); this.fire(); this.pennants(); this.smoke(); this.cat(); this.birds(); this.clouds();
    this.layout();
    this.observer = new ResizeObserver(() => this.layout());
    this.observer.observe(host);
    if (this.still) { app.ticker.stop(); this.frame(0); app.render(); } else { app.ticker.maxFPS = 30; app.ticker.add((t) => this.frame(Math.min(t.deltaMS, 80) / 1000)); }
  }

  private layout(): void {
    const w = this.host.clientWidth, h = this.host.clientHeight; if (!w || !h || this.closed) return;
    this.app.renderer.resize(w, h); this.app.stage.scale.set(w / 1600);
    if (this.still) this.app.render();
    if (w / 1600 > this.made * 1.35) this.ears.again();
  }
  private frame(dt: number): void {
    this.clock += dt;
    for (const move of this.moving) move(this.clock, dt);
    for (const w of this.walkers) w.update(dt);
    // A light wind that comes and goes
    const wind = -90 - 70 * wave(this.clock / 7);
    for (const a of this.standing) a.update(dt, wind);
    for (const a of this.pupils) a.update(dt, 0);
    if (this.pupils.length === 2) this.practise(dt);
  }

  // ───────────── People ─────────────

  /** They arrive one after another, so that the page never stops answering. Whoever the player can talk to comes first. */
  private async gather(self: PersonLook): Promise<void> {
    const zoom = (tall: number) => (tall / TALL) * this.made * this.app.renderer.resolution * 1.15, calm = townMoves(), ring = walkAlong(RING, STEP, true), met = new Set<string>();
    if (sewnFor !== zoom(TALL)) { wardrobe.clear(); sewnFor = zoom(TALL); }
    const come = async (look: PersonLook, tall: number, moves?: ReturnType<typeof townMoves>): Promise<Actor | null> => {
      const size = zoom(tall), key = `${size} ${JSON.stringify(look)}`, known = wardrobe.get(key); met.add(key);
      await new Promise((r) => setTimeout(r, this.still || known ? 0 : 40));
      if (this.closed) return null;
      // Without the aura: it is alive, and so it is no picture
      const prints = known ?? (await printsOf({ ...look, aura: "none" }, size)); wardrobe.set(key, prints);
      const actor = await createActor(look, 1 / TALL, size, moves, prints);
      if (this.closed) { actor.destroy(); return null; }
      this.people.addChild(actor.root);
      return actor;
    };
    for (const [who, [x, y, tall]] of Object.entries(PLACES).reverse() as [PlaceId, (typeof PLACES)[PlaceId]][]) {
      const actor = await come(who === "self" ? self : VILLAGERS[who], tall); if (!actor) return;
      actor.root.position.set(x, y); actor.root.scale.set(tall); actor.root.zIndex = y;
      this.standing.push(actor); if (this.still) actor.seek("idle", 0);
      if (this.still) this.app.render();
      this.ears.arrived(who);
    }
    const on = (way: keyof typeof ROUTES) => walkAlong(ROUTES[way].way, STEP);
    const plans: [keyof typeof TOWNSFOLK, readonly Step[], number, 1 | -1, readonly [boolean, boolean] | null][] = [
      ["student", ring, 0.5, 1, null], ["traveller", on("hall"), 0.3, 1, ROUTES.hall.doors], ["trader", on("market"), 0.35, 1, ROUTES.market.doors],
      ["potter", on("forge"), 0.16, 1, ROUTES.forge.doors], ["porter", ring, 0.1, -1, null], ["guard", on("terrace"), 0.5, 1, ROUTES.terrace.doors],
    ];
    for (const [i, [who, way, from, dir, doors]] of plans.entries()) {
      const actor = await come(TOWNSFOLK[who], 92, calm); if (!actor) return;
      this.walkers.push(new Walker(actor, way, from, dir, doors));
      if (i === 1) for (const [who, x, side] of [["red", -20, 1], ["blue", 20, -1]] as const) {
        const pupil = await come(TOWNSFOLK[who], 58); if (!pupil) return;
        pupil.root.position.set(ARENA.x + x, ARENA.y + 12); pupil.root.scale.set(58 * side, 58); pupil.root.zIndex = ARENA.y + 12;
        this.pupils.push(pupil);
      }
    }
    // Whoever has changed their clothes does not need the old ones
    for (const key of wardrobe.keys()) if (!met.has(key)) wardrobe.delete(key);
    if (!this.still) return;
    for (const a of this.pupils) a.seek("idle", 0);
    this.frame(0); this.app.render();
  }
  /** Two pupils take turns: one attacks, and the other one blocks, or is not there any more. */
  private practise(dt: number): void {
    if ((this.pause -= dt) > 0) return;
    this.pause = random(2.1, 3.6); this.turn = !this.turn;
    const [one, other] = this.turn ? this.pupils : [...this.pupils].reverse(), reply = Math.random() < 0.55 ? "block" : "dodge";
    one!.animator.play("strike");
    void one!.animator.until("swing").then(() => { if (!this.closed) other!.animator.play(reply); });
  }

  // ───────────── Water and fire ─────────────

  private paint(g: Graphics, resolution = 3): Texture { const t = this.app.renderer.generateTexture({ target: g, resolution, antialias: true }); g.destroy(); this.textures.push(t); return t; }
  /** A soft spot of light, or of shadow. */
  private soft(color: string): Texture {
    const c = document.createElement("canvas"), x = c.getContext("2d")!; c.width = c.height = 128;
    const g = x.createRadialGradient(64, 64, 0, 64, 64, 64); g.addColorStop(0, color); g.addColorStop(0.45, `${color}99`); g.addColorStop(1, `${color}00`);
    x.fillStyle = g; x.fillRect(0, 0, 128, 128);
    const t = textureOf(c); this.textures.push(t); return t;
  }
  private add(layer: Container, texture: Texture): Sprite { const s = new Sprite(texture); s.anchor.set(0.5); layer.addChild(s); return s; }
  /** Whether a bridge, or the curtain of a willow, hides the water here. */
  private hidden = (y: number, side: number) => BRIDGES.some((b) => y > b.y - b.rise * 2 - b.w * 0.16 && y < b.y + b.w * 0.2) || (side < 0 && y > 405 && y < 486) || (side > 0 && y > 560 && y < 600) || y > 782;

  private water(): void {
    const glint = this.paint(new Graphics().moveTo(-9, 0).quadraticCurveTo(0, -2.6, 9, 0).quadraticCurveTo(0, 1.6, -9, 0).fill(0xffffff)), way = walkAlong(CANAL.map(([x, y]) => [x, y] as const), STEP), wide = (y: number) => 36 + (y - 256) * 0.045;
    for (let i = 0; i < 38; i++) {
      const s = this.add(this.low, glint), side = random(-0.36, 0.3), from = random(0, way.length), speed = random(5, 9), size = random(0.45, 1);
      this.moving.push((t) => { const p = way[Math.floor((from + t * speed) % way.length)]!; s.position.set(p.x + side * wide(p.y), p.y); s.scale.set(size * (0.8 + 0.25 * wave(t / 1.7 + from)), size); s.alpha = this.hidden(p.y, side) ? 0 : 0.45 + 0.45 * wave(t / 1.3 + from); });
    }
    const drop = this.paint(new Graphics().moveTo(0, -9).quadraticCurveTo(1.8, 0, 0, 9).quadraticCurveTo(-1.8, 0, 0, -9).fill(0xffffff)), { x, top, bottom, w } = FALLS;
    for (let i = 0; i < 9; i++) { const s = this.add(this.low, drop), at = x + (i / 8 - 0.5) * w, from = random(0, 1); this.moving.push((t) => { const k = (from + t * 1.25) % 1; s.position.set(at, lerp(top + 4, bottom - 8, k)); s.alpha = Math.sin(k * Math.PI) * 0.9; }); }
    const foam = this.paint(new Graphics().ellipse(0, 0, 5, 2.4).fill(0xffffff));
    for (let i = 0; i < 6; i++) { const s = this.add(this.low, foam); this.moving.push((t) => { const k = (t * 0.9 + i / 6) % 1; s.position.set(1031 + (i - 2.5) * 5 + wave(i * 0.37) * 2, 258 + k * 12); s.scale.set(0.5 + k * 0.9); s.alpha = 0.85 * (1 - k); }); }
  }
  /** Carp with white spots. They swim against the stream and let themselves drift back. */
  private koi(): void {
    const way = walkAlong(CANAL.map(([x, y]) => [x, y] as const), STEP), first = way.findIndex((p) => p.y > 436), last = way.findIndex((p) => p.y > 668);
    for (const [i, color] of [0xf0602f, 0xfff6e0, 0xf2a33d, 0xf0602f].entries()) {
      const fish = new Container(), tail = new Graphics().moveTo(0, 0).lineTo(-6, -3.4).lineTo(-4.4, 0).lineTo(-6, 3.4).closePath().fill(color);
      const body = new Graphics().ellipse(1, 3, 8, 2.6).fill({ color: 0x123f66, alpha: 0.3 }).moveTo(9, 0).quadraticCurveTo(3, -4.4, -6, 0).quadraticCurveTo(3, 4.4, 9, 0).fill(color).ellipse(1.5, 0, 2.3, 1.6).fill(color === 0xfff6e0 ? 0xf0602f : 0xfff6e0);
      tail.position.set(-5, 0); fish.addChild(tail, body); fish.alpha = 0.9; this.low.addChild(fish);
      const from = i / 4, side = (i % 2 ? 1 : -1) * 0.16;
      this.moving.push((t) => {
        // There and back: the sign of the way tells which way the fish looks
        const k = (from + t / (54 + i * 9)) % 1, there = k < 0.5, p = way[Math.round(lerp(first, last, there ? 1 - k * 2 : k * 2 - 1))]!, turn = there ? Math.PI : 0, swing = wave(t * 1.4 + i);
        fish.position.set(p.x + side * 40 + wave(t / 5 + i) * 4, p.y); fish.rotation = Math.atan2(p.dy, p.dx) + turn + swing * 0.09; tail.rotation = -swing * 0.5; fish.visible = !this.hidden(p.y, side);
      });
    }
  }
  private fire(): void {
    const glow = this.soft("#ff9a3c"), flames = new Graphics(), halos = Array.from({ length: KILNS.count }, (_, i) => { const s = this.add(this.low, glow); s.blendMode = "add"; s.position.set(KILNS.x + KILNS.dx * i, KILNS.y + KILNS.dy * i - 6); return s; });
    this.low.addChild(flames);
    this.moving.push((t) => {
      flames.clear();
      halos.forEach((s, i) => {
        const size = KILNS.size * (1 - i * 0.03), x = s.x, base = KILNS.y + KILNS.dy * i + size * 0.14, flick = 0.5 + 0.3 * wave(t * 1.9 + i * 0.31) + 0.2 * wave(t * 4.3 + i * 0.77);
        s.scale.set((size / 64) * (0.95 + flick * 0.35)); s.alpha = 0.2 + flick * 0.24;
        for (const [color, k] of [[0xff8a2c, 1], [0xffe08a, 0.55]] as const) for (const j of [-1, 0, 1]) {
          const w = size * 0.1 * k, high = size * (j ? 0.34 : 0.52) * k * (0.85 + 0.3 * wave(t * (2.6 + j * 0.4) + i * 0.4 + j * 0.3)), fx = x + j * size * 0.13 * k, lean = wave(t * 1.7 + i + j) * 2;
          flames.moveTo(fx - w, base).quadraticCurveTo(fx - w * 1.1, base - high * 0.5, fx + lean, base - high).quadraticCurveTo(fx + w * 1.1, base - high * 0.5, fx + w, base).closePath().fill(color);
        }
      });
    });
  }

  // ───────────── In the air ─────────────

  /** Pennants on the ridge of the arena. They hang before whoever walks behind it, and behind whoever walks in front. */
  private pennants(): void {
    const g = new Graphics(), poles = polesOf(); g.zIndex = 660; this.people.addChild(g);
    this.moving.push((t) => {
      g.clear();
      const gust = 0.75 + 0.25 * wave(t / 7);
      poles.forEach(([x, y], i) => {
        const top: number[] = [], low: number[] = [];
        for (let j = 0; j <= 6; j++) { const s = j / 6, px = x - s * 25 * (0.86 + 0.14 * gust), py = y + 6 + s * 4 * (1.2 - gust) + wave(t * 0.95 - s * 0.8 + i * 0.23) * 3.4 * s * gust, half = 6 * (1 - s) + 0.5; top.push(px, py - half); low.unshift(px, py + half); }
        g.poly([...top, ...low]).fill(i % 2 ? 0xd8452c : 0xf2b33d).stroke({ color: INK, width: 1.3, join: "round" });
      });
    });
  }
  private smoke(): void {
    const puff = new Graphics(); for (const [x, y, r] of [[-9, 2, 9], [8, 3, 10], [0, -6, 11], [-3, 5, 9], [5, -2, 9]] as const) puff.circle(x, y, r).fill(0xfff8ee);
    puff.ellipse(-4, 8, 9, 4).fill({ color: 0xb9a5c4, alpha: 0.4 });
    const texture = this.paint(puff);
    for (const [x, y, size] of SMOKE) for (let i = 0; i < 7; i++) {
      const s = this.add(this.high, texture), spin = random(-0.5, 0.5);
      this.moving.push((t) => { const k = (t / 6.5 + i / 7) % 1; s.position.set(x - 30 * k ** 1.5 + wave(t / 4 + i * 0.3) * 3 * k, y - size * 7.5 * k ** 0.85); s.scale.set((size / 15) * (0.35 + k * 1.25)); s.rotation = spin * k * 3; s.alpha = 0.72 * Math.min(1, k * 8) * (1 - k) ** 1.1; });
    }
  }
  /** It sits on the roof of your house and watches the road. */
  private cat(): void {
    const cat = new Container(), tail = new Graphics(), coat = 0x4a3a4a, body = new Graphics();
    body.ellipse(0, -5.6, 5.4, 6.4).fill(coat).stroke({ color: INK, width: 1.3 }).ellipse(3, -4, 2.4, 4).fill(0xfff1dc).moveTo(-0.4, -15).lineTo(0.3, -21).lineTo(3.3, -17.4).lineTo(5.4, -17.4).lineTo(8, -20.6).lineTo(8.4, -14.6).closePath().fill(coat).stroke({ color: INK, width: 1.2, join: "round" }).circle(4, -13, 4.7).fill(coat).stroke({ color: INK, width: 1.3 }).ellipse(5.6, -11.4, 2.3, 1.7).fill(0xfff1dc);
    const eyes = new Graphics().circle(3.4, -13.6, 1).circle(6.9, -13.6, 1).fill(0xffd84a);
    cat.addChild(tail, body, eyes); cat.position.set(PERCH[0], PERCH[1]); cat.zIndex = 752; this.people.addChild(cat);
    this.moving.push((t) => {
      const a = wave(t / 3.4), b = wave(t / 3.4 - 0.2);
      tail.clear();
      for (const [width, color] of [[4.6, INK], [2.6, coat]] as const) tail.moveTo(-4, -2).bezierCurveTo(-11, -1, -12 - a * 2, 5, -15 - b * 4, 2 - a * 5).stroke({ color, width, cap: "round" });
      eyes.scale.y = t % 4.7 < 0.14 ? 0.1 : 1; eyes.y = eyes.scale.y < 1 ? -12.2 : 0;
    });
  }
  /** White herons on their way to the rice fields. */
  private birds(): void {
    const g = new Graphics(); this.high.addChild(g);
    this.moving.push((t) => {
      g.clear();
      const k = ((t + 9) % 46) / 24; if (k > 1) return;
      for (let i = 0; i < 5; i++) {
        const back = Math.ceil(i / 2), x = lerp(-90, 1720, k) - back * 34, y = lerp(338, 190, k) - Math.sin(k * Math.PI) * 30 + (i % 2 ? 1 : -1) * back * 15, flap = wave(t * 1.5 - i * 0.13), up = flap * 11, tip = up + wave(t * 1.5 - i * 0.13 - 0.18) * 5;
        for (const side of [-1, 1]) g.moveTo(x + 4, y).quadraticCurveTo(x + 3, y - up * 0.9 + side * 3, x - 5, y - tip + side * 9).quadraticCurveTo(x - 3, y - up * 0.4 + side * 3, x - 4, y).closePath().fill(side < 0 ? 0xe4dcec : 0xffffff).stroke({ color: INK, width: 0.9, join: "round" });
        g.moveTo(x + 13, y - 1).quadraticCurveTo(x + 3, y - 3.4, x - 9, y).quadraticCurveTo(x + 3, y + 3, x + 13, y - 1).fill(0xffffff).stroke({ color: INK, width: 0.9 });
      }
    });
  }
  /** The shadows of clouds, which wander over the roofs. */
  private clouds(): void {
    const shade = this.soft("#3b2763");
    for (const [from, y, w, h] of [[200, 560, 760, 330], [1250, 480, 620, 260]] as const) { const s = this.add(this.high, shade); s.width = w; s.height = h; s.alpha = 0.13; this.moving.push((t) => { s.position.set(((from + 420 + t * 15) % 2440) - 420, y); }); }
  }

  destroy(): void {
    if (this.closed) return;
    this.closed = true; this.observer.disconnect();
    // First whoever draws, then the pictures that were drawn
    closeSurface(this.app);
    for (const a of [...this.walkers.map((w) => w.actor), ...this.standing, ...this.pupils]) a.destroy();
    for (const t of this.textures) if (!t.destroyed) t.destroy(true);
  }
}
