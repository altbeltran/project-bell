import { Container, Graphics, Mesh, MeshGeometry, RenderTexture, Sprite } from "pixi.js";
import type { ActionDef } from "@bell/engine";
import type { Discipline } from "@bell/content";
import { keyOf } from "../fx/books.ts";
import { dice, polar, times } from "../fx/brush.ts";
import type { Tones } from "../fx/brush.ts";
import { clamp, lerp } from "../motion/bend.ts";
import type { Move } from "../motion/clips.ts";
import { INK } from "./effects.ts";
import { FORMS } from "./looks.ts";
import { ease, part } from "./moves.ts";
import type { Fate } from "./moves.ts";
import type { Actor, Stage } from "./stage.ts";
import { CLOSED, Strokes, blend, weight } from "./strokes.ts";

// The great jutsu, one for each discipline and in the colours of each element. The fight is over before any of this begins:
// it has said whether the blow lands, and for how much. Here it is only shown, and the number comes with the last blow.
//
// All four have the same beats: the place disappears and somebody gathers strength, their face and the name of the jutsu,
// many small blows, a moment in which nothing moves, and then one great blow. What happens in them is never the same.
// There is at most one white picture in each of them, because flickering light can make people ill.

const SLEEP = 0x07040f;

interface Lens { x: number; y: number; zoom: number }

export class Scene extends Strokes {
  readonly form: Discipline;
  /** What lies far behind: it hardly moves with the camera. */
  private readonly sky = new Container();
  private readonly disc = new Container();
  private readonly rush = new Graphics();
  /** The ground moves with everybody who stands on it. */
  private readonly floor = new Container();
  private readonly bars = new Graphics();
  private readonly horizon: number;
  /** Where speed comes from: the angle of the lines, how fast they are, and how strong. */
  wind = { turn: 0, speed: 1, alpha: 0 };
  private blown = 0;
  private lens: Lens;
  private shot = 0;
  private slipped = false;
  private readonly kept: Container[] = [];
  private readonly pictures: RenderTexture[] = [];
  private readonly every = new Set<(dt: number, time: number) => void>();
  private time = 0;
  private finish = (): void => {};
  /** When the place is back, and everybody in it. */
  private readonly finished = new Promise<void>((done) => { this.finish = done; });
  /** How high the black bars are. */
  private readonly tall: number;

  constructor(stage: Stage, a: Actor, t: Actor, def: ActionDef, form: Discipline, fate: Fate, brief: boolean) {
    super(stage, a, t, def, fate, brief); this.form = form;
    this.lens = { x: stage.wide / 2, y: stage.high / 2, zoom: 1 }; this.tall = stage.high * 0.085;
    this.horizon = Math.min(a.home.y, t.home.y) - 46 * this.s;
    this.paint();
  }

  // ───────────── The place where it happens ─────────────

  private paint(): void {
    const { stage: { wide: w, high: h, world, people, effects, over }, tones: c, form } = this, far = Math.hypot(w, h), g = new Graphics(), night = blend(SLEEP, c.ink, 0.45), low = blend(c.ink, form === "veil" ? c.deep : blend(c.deep, c.base, 0.3), form === "veil" ? 0.3 : 0.6), n = 9, top = -h, foot = this.horizon + h * 0.3;
    // Flat steps from the dark above to the glow on the horizon, as on every painted picture of the game
    g.rect(-w, top, w * 3, h * 4).fill(night);
    for (let i = 1; i <= n; i++) { const y = lerp(-h * 0.06, this.horizon, (i / n) ** 0.8); g.rect(-w, y, w * 3, foot - y).fill(blend(night, low, (i / n) ** 1.4)); }
    const roll = dice(form.length * 31 + 7), disc = new Graphics(), R = h * (form === "veil" ? 0.44 : form === "edge" ? 0.4 : 0.34), glow = (r: number, a: number, color: string | number) => disc.circle(0, 0, r).fill({ color, alpha: a });
    if (form === "edge") {
      // A sun that goes down in whatever burns in them
      glow(R * 1.5, 0.12, c.base); glow(R * 1.26, 0.16, c.base); glow(R, 1, c.deep); glow(R * 0.93, 1, blend(c.deep, c.base, 0.7)); glow(R * 0.8, 1, c.base);
      for (let i = 0; i < 9; i++) { const y = roll(-0.55, 0.75) * R, l = roll(0.5, 1.5) * R, x = roll(-0.7, 0.7) * R, t = roll(2, 6) * (h / 420); disc.poly([x - l, y, x - l * 0.3, y - t, x + l, y, x + l * 0.2, y + t]).fill(i % 3 ? blend(c.ink, c.deep, 0.35) : low); }
    } else if (form === "weaver") {
      // Stars, and a wheel of signs as large as the sky
      for (let i = 0; i < 70; i++) { const r = roll(0.5, 2.1) * (h / 420); g.circle(roll(-0.3, 1.3) * w, roll(-0.3, 0.6) * h, r).fill({ color: i % 4 ? 0xffffff : c.light, alpha: roll(0.35, 0.95) }); }
      glow(R * 1.5, 0.1, c.base); glow(R * 1.1, 0.12, c.base);
      for (const [r, t, a] of [[1.34, 5, 0.75], [1.24, 2, 0.6], [0.92, 3, 0.7], [0.5, 4, 0.8]] as const) disc.circle(0, 0, R * r).stroke({ width: t * (h / 420), color: c.light, alpha: a });
      for (let i = 0; i < 24; i++) { const q = (i / 24) * Math.PI * 2, [x, y] = polar(q, R * 1.24), [u, v] = polar(q, R * (i % 3 ? 1.16 : 0.92)); disc.moveTo(x, y).lineTo(u, v).stroke({ width: (i % 3 ? 2 : 4) * (h / 420), color: c.light, alpha: 0.65 }); }
      for (const turn of [0, Math.PI / 6]) disc.poly(times(3, (i) => polar(turn * 2 + (i / 3) * Math.PI * 2 - Math.PI / 2, R * 0.92)).flat()).stroke({ width: 3 * (h / 420), color: c.light, alpha: 0.6 });
    } else if (form === "veil") {
      glow(R * 1.5, 0.1, c.light); glow(R * 1.22, 0.14, c.light); glow(R, 1, blend("#fff6df", c.light, 0.28)); disc.circle(-R * 0.1, -R * 0.06, R * 0.86).fill({ color: 0xffffff, alpha: 0.4 });
      for (let i = 0; i < 8; i++) { const [x, y] = polar(roll(0, 6.28), roll(0.15, 0.72) * R); disc.ellipse(x, y, roll(0.06, 0.17) * R, roll(0.05, 0.13) * R).fill({ color: blend(c.light, c.deep, 0.35), alpha: 0.3 }); }
      for (let i = 0; i < 6; i++) { const y = roll(-0.35, 0.66) * R, x = roll(-1, 1) * R, l = roll(0.8, 1.6) * R, t = roll(4, 10) * (h / 420); disc.ellipse(x, y, l, t).fill({ color: blend(night, low, 0.5), alpha: 0.85 }); }
    } else {
      // Rays from behind the mountains, and the mountains
      for (let i = 0; i < 22; i++) { const q = (i / 22) * Math.PI * 2; disc.poly([0, 0, ...polar(q, far), ...polar(q + 0.13, far)]).fill({ color: c.base, alpha: i % 2 ? 0.22 : 0.13 }); }
      for (let i = 5; i > 0; i--) glow(R * 0.24 * i, 0.16, c.light);
      for (const [row, tall] of [[0, 0.36], [1, 0.22]] as const) { const points: number[] = [-w, foot]; for (let x = -w; x < w * 2; x += w * roll(0.06, 0.15)) points.push(x, this.horizon - h * tall * roll(0.25, 1)); g.poly([...points, w * 2, foot]).fill(blend(c.ink, c.deep, row ? 0.12 : 0.34)); }
    }
    disc.position.set(form === "weaver" ? w * 0.5 : w * 0.54, form === "veil" ? h * 0.36 : form === "weaver" ? h * 0.38 : this.horizon - R * (form === "edge" ? 0.42 : 0.1));
    for (let i = 0; i < 30; i++) { const y = (roll(-0.5, 0.5) ** 3 * 4 + roll(-0.5, 0.5)) * far, x = roll(0, 1) * far * 2, l = roll(0.2, 0.7) * far, t = roll(0.6, 2.6) * (h / 420); for (const more of [0, far * 2]) this.rush.poly([x + more - far * 2, y, x + more + l - far * 2, y - t, x + more + l - far * 2, y + t]).fill({ color: i % 3 ? 0xffffff : c.light, alpha: 0.55 }); }
    this.disc.addChild(disc); this.sky.addChild(g, this.disc, this.rush); this.rush.position.set(w / 2, h / 2); this.rush.alpha = 0;
    this.sky.pivot.set(w / 2, h / 2); this.sky.position.set(w / 2, h / 2); this.sky.alpha = 0;
    // ── The ground ──
    const ground = new Graphics(), y = this.horizon, dark = blend(SLEEP, c.ink, 0.7), lit = blend(c.ink, c.deep, 0.42), x = this.t.home.x, feet = this.t.home.y, k = this.s;
    ground.rect(-w * 2, y, w * 5, h * 3).fill(dark).rect(-w * 2, y, w * 5, 2.5 * k).fill({ color: c.light, alpha: 0.7 });
    if (form === "edge") for (let i = 0; i < 14; i++) { const at = y + (i + 0.6) ** 1.7 * 2.1 * k, l = lerp(1, 0.25, i / 14) * R * roll(0.7, 1.2); ground.ellipse(w * 0.54 + roll(-0.2, 0.2) * R, at, l, 1.3 * k + i * 0.16).fill({ color: c.base, alpha: 0.5 - i * 0.026 }); }
    else if (form === "weaver") { ground.ellipse(x, feet, 190 * k, 46 * k).fill({ color: c.deep, alpha: 0.35 }); for (const [r, t] of [[190, 4], [168, 1.6], [104, 2.4]] as const) ground.ellipse(x, feet, r * k, r * 0.245 * k).stroke({ width: t * k, color: c.light, alpha: 0.75 }); for (let i = 0; i < 20; i++) { const q = (i / 20) * Math.PI * 2, [u, v] = polar(q, 1); ground.moveTo(x + u * 168 * k, feet + v * 41 * k).lineTo(x + u * (i % 2 ? 150 : 104) * k, feet + v * (i % 2 ? 36.7 : 25.5) * k).stroke({ width: 2 * k, color: c.light, alpha: 0.6 }); } }
    else if (form === "veil") for (let i = 0; i < 20; i++) { const at = y + (i + 0.4) ** 1.6 * 1.9 * k; ground.ellipse(w * 0.54 + roll(-0.45, 0.45) * R * (1 + i * 0.05), at, R * roll(0.12, 0.5), 1.1 * k + i * 0.13).fill({ color: i % 3 ? c.light : 0xffffff, alpha: 0.42 - i * 0.014 }); }
    else for (let i = 0; i < 26; i++) { const px = roll(-0.4, 1.4) * w, py = y + roll(0.05, 1) ** 1.5 * h * 0.5, r = (12 + (py - y) * 0.34) * roll(0.7, 1.5); ground.poly([px - r, py, px - r * 0.4, py - r * 0.24, px + r * 0.7, py - r * 0.2, px + r, py + r * 0.05, px + r * 0.2, py + r * 0.28]).fill({ color: i % 2 ? lit : blend(dark, lit, 0.5), alpha: 0.8 }); }
    this.floor.addChild(ground); this.floor.zIndex = -1e5; this.floor.alpha = 0;
    world.addChildAt(this.sky, 1); people.addChild(this.floor); effects.addChild(this.air); over.addChild(this.bars);
  }

  /** Called by the stage for every picture. */
  frame(dt: number): void {
    this.time += dt;
    const { wide: w, high: h } = this.stage, { x, y, zoom } = this.lens, { form } = this;
    this.sky.scale.set(1 + (zoom - 1) * 0.3); this.sky.position.set(w / 2 + (w / 2 - x) * 0.16 * zoom, h / 2 + (h / 2 - y) * 0.3 * zoom);
    if (form === "weaver") this.disc.children[0]!.rotation += dt * 0.35; else if (form === "warden") this.disc.children[0]!.rotation += dt * 0.12;
    this.blown = (this.blown + dt * this.wind.speed * 1500) % (Math.hypot(w, h) * 2); this.rush.rotation = this.wind.turn; this.rush.pivot.x = this.blown - Math.hypot(w, h); this.rush.alpha += (this.wind.alpha - this.rush.alpha) * (1 - Math.exp(-dt * 14));
    for (const f of this.every) f(dt, this.time);
  }
  /** Runs in every picture until it is told to stop. */
  always(f: (dt: number, time: number) => void): () => void { this.every.add(f); return () => { this.every.delete(f); }; }

  // ───────────── Pieces ─────────────

  /** Turns the camera. Another shot takes over from wherever the last one has come to. */
  shoot(x: number, y: number, zoom: number, ms: number, how: (t: number) => number = ease.inOut): void {
    if (this.stage.calm) return;
    const mine = ++this.shot, from = { ...this.lens };
    void this.tween(ms, (k) => { if (mine !== this.shot) return; const q = how(k); this.look(lerp(from.x, x, q), lerp(from.y, y, q), lerp(from.zoom, zoom, q)); });
  }
  private look(x: number, y: number, zoom: number): void { this.lens = { x, y, zoom }; this.stage.point(x, y, zoom); }
  /** The camera goes back at once, so that the last blow, and its number, have room. */
  frameBlow(x: number): void { this.shot++; if (!this.stage.calm) this.look(lerp(x, this.stage.wide / 2, 0.4), this.stage.high * 0.52, 1.28); }
  /** A picture of somebody that stays sharp when the camera is close. */
  portray(a: Actor): { texture: RenderTexture; size: number } { const side = Math.min(1024, Math.ceil(a.figure.height * 1.5 * this.s * this.stage.sharpness * 1.45)); this.pictures.push(RenderTexture.create({ width: side, height: side })); return this.stage.print(a, this.pictures.at(-1)); }
  /** What only belongs to this scene, among the fighters. */
  keep<T extends Container>(g: T): T { this.kept.push(g); this.stage.people.addChild(g); return g; }
  /** Whoever is not hit is somewhere else when the last blow lands, and comes back when it is over. */
  slip(): void {
    const { stage, t, s, way } = this; if (this.fate === "hit") return;
    const from = t.figure.root.x, to = t.home.x + way * 118 * s; this.slipped = true; stage.sidestep(t); void this.tween(150, (k) => { t.figure.root.x = lerp(from, to, ease.out(k)); });
  }
  /** One single picture in black and white, before the great blow. */
  async freeze(): Promise<void> {
    const { stage, a, t } = this; if (stage.calm) return;
    const white = new Graphics().rect(-stage.wide, -stage.high, stage.wide * 3, stage.high * 3).fill(0xfffaf0), was = [a.figure.body.tint, t.figure.body.tint];
    white.zIndex = -10; stage.people.addChild(white); stage.people.sortChildren(); a.figure.body.tint = t.figure.body.tint = 0x1a0a1c;
    await stage.wait(62); white.destroy(); a.figure.body.tint = was[0]!; t.figure.body.tint = was[1]!; this.check();
  }
  /** The whole picture is cut in two, and the halves slide along the cut. */
  async split(turn: number, ms: number): Promise<void> {
    const { stage, tones: c } = this, { wide: w, high: h } = stage, m = this.middle(this.t), x = w / 2 + (m.x - this.lens.x) * this.lens.zoom, y = h / 2 + (m.y - this.lens.y) * this.lens.zoom, d = [Math.cos(turn), Math.sin(turn)] as const, far = Math.hypot(w, h);
    if (stage.calm) return;
    const shot = RenderTexture.create({ width: w, height: h, resolution: Math.min(1.5, stage.sharpness) }), all = new Container(); stage.picture(shot);
    const halves = ([1, -1] as const).map((side) => {
      const n = [-d[1] * side * far, d[0] * side * far] as const, points = [[x - d[0] * far, y - d[1] * far], [x + d[0] * far, y + d[1] * far], [x + d[0] * far + n[0], y + d[1] * far + n[1]], [x - d[0] * far + n[0], y - d[1] * far + n[1]]] as const;
      const geometry = new MeshGeometry({ positions: new Float32Array(points.flat()), uvs: new Float32Array(points.flatMap(([u, v]) => [u / w, v / h])), indices: new Uint32Array([0, 1, 2, 0, 2, 3]) });
      return { side, geometry, mesh: new Mesh({ geometry, texture: shot }) };
    });
    const line = new Graphics().poly([-1, 0, 0, -1, 1, 0, 0, 1]).fill(0xffffff), glow = new Graphics().poly([-1, 0, 0, -1, 1, 0, 0, 1]).fill(c.base); for (const g of [glow, line]) { g.position.set(x, y); g.rotation = turn; }
    all.addChild(new Graphics().rect(-w, -h, w * 3, h * 3).fill(blend(c.base, 0xffffff, 0.55)), ...halves.map((p) => p.mesh), glow, line); stage.over.addChild(all);
    await stage.tween(ms, (k) => { const away = ease.out(part(k, 0.12, 0.5)) * h * 0.085 + k * h * 0.03, gap = ease.out(part(k, 0.12, 0.5)) * h * 0.014; for (const { side, mesh } of halves) mesh.position.set(d[0] * away * side - d[1] * gap * side, d[1] * away * side + d[0] * gap * side); const on = ease.out(part(k, 0, 0.14)), off = 1 - ease.in(part(k, 0.1, 0.55)); line.scale.set(far * on, h * 0.014 * off); glow.scale.set(far * on, h * 0.034 * off); });
    all.destroy({ children: true }); for (const { geometry } of halves) geometry.destroy(true); shot.destroy(true); this.check();
  }

  // ───────────── Beginning and end ─────────────

  /** The place goes dark, everybody else disappears, and the camera goes to whoever acts. */
  async open(clip: Move, near: number): Promise<void> {
    const { stage, a, t, def, s } = this, others = stage.others([a, t]);
    stage.onNight(true); stage.aside(true); stage.hushed(true);
    a.charging = false; stage.settle(a); a.figure.animator.play(clip, { fade: 0.16 });
    a.figure.root.zIndex = Math.max(a.home.y, t.home.y) + 1;
    void this.tween(300, (k) => { const q = ease.out(k); this.sky.alpha = this.floor.alpha = q; for (const o of others) o.figure.root.alpha = 1 - q; this.close(this.tall * q); });
    const c = stage.centre(a); this.shoot(c.x + this.way * 16 * s, c.y - 8 * s, near, 460, ease.out);
    if (!stage.call(a, def, 0.12)) stage.cry(a, "gather", { delay: 0.12 });
    stage.heard(a, "unleash");
    stage.show(FORMS[this.form].gather, a, a, def.element ?? "none");
    this.draw(() => this.middle(a), 190 * s, 18, 760);
    for (let i = 0; i < (stage.calm ? 4 : 16); i++) stage.spark(a.home.x + (Math.random() - 0.5) * 120 * s, a.home.y, i % 3 ? this.color : 0xfff6e0, { vx: 0, vy: (-90 - Math.random() * 220) * s, gravity: 0, life: 0.6 + Math.random() * 0.6, size: (0.3 + Math.random() * 0.4) * s });
    await this.beat(this.brief ? 300 : 360);
    if (!this.brief) { await stage.cutIn(a, def.name, this.color, FORMS[this.form].name); this.check(); }
  }
  /** The black bars of a film, above and below. */
  private close(tall: number): void { const { wide: w, high: h } = this.stage; this.bars.clear().rect(-w, -h, w * 3, h + tall).fill(SLEEP).rect(-w, h - tall, w * 3, h * 2).fill(SLEEP); }

  /** The blow has landed. The number appears now, and the real place comes back behind it. */
  land(): void {
    const { stage, a, t } = this, others = stage.others([a, t]), from = { ...this.lens };
    this.raise(t, 0); t.figure.animator.rate = a.figure.animator.rate = 1; a.figure.root.alpha = t.figure.root.alpha = 1; this.face(a, this.way); this.wind.alpha = 0;
    const away = t.figure.root.x; if (this.slipped) void stage.wait(420).then(() => this.tween(240, (k) => { t.figure.root.x = lerp(away, t.home.x, ease.inOut(k)); })); else this.put(t, t.home.x);
    this.shot++; stage.hushed(false); stage.onNight(false);
    void stage.wait(260).then(() => { if (this.closed) return; stage.aside(false); return this.tween(460, (k) => {
      const q = ease.inOut(k); this.sky.alpha = this.floor.alpha = 1 - q; for (const o of others) o.figure.root.alpha = q; this.close(this.tall * (1 - q));
      if (!stage.calm) this.look(lerp(from.x, stage.wide / 2, q), lerp(from.y, stage.high / 2, q), lerp(from.zoom, 1, q));
    }); }).then(() => this.end());
    this.air.visible = false;
  }
  /** Everything is as it was before. In the middle of it, because the window has changed, everybody goes back to their place. */
  end(early = false): void {
    if (this.done) return; this.done = true; this.finish();
    const { stage, a, t } = this; this.every.clear();
    for (const g of [this.sky, this.floor, this.air, this.bars, ...this.kept]) if (!g.destroyed) g.destroy({ children: true });
    for (const p of this.pictures) p.destroy(true);
    if (stage.gone) return;
    for (const o of stage.others([a, t])) o.figure.root.alpha = 1;
    if (this.slipped) this.put(t, t.home.x);
    stage.point(stage.wide / 2, stage.high / 2, 1); stage.leaveScene(this);
    if (!early) return;
    stage.hushed(false); stage.onNight(false); stage.aside(false);
    for (const who of [a, t]) { const { root, animator } = who.figure; who.path = null; this.raise(who, 0); this.put(who, who.home.x); this.face(who, who.side === 0 ? 1 : -1); root.alpha = animator.rate = 1; root.zIndex = who.home.y; animator.play(animator.resting); }
  }
  /** Whoever did it comes down and gets ready to go home. Nobody acts before the place is back. */
  async leave(): Promise<void> {
    const { stage, a } = this, { animator } = a.figure, high = this.height(a);
    await stage.wait(260); if (stage.gone) return;
    if (!animator.clip.hold) await animator.until();
    if (!stage.gone && a.figure.root.x === a.home.x && !a.down) animator.play(animator.resting, { fade: 0.28 });
    if (high > 1) { await this.tween(300, (k) => this.raise(a, high * (1 - ease.in(k)))); if (stage.gone) return; this.raise(a, 0); stage.dust(a, 1); }
    await this.finished;
  }
}

// ───────────── Weapon Arts: nobody sees them, only the cuts ─────────────

async function edge(c: Scene): Promise<void> {
  const { stage, a, t, s, way, brief } = c, { animator, root } = a.figure, foe = c.middle(t), count = stage.calm ? 4 : brief ? 6 : 11, scars = new Graphics(), blade = a.figure.reach("strike") > 0 ? "blade" : "blunt";
  await c.open("iai", 2);
  // Gone. What is left is a line to the foe
  stage.heard(a, "leap"); stage.moment(a, c.def, "attack"); stage.afterimages(a, t.home.x, t.home.y, [0.04, 0.2, 0.4, 0.62, 0.84]); stage.dust(a, 1.3);
  c.slash((c.middle(a).x + foe.x) / 2, foe.y + 10 * s, Math.atan2(foe.y - c.middle(a).y, foe.x - c.middle(a).x), Math.abs(foe.x - a.home.x) * 1.25, 9 * s, 240); root.alpha = 0;
  c.wind = { turn: way > 0 ? Math.PI : 0, speed: 1.5, alpha: 0.5 }; c.shoot(foe.x, foe.y, 1.75, 200, ease.out);
  await c.beat(170);
  c.air.addChild(scars);
  const turns = [-0.5, 0.52, -1.15, 0.12, 1.25, -0.3, 0.85, -0.85, 0.28, -1.45, 0.62];
  for (let i = 0; i < count; i++) {
    const q = turns[i % turns.length]!, side = i % 2 ? 1 : -1, x = foe.x + (Math.random() - 0.5) * 70 * s, y = foe.y + (Math.random() - 0.5) * 120 * s, high = i % 3 === 1 ? 78 * s : 0;
    // For a moment they are seen on the other side of every cut
    c.put(a, foe.x + side * way * (96 + Math.random() * 40) * s, t.home.y + 3); c.face(a, -side * way); c.raise(a, high); animator.play("strike", { fade: 0, from: animator.move("strike").marks!.find((m) => m.mark === "impact")!.t - 0.02, rate: 0.8 }); root.alpha = 0.92;
    c.slash(x, y, q + (i % 2 ? Math.PI : 0), (400 + Math.random() * 260 + i * 22) * s, (11 + i * 0.7) * s, 270);
    scars.moveTo(x - Math.cos(q) * 78 * s, y - Math.sin(q) * 78 * s).lineTo(x + Math.cos(q) * 78 * s, y + Math.sin(q) * 78 * s).stroke({ width: 2.4 * s, color: i % 3 ? c.tones.light : 0xffffff, cap: "round" });
    stage.heard(t, "swing", blade, i % 4 === 0); c.graze(i, x, y, blade);
    const gap = lerp(118, 52, i / count); await c.beat(gap * 0.62); root.alpha = 0.12; await c.beat(gap * 0.38);
  }
  // It is over. They kneel behind the foe, and the foe has not noticed yet
  c.put(a, foe.x + way * 138 * s, t.home.y + 4); c.face(a, way); c.raise(a, 0); root.alpha = 1; root.zIndex = t.home.y + 5; animator.play("aftercut", { fade: 0 }); stage.dust(a, 1);
  c.wind.alpha = 0; t.figure.animator.rate = 0.06; c.shoot(foe.x + way * 58 * s, foe.y + 8 * s, 2.15, 420, ease.out);
  await c.beat(brief ? 220 : 430);
  stage.heard(a, "sheathe"); c.glint(c.middle(a).x + way * 84 * s, c.middle(a).y + 34 * s, 46 * s);
  await c.beat(130);
  stage.heard(null, "finalToll", "edge"); t.figure.animator.rate = 1; stage.shake(12);
  const cut = c.split(-0.42, brief ? 260 : 460); c.slip(); c.frameBlow(foe.x); await cut;
  await c.freeze();
  c.blast(foe.x, foe.y, 120 * s, 560); c.slash(foe.x, foe.y, -0.42, 1500 * s, 40 * s, 460, stage.effects); c.ring(foe.x, t.home.y, 300 * s, 520);
  await c.beat(70);
}

// ───────────── Ninjutsu: the sky does it for them ─────────────

async function weaver(c: Scene): Promise<void> {
  const { stage, a, t, s, way, brief, tones, def } = c, { animator } = a.figure, { wide: w, high: h } = stage, foe = c.middle(t), tone = def.element ?? "none", count = stage.calm ? 3 : brief ? 6 : 15;
  void c.tween(620, (k) => c.raise(a, 64 * s * ease.inOut(k)));
  await c.open("hover", 1.85);
  // Seals open behind them, one after the other
  const seats = times(5, (i) => { const q = -Math.PI * (0.08 + 0.21 * i); return [Math.cos(q) * 142 + 8, Math.sin(q) * 112 - 34] as const; });
  c.shoot(lerp(a.home.x, t.home.x, 0.46), lerp(c.middle(a).y, foe.y, 0.5) - 20 * s, 1.14, 620);
  for (const [i, [x, y]] of seats.entries()) { c.later(i * 55 + 1, () => c.sigil(() => { const m = c.middle(a); return { x: m.x + x * way * s, y: m.y + y * s }; }, 43 * s, brief ? 900 : 1650 - i * 55)); c.later(i * 55, () => stage.heard(a, "sign", a.elements[0] ?? "storm", i)); }
  await c.beat(brief ? 260 : 400);
  c.wind = { turn: way > 0 ? Math.PI : 0, speed: 1, alpha: 0.28 };
  for (let i = 0; i < count; i++) {
    const [x, y] = seats[(i * 2) % 5]!, to = [(Math.random() - 0.5) * 50 + (c.fate === "hit" ? 0 : i % 2 ? 84 : -84), (Math.random() - 0.5) * 110] as const;
    stage.show([{ book: "orb", at: "me", x: x * 1.17, y: y * 1.17 - c.height(a) / (s * 0.854), to: ["foe", to[0], to[1]], arc: 70 - (i % 3) * 70, ms: 230, size: [0.6, 1.05], aim: true }], a, t, tone); if (i % 2 === 0) stage.heard(a, "flight", def.element, false);
    c.later(220, () => { const p = { x: foe.x + to[0] * s * way, y: foe.y + to[1] * s }; stage.show([{ book: "burst", at: "foe", x: to[0], y: to[1], size: 0.6, layer: "back", more: i % 2 === 1 }], a, t, tone); c.graze(i, p.x, p.y, "paper"); });
    await c.beat(lerp(96, 44, i / count));
  }
  // And then everything that is left becomes one thing
  animator.play("hurl", { fade: 0.18 });
  const R = h * 0.25, at = { x: lerp(a.home.x, t.home.x, 0.6), y: h * 0.2 }, orb = globe(tones, R); orb.view.position.set(at.x, at.y); orb.view.scale.set(0.02); c.air.addChild(orb.view);
  c.shoot(w / 2, h / 2, 1.02, 520); c.draw(() => orb.view.position, h * 0.62, 34, 620); stage.heard(a, "unleash"); stage.moment(a, def, "charge"); c.wind = { turn: Math.PI / 2, speed: 0.8, alpha: 0.3 };
  const spin = c.always((dt) => orb.turn(dt)), release = animator.move("hurl").marks![0]!.t * 1000;
  void c.tween(release - 60, (k) => { orb.view.scale.set(ease.out(k) * (1 + 0.03 * Math.sin(k * 40))); });
  await c.beat(release);
  stage.moment(a, def, "attack"); stage.cry(a, "mighty", { gain: 1.1 }); c.wind = { turn: Math.PI / 2 + way * 0.5, speed: 2.6, alpha: 0.75 };
  c.later(90, () => c.slip());
  await c.tween(230, (k) => { const q = ease.in(k) * 0.9 + k * 0.1; orb.view.position.set(lerp(at.x, foe.x, q), lerp(at.y, t.home.y - R * 0.55, q)); }); c.check();
  spin(); orb.view.visible = false; stage.heard(null, "finalToll", "weaver"); stage.shake(26); c.frameBlow(foe.x);
  await c.freeze();
  c.pillar(foe.x, t.home.y, h * 0.5, 760); c.blast(foe.x, t.home.y - 50 * s, h * 0.36, 820); c.ring(foe.x, t.home.y, w * 0.55, 620); c.ring(foe.x, t.home.y, w * 0.34, 460);
  await c.beat(70);
}

/** A ball of pure element: flat rings of light that turn against each other. */
function globe(c: Tones, r: number): { view: Container; turn(dt: number): void } {
  const view = new Container(), swirl = [1, -1].map((d, n) => { const g = new Graphics(); for (let i = 0; i < 5; i++) { const q = (i / 5) * Math.PI * 2, a = r * (0.92 - n * 0.3), b = r * (0.6 - n * 0.3); g.poly([...times(9, (j) => polar(q + d * j * 0.13, lerp(a, b, j / 8))), ...times(9, (j) => polar(q + d * (8 - j) * 0.13 + 0.16 * Math.sin(((8 - j) / 8) * Math.PI), lerp(a, b, (8 - j) / 8)))].flat()).fill({ color: n ? 0xffffff : c.light, alpha: 0.9 }); } return g; });
  const ball = new Graphics(); for (const [k, color, alpha] of [[1.5, c.base, 0.14], [1.28, c.base, 0.22], [1.07, c.ink, 1], [1, c.deep, 1], [0.86, c.base, 1], [0.44, c.light, 1], [0.3, c.core, 1]] as const) ball.circle(0, 0, r * k).fill({ color, alpha });
  view.addChild(ball, ...swirl);
  return { view, turn: (dt) => { swirl[0]!.rotation += dt * 5; swirl[1]!.rotation -= dt * 8; } };
}

// ───────────── Genjutsu: which of them is real? ─────────────

async function veil(c: Scene): Promise<void> {
  const { stage, a, t, s, way, brief, def } = c, { animator, root } = a.figure, foe = c.middle(t), tone = def.element ?? "none", many = stage.calm ? 3 : brief ? 4 : 6, roll = dice(77);
  await c.open("snap", 1.95);
  // They come apart into petals, and there are suddenly many
  const sheet = stage.books.get(keyOf("petal", tone)), inner = new Container(), outer = new Container(); c.keep(inner).zIndex = t.home.y - 2; c.air.addChild(outer);
  const petals = sheet ? times(stage.calm ? 14 : brief ? 34 : 58, (i) => { const p = new Sprite(sheet.frames[i % sheet.frames.length]!); p.anchor.set(0.5); p.alpha = 0; outer.addChild(p); return { p, q: roll(0, 6.28), up: roll(-1, 1), far: roll(0.75, 1.25), fast: roll(2.4, 4.6), turn: roll(0, 6.28), size: roll(0.5, 1) * s / sheet.density, late: roll(0, 0.4) }; }) : [];
  /** How far they are from the foe, and how many can be seen. */
  const storm = { r: 190, seen: 0, fast: 0.5, out: 0 };
  c.always((dt) => { for (const o of petals) { o.q += dt * o.fast * storm.fast; o.turn += dt * 3; const r = storm.r * o.far * s * (1 + storm.out), deep = Math.sin(o.q), side = deep > 0 ? outer : inner; if (o.p.parent !== side && !side.destroyed) side.addChild(o.p); o.p.position.set(foe.x + Math.cos(o.q) * r, foe.y + o.up * r * 0.62 + deep * r * 0.24); o.p.rotation = o.turn; o.p.scale.set(o.size * (0.8 + 0.3 * deep)); o.p.alpha = clamp((storm.seen - o.late) * 3, 0, 1); } });
  stage.show([{ book: "mist", at: "me.feet", size: 1 }], a, a, tone); stage.heard(a, "dodge"); stage.moment(a, def, "attack");
  a.figure.seek("snap", 0.5); const print = c.portray(a); root.alpha = 0; stage.dust(a, 0.8);
  c.shoot(foe.x, foe.y - 6 * s, 1.42, 420); void c.tween(700, (k) => { storm.seen = k; });
  const seats = ([[-176, 24], [176, 20], [-112, -24], [250, -6], [-256, -2], [112, -26]] as const).slice(0, many).map(([x, y]) => ({ x: foe.x + x * s, y: t.home.y + y * s, side: x < 0 ? 1 : -1 }));
  const ghosts = seats.map(({ x, y, side }, i) => { const g = new Sprite(print.texture), k = a.home.scale * print.size / print.texture.width; g.anchor.set(0.5, 0.85); g.scale.set(k * side, k); g.position.set(x, y); g.tint = blend(0xffffff, c.tones.light, 0.55); g.alpha = 0; g.zIndex = y; c.keep(g); c.later(i * 50, () => void c.tween(160, (q) => { if (!g.destroyed) g.alpha = 0.85 * q; })); return g; });
  await c.beat(260 + many * 46);
  // One after the other they dance through the foe
  c.wind = { turn: 0, speed: 0.7, alpha: 0.22 }; storm.fast = 1;
  for (const [i, { x, y, side }] of seats.entries()) {
    const to = foe.x - (x - foe.x) * 1.05, high = i % 2 ? 46 * s : 0; ghosts[i]!.destroy();
    c.put(a, x, y); c.face(a, side); root.alpha = 1; root.zIndex = t.home.y + (i % 2 ? 6 : -1); animator.play("strike", { fade: 0, from: 0.24, rate: 1.5 }); stage.heard(t, "swing", "paper", false);
    c.slash(foe.x, foe.y + (i % 3 - 1) * 30 * s, (side > 0 ? 0 : Math.PI) + (i % 2 ? -0.35 : 0.3), 380 * s, 15 * s, 300);
    c.later(62, () => c.graze(i, foe.x, foe.y + (i % 3 - 1) * 26 * s, "paper"));
    await c.tween(124, (k) => { root.x = lerp(x, to, ease.inOut(k)); c.raise(a, high * Math.sin(k * Math.PI)); root.alpha = k < 0.8 ? 1 : 1 - (k - 0.8) * 4; }); c.check();
  }
  // The storm closes around the foe. In front of it stands the one who has done nothing at all
  c.raise(a, 0); c.put(a, foe.x - way * 152 * s, t.home.y + 8); c.face(a, way); root.alpha = 1; root.zIndex = t.home.y + 9; animator.play("snap", { fade: 0 });
  c.wind.alpha = 0; c.shoot(foe.x - way * 62 * s, foe.y, 1.95, 560, ease.out); stage.heard(null, "sheathe"); void c.tween(560, (k) => { storm.r = lerp(190, 74, ease.inOut(k)); storm.fast = 1 + 2.4 * k; });
  const held = animator.move("snap").marks![0]!.t * 1000; await c.beat(held - 130); t.figure.animator.rate = 0.1; storm.fast = 0.12;
  await c.beat(130);
  // And there is the snap
  t.figure.animator.rate = 1; stage.heard(null, "finalToll", "veil"); stage.shake(14); c.slip();
  void c.tween(520, (k) => { storm.out = ease.out(k) * 5; storm.fast = 1; storm.seen = 1.4 - ease.in(k) * 1.4; }); c.frameBlow(foe.x);
  await c.freeze();
  c.blast(foe.x, foe.y, 150 * s, 640); for (const [i, q] of [0.5, -0.6, 1.5, -1.4].entries()) c.slash(foe.x, foe.y, q, (520 - i * 50) * s, (20 - i * 2) * s, 420 + i * 40, stage.effects); c.ring(foe.x, t.home.y, 300 * s, 520);
  await c.beat(70);
}

// ───────────── Taijutsu: up, and down again ─────────────

async function warden(c: Scene): Promise<void> {
  const { stage, a, t, s, way, brief, def, tones } = c, { animator, root } = a.figure, foe = c.middle(t), flies = weight(t), count = stage.calm ? 4 : brief ? 7 : 14, hits = c.fate === "hit";
  // The ground does not hold up
  const rocks = times(stage.calm ? 0 : 12, (i) => { const g = new Graphics(), r = (6 + (i * 7) % 13) * s, roll = dice(i + 5); g.poly(times(7, (j) => polar((j / 7) * Math.PI * 2, r * roll(0.7, 1.15))).flat()).fill(blend(tones.ink, tones.deep, 0.6)).stroke({ width: 2.4 * s, color: INK, join: "round" }); g.position.set(a.home.x + (i - 5.5) * 22 * s, a.home.y + ((i * 5) % 9 - 4) * 3 * s); c.air.addChild(g); return { g, v: 60 + (i * 37) % 90 }; });
  const lift = c.always((dt) => { for (const { g, v } of rocks) { g.y -= v * s * dt; g.rotation += dt * (v % 2 ? 2 : -2); } });
  stage.shake(10);
  await c.open("charge", 1.9);
  lift(); for (const { g } of rocks) { stage.spark(g.x, g.y, 0xb89868, { vx: (Math.random() - 0.5) * 120, vy: 40, gravity: 900, life: 0.6, size: 0.5 * s }, "rock"); g.destroy(); }
  const reach = (t.figure.height > 240 ? 142 : 104) * s, x = foe.x - way * reach;
  stage.heard(a, "leap"); stage.moment(a, def, "attack"); stage.dust(a, 1.6); c.wind = { turn: way > 0 ? Math.PI : 0, speed: 2, alpha: 0.6 }; stage.afterimages(a, x, t.home.y + 3); stage.leapTo(a, "dash", x, t.home.y + 3, { fade: 0.06, from: 0.05, rate: 1.5 }); c.shoot(foe.x - way * 46 * s, foe.y, 2.05, 230, ease.out);
  await animator.until("land"); c.check();
  root.zIndex = t.home.y + 4; c.put(a, x, t.home.y + 3); animator.play("barrage", { fade: 0.04 }); stage.cry(a, "mighty"); c.shoot(foe.x - way * 30 * s, foe.y, 2.4, count * 62, (k) => k);
  for (let i = 0; i < count; i++) {
    const px = foe.x - way * (6 + Math.random() * 26) * s, py = foe.y + (Math.random() - 0.62) * 96 * s, y = c.middle(a).y - 22 * s, turn = Math.atan2(py - y, px - a.figure.root.x);
    c.slash((px + root.x) / 2 + way * 10 * s, (py + y) / 2, turn, Math.hypot(px - root.x, py - y) * 1.15, 15 * s, 130); c.graze(i, px, py, "blunt");
    // Each of them pushes the foe a little further back
    if (hits) { const back = way * 1.6 * flies * s; t.figure.root.x += back; root.x += back; t.was += back; a.was += back; }
    await c.beat(lerp(78, 46, i / count));
  }
  // Up
  animator.play("uppercut", { fade: 0.06, rate: 1.15 }); await animator.until("impact"); c.check();
  const spot = t.figure.root.x, high = (stage.calm ? 96 : 250) * s * flies; if (hits) stage.heard(t, "hit", "blunt", null, true, false); else stage.heard(t, "swing", "blunt", true); stage.shake(12); c.slash(spot - way * 14 * s, foe.y - 60 * s, -Math.PI / 2 + way * 0.14, 420 * s, 26 * s, 320); c.ring(spot, t.home.y, 170 * s, 380); c.wind = { turn: -Math.PI / 2, speed: 2.4, alpha: 0.8 };
  if (hits) { stage.cry(t, "agony"); t.figure.animator.play("person" in t.look ? "tossed" : "hit-heavy", { fade: 0.04, rate: "person" in t.look ? 1 : 0.5 }); } else { stage.sidestep(t); }
  c.shoot(spot, foe.y - high * 0.86, 1.5, 300, ease.out);
  await c.tween(300, (k) => { if (hits) c.raise(t, high * ease.out(k)); }); c.check();
  // After them, and above them
  animator.play("special", { fade: 0.05, from: 0.6, rate: 0.62 }); stage.heard(a, "leap"); stage.dust(a, 1.3);
  await c.tween(190, (k) => { const q = ease.out(k); root.x = lerp(x, spot - way * 74 * s, q); c.raise(a, (high + 20 * s) * q); if (hits) c.raise(t, high + 8 * s * k); }); a.was = root.x; c.check();
  c.wind.speed = 0.15; c.wind.alpha = 0.35; animator.rate = 0.12;
  await c.tween(brief ? 90 : 170, (k) => { if (hits) c.raise(t, high + 8 * s * (1 - k)); }); c.check();
  // Down
  animator.rate = 1; animator.play("special", { fade: 0.05, from: 0.8, rate: 0.9 }); c.wind = { turn: Math.PI / 2, speed: 3, alpha: 0.85 }; stage.heard(t, "swing", "blunt", true); c.shoot(spot, foe.y + 10 * s, 1.34, 150, ease.in);
  c.slip();
  await c.tween(150, (k) => { const q = ease.in(k); c.raise(a, (high + 20 * s) * (1 - q)); if (hits) c.raise(t, high * (1 - q)); }); c.check();
  stage.heard(null, "finalToll", "warden"); stage.shake(30); c.frameBlow(spot);
  await c.freeze();
  c.pillar(spot, t.home.y, 150 * s, 420); c.blast(spot, t.home.y - 20 * s, 165 * s * Math.sqrt(1 / flies), 660); stage.show([{ book: "cracks", at: "foe.feet", size: 2.1, layer: "ground" }], a, t, def.element ?? "none"); c.ring(spot, t.home.y, 420 * s, 620); c.ring(spot, t.home.y, 260 * s, 420); stage.debris({ x: spot, y: t.home.y - 20 * s, feet: t.home.y, s }, "stone", 20, 520);
  await c.beat(70);
}

const PLAYS: Record<Discipline, (c: Scene) => Promise<void>> = { edge, weaver, veil, warden };

/** Shows the great jutsu until its last blow. Resolves in the moment in which the number appears. */
export async function playUltimate(c: Scene): Promise<void> {
  try { await PLAYS[c.form](c); c.land(); } catch (e) { if (e !== CLOSED) { c.end(true); throw e; } }
}
