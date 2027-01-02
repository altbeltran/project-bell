import { Container, Graphics, Sprite } from "pixi.js";
import type { ActionDef } from "@bell/engine";
import type { Body } from "../art/cast.ts";
import type { Edge } from "../audio/sounds.ts";
import { dice, times } from "../fx/brush.ts";
import { clamp, lerp } from "../motion/bend.ts";
import type { Play as How } from "../motion/animator.ts";
import type { Move } from "../motion/clips.ts";
import type { Mark } from "../motion/pose.ts";
import { lookOf, toneOf } from "./looks.ts";
import { GREAT, ease, part, wayOf } from "./moves.ts";
import type { Fate } from "./moves.ts";
import type { Actor, Stage } from "./stage.ts";
import { CLOSED, Strokes, blend, hang, star, weight } from "./strokes.ts";

// How people carry out their jutsu. Each has a movement, a way and an idea of its own: one blows a kiss of fire, another
// pulls the sea out from behind the foe. The fight has been decided before any of it begins. What is seen here ends in the
// moment in which the blow lands, and then the number appears (stage.ts). `looks.ts` still says what the blow itself leaves.
//
// Small blows on the way never have a number, and whoever gets out of the way is never seen to be hit by one.
// Whatever leaves the ground or its place here also comes back: `leave` sees to that.

/** What is said and shouted. The stage knows who speaks at the moment. */
export interface Voice { call(): void; shout(gain?: number): void }

export class Skill extends Strokes {
  readonly heavy: boolean;
  readonly edge: Edge;
  /** How whoever struck gets home again. Somebody who never left stays where they are. */
  homeward: "leap" | "flicker" | null = null;
  /** How far the blow moves the foe: away if it is positive, and how high it throws them. */
  shove = 0;
  hop = 0;
  private readonly voice: Voice;
  private readonly night = new Graphics();
  private dodged = false;
  private named = false;

  constructor(stage: Stage, a: Actor, t: Actor, def: ActionDef, fate: Fate, brief: boolean, edge: Edge, voice: Voice) {
    super(stage, a, t, def, fate, brief); this.heavy = def.power >= GREAT; this.edge = edge; this.voice = voice;
    this.night.rect(-60, -60, stage.wide + 120, stage.high + 120).fill(blend(0x07040f, this.tones.ink, 0.5)); this.night.alpha = 0; this.night.zIndex = -1e4;
    stage.people.addChild(this.night); stage.effects.addChild(this.air); stage.skills.add(this);
  }
  get hits(): boolean { return this.fate === "hit"; }

  // ───────────── What all of them do ─────────────

  /** The movement begins, and whoever makes it says what it is. */
  begin(clip: Move, how: How = {}, loud = true): void {
    const { stage, a, def } = this; a.charging = false; stage.settle(a); a.figure.light(this.color);
    a.figure.animator.play(clip, { fade: 0.08, ...how, rate: (how.rate ?? 1) * (this.brief ? 1.15 : 1) });
    if (loud) stage.heard(a, "seal", def.element); stage.moment(a, def, "charge"); this.say();
  }
  /** Says what it is, once. */
  say(): void { if (this.named) return; this.named = true; this.voice.call(); }
  shout(): void { this.voice.shout(); }
  async until(mark: Mark | number): Promise<void> { await this.a.figure.animator.until(mark); this.check(); }
  /** It leaves the hand. */
  loose(gain = 1): void { const { stage, a, def } = this; if (!stage.moment(a, def, "attack")) stage.heard(a, "flight", def.element, this.heavy); this.voice.shout(gain); }
  /** The weapon is heard just before it arrives. */
  swing(quiet = false): void { const { stage, t, def } = this; if (!stage.moment(t, def, "attack")) stage.heard(t, "swing", this.edge, this.heavy); if (!quiet) this.voice.shout(); }
  /** Whoever sees it coming is on the way out of it before the first blow arrives. */
  dodge(): void { if (this.fate !== "evade" || this.dodged) return; this.dodged = true; this.stage.sidestep(this.t); }
  override graze(n: number, x: number, y: number, edge: "blade" | "blunt" | "paper" = this.edge === "blunt" ? "blunt" : "blade"): void { if (this.hits) super.graze(n, x, y, edge); else if (n % 2 === 0) this.stage.heard(this.t, "swing", edge, false); }
  /** The same for somebody who hangs in the air: they stay there instead of stumbling. */
  held(n: number, x: number, y: number): void { const { stage, t } = this; if (!this.hits) { this.graze(n, x, y); return; } stage.heard(t, "hit", "blade", null, false, false); stage.redden(t); this.pop(x, y, (30 + (n % 3) * 9) * t.home.scale); stage.burst(x, y, this.color, 3, 260); stage.shake(3.5); if (n === 0) stage.cry(t, "hurt", { gain: 0.7 }); }
  /** The light goes down around those two. */
  dusk(deep: number, ms = 170): void { const from = this.night.alpha; void this.stage.tween(ms, (k) => { if (!this.night.destroyed) this.night.alpha = lerp(from, deep, k); }); }
  /** Moves in on somebody. */
  cam(who: Actor, zoom: number, seconds = 0.9): void { const m = this.middle(who); this.stage.focus(m.x, m.y, zoom, seconds); }
  /** Where somebody has to stand so that the weapon reaches the foe. */
  beside(more = 0): number { const { a, t, s, way } = this, broad = "creature" in t.look && t.look.creature === "kiln-mother" ? 76 : 0; return t.home.x - way * ((a.figure.reach("strike") + more) * s + broad * t.home.scale); }
  /** Closes the distance in one step. The arm is drawn back while the feet still fly, so running up and striking are one movement. */
  async approach(clip: Move, from: number, more = 0, rate = 1): Promise<void> {
    const { stage, a, t, def } = this, { animator, root } = a.figure, x = this.beside(more), y = t.home.y + 3;
    a.charging = false; stage.settle(a); this.homeward = "leap"; if (def.kind !== "strike") a.figure.light(this.color);
    stage.leapTo(a, "dash", x, y, { fade: 0.08, rate: 1.1 }, clip); await this.until("leap");
    stage.heard(a, this.heavy ? "leap" : "step"); stage.moment(a, def, "charge"); this.say(); root.zIndex = y + 1;
    stage.streak(a, x, y, this.color); stage.afterimages(a, x, y); stage.dust(a, 0.9);
    await this.until(a.path ? lerp(a.path.leap, a.path.land, 0.68) : "land"); this.dodge();
    animator.play(clip, { fade: 0.11, from, rate: rate * (this.brief ? 1.1 : 1) });
  }
  /** A place on the blade, from the guard (0) to the point (1), or the hand of somebody who has none. */
  tip(k: number): { x: number; y: number } { const { a } = this, line = a.figure.blade(), { root } = a.figure; if (!line) return this.hand(); const [[x1, y1], [x2, y2]] = line; return { x: root.x + lerp(x1, x2, k) * root.scale.x, y: root.y + lerp(y1, y2, k) * root.scale.y - a.high }; }
  /** Where the foe is, or where whoever cannot see believes them to be. */
  goal(): { x: number; y: number } { const p = this.middle(this.t); return this.fate === "miss" ? { x: p.x + this.way * 130 * this.s, y: p.y } : p; }
  /** What the book of looks has for this jutsu. */
  show(what: "cast" | "travel" | "self"): void { const { stage, a, t, def } = this; const aside = (at: string, x = 0) => (this.fate === "miss" && at.startsWith("foe") ? x + 130 : x); stage.show((lookOf(def)[what] ?? []).map((c) => ({ ...c, x: aside(c.at, c.x), ...(c.to && { to: [c.to[0], aside(c.to[0], c.to[1]), c.to[2] ?? 0] as const }) })), a, t, toneOf(def)); }
  /** A dark place on the ground, where something will come down. */
  shadow(x: number, y: number, far: number, ms: number): void { const g = new Graphics().ellipse(0, 0, 100, 27).fill(0x07050f); g.position.set(x, y); g.zIndex = -0.5; this.stage.people.addChild(g); void this.once(g, ms, (k) => { g.scale.set((far / 100) * ease.out(k)); g.alpha = 0.5 * k; }); }
  /** A hoop of air that flies on, seen from the side. */
  hoop(x: number, y: number, r: number, far: number, ms: number): void {
    const g = new Graphics(), { tones: c, way } = this; for (const [w, color] of [[15, c.ink], [10, c.base], [4.500, 0xffffff]] as const) g.ellipse(0, 0, 30, 100).stroke({ width: w, color }); g.position.set(x, y); this.stage.effects.addChild(g);
    void this.once(g, ms, (k) => { g.x = x + way * far * ease.out(k); g.scale.set((r / 100) * (0.5 + 0.8 * ease.out(k))); g.alpha = 1 - ease.in(part(k, 0.25)); });
  }
  /** Pictures of whoever acts, which go where `at` says. */
  ghosts(n: number, ms: number, at: (i: number, k: number) => { x: number; y: number; deep: number; alpha: number; way: number }): void {
    const { stage, a } = this; if (stage.calm) n = Math.min(n, 3); const { texture, size } = stage.print(a), k0 = (a.home.scale * size) / texture.width, all = times(n, () => { const g = new Sprite(texture); g.anchor.set(0.5, 0.85); g.tint = blend(0xffffff, this.tones.light, 0.5); stage.people.addChild(g); return g; }), box = new Container(); this.air.addChild(box);
    void this.once(box, ms, (k) => { for (const [i, g] of all.entries()) { if (g.destroyed) continue; const p = at(i, k); g.position.set(p.x, p.y); g.scale.set(k0 * p.way, k0); g.zIndex = this.t.home.y + p.deep * 20; g.alpha = p.alpha; } }).then(() => { for (const g of all) if (!g.destroyed) g.destroy(); });
  }
  /** Turns on the spot, as a dancer does. An even number of times, so that they look at the foe again. */
  async pirouette(often: number, each: number): Promise<void> { const { a } = this, way = Math.sign(a.figure.root.scale.x); for (let i = 1; i <= often; i++) { this.face(a, i % 2 ? -way : way); await this.beat(each); } }
  /** Lifts the foe off the ground. */
  lift(high: number, ms: number): void { if (!this.hits) return; const { t } = this, from = this.height(t), to = high * weight(t) * this.s; t.figure.animator.play("person" in t.look ? "tossed" : "hit-heavy", { fade: 0.06, rate: "person" in t.look ? 1 : 0.5 }); void this.tween(ms, (k) => this.raise(t, lerp(from, to, ease.out(k)))); }

  // ───────────── Afterwards ─────────────

  /** The blow has landed, and the number is there. Everybody gets back to where they belong, while the fight goes on. */
  leave(): void {
    const { stage, a, t } = this; a.figure.animator.rate = t.figure.animator.rate = 1;
    const foe = a !== t && (t.high > 0 || (this.hits && (this.shove || this.hop))) ? (t.settled = this.settleFoe().finally(() => { t.settled = null; })) : null;
    const home = (a.returning ??= this.goHome().finally(() => { a.returning = null; }));
    void stage.wait(this.heavy ? 320 : 210).then(() => { this.dusk(0, 300); a.figure.light(null); });
    void Promise.all([foe, home, stage.wait(1100)]).then(() => this.end());
  }
  private async settleFoe(): Promise<void> {
    const { stage, t, s, way } = this, { root, animator } = t.figure, high = t.high, hop = this.hits ? this.hop * weight(t) * s : 0, x = root.x, to = x + way * this.shove * weight(t) * s, far = this.hits && Math.abs(this.shove) > 0;
    // In the next picture the number is there, and with it whatever the blow does to the body
    if (hop) await stage.tween(150, (k) => this.raise(t, lerp(high, high + hop, ease.out(k))));
    await Promise.all([t.high > 0 ? stage.tween(190, (k) => { if (!this.closed) this.raise(t, lerp(high + hop, 0, ease.in(k))); }) : null, far ? stage.tween(260, (k) => { if (!this.closed) { root.x = lerp(x, to, ease.out(k)); t.was = root.x; } }) : null]);
    if (stage.gone || this.done) return; this.raise(t, 0); if (high + hop > 1) stage.dust(t, 1);
    // Whoever falls here stays here
    if (!far || t.down || animator.playing === "defeat") return;
    await stage.wait(90); const from = root.x; await stage.tween(280, (k) => { if (!this.closed && !t.down && animator.playing !== "defeat" && !t.path) { root.x = lerp(from, t.home.x, ease.inOut(k)); } });
  }
  private async goHome(): Promise<void> {
    const { stage, a } = this, { root, animator } = a.figure, high = a.high;
    await stage.wait(this.homeward ? (this.heavy ? 300 : 200) : high > 0 ? 60 : 0); if (stage.gone || this.done) return;
    if (high > 0) { animator.play("jump", { fade: 0.1, from: 0.32, rate: 0.8 }); await stage.tween(190, (k) => { if (!this.closed) this.raise(a, high * (1 - ease.in(k))); }); if (stage.gone || this.done) return; this.raise(a, 0); stage.dust(a, 0.9); }
    if (this.homeward === "flicker" && !a.down) {
      stage.dust(a, 0.8); stage.heard(a, "step"); await stage.tween(90, (k) => { if (!this.closed) root.alpha = 1 - k; }); if (stage.gone || this.done) return;
      this.put(a, a.home.x, a.home.y); this.face(a, a.side === 0 ? 1 : -1); root.zIndex = a.home.y; animator.play(animator.resting, { fade: 0 }); stage.dust(a, 0.9); await stage.tween(110, (k) => { if (!this.closed) root.alpha = k; });
    } else if (this.homeward) await stage.back(a);
  }
  /** Everything is as it was before. In the middle of it, because the window has changed, everybody goes back to their place. */
  end(early = false): void {
    if (this.done) return; this.done = true; this.stage.skills.delete(this); for (const g of [this.air, this.night]) if (!g.destroyed) g.destroy({ children: true });
    if (!early) return;
    for (const who of new Set([this.a, this.t])) { const { root, animator } = who.figure; who.high = who.turned = 0; who.path = null; hang(who); this.put(who, who.home.x); this.face(who, who.side === 0 ? 1 : -1); root.alpha = animator.rate = 1; root.zIndex = who.down ? who.home.y - 40 : who.home.y; who.figure.light(null); if (!who.down) animator.play(animator.resting); }
  }
}

type Plan = (c: Skill) => Promise<void>;
const TAU = Math.PI * 2;
/** How far something has come that begins `from` milliseconds after the rest and takes `long`. */
const lap = (k: number, ms: number, from: number, long: number) => part(k * ms, from, from + long);

// ───────────── What everybody can do ─────────────

/** One of the three blows with the weapon in the hand. */
const blow = (clip: Move): Plan => async (c) => {
  const { a, t, s, way, stage } = c, marks = a.figure.animator.move(clip).marks!, at = (m: Mark) => marks.find((x) => x.mark === m)?.t, first = at("graze") ?? at("impact")!, bare = a.figure.blade() === null;
  await c.approach(clip, Math.max(0, first - 0.19)); void c.until("swing").then(() => c.swing(), () => {});
  // Fists and feet leave no line in the air of their own
  const punch = (big: number) => { const p = c.middle(t); if (bare) c.slash(p.x - way * 34 * s, p.y - 12 * s, clip === "third" && at("graze") !== undefined && big > 1 ? -1.2 * way + (way < 0 ? Math.PI : 0) : way < 0 ? Math.PI : 0, 150 * s * big, 15 * s * big, 190); };
  if (at("graze") !== undefined) { await c.until("graze"); punch(0.9); const p = c.middle(t); c.graze(0, p.x - way * 8 * s, p.y - 6 * s); stage.focus(p.x, p.y, 1.03, 0.3); }
  await c.until("impact"); punch(1.3);
};

const SKILLS: Record<string, Plan> = {
  // ───────────── Edge ─────────────

  /** Down low, one gleam, and then they stand behind the foe. Only when the blade is back does the cut open. */
  async quickdraw(c) {
    const { stage, a, t, s, way } = c, { animator, root } = a.figure, me = c.middle(a), foe = c.middle(t), past = foe.x + way * (70 + t.figure.height * 0.24) * s, hilt = { x: me.x - way * 20 * s, y: me.y + 22 * s };
    c.begin("iai", { fade: 0.07 }, false); stage.heard(a, "step"); c.dusk(0.4); stage.focus((me.x + past) / 2, foe.y, 1.05, 0.5); c.draw(() => hilt, 120 * s, 12, 340);
    await c.beat(c.brief ? 170 : 250); c.glint(hilt.x, hilt.y, 46 * s, 230); await c.beat(90); c.dodge();
    c.swing(); stage.heard(a, "leap"); stage.dust(a, 1.3); stage.afterimages(a, past, t.home.y + 4, [0.06, 0.22, 0.4, 0.58, 0.76]);
    c.slash((me.x + past) / 2, foe.y + 14 * s, Math.atan2(foe.y - me.y, past - me.x), Math.abs(past - me.x) * 1.2, 11 * s, 320);
    c.homeward = "flicker"; c.put(a, past, t.home.y + 4); root.zIndex = t.home.y + 5; animator.play("aftercut", { fade: 0 }); stage.dust(a, 1); stage.focus(past, foe.y, 1.1, 0.6);
    if (c.hits) t.figure.animator.rate = 0.07;
    await c.beat(c.brief ? 110 : 200); stage.heard(a, "sheathe"); c.glint(c.middle(a).x + way * 50 * s, c.middle(a).y + 30 * s, 40 * s, 220); await c.beat(70);
    t.figure.animator.rate = 1; c.slash(foe.x, foe.y, way > 0 ? -0.5 : Math.PI + 0.5, 460 * s, 24 * s, 340, stage.effects);
  },
  /** Three cuts without a breath between them, and each of them drives the foe back a little. */
  async lacerate(c) {
    const { stage, a, t, s, way } = c, { root } = a.figure, mid = () => ({ x: root.x + way * 74 * s, y: c.middle(a).y - 4 * s }); c.dusk(0.26);
    await c.approach("flurry", 0.03, 0, 1.06); c.swing(true); c.cam(t, 1.07, 0.9);
    for (const [i, [from, to, r]] of ([[1.5, -1.3, 100], [-1.9, 1.1, 108]] as const).entries()) {
      await c.until("graze"); const m = mid(), p = c.middle(t); c.arc(m.x, m.y, r * s, from, to, 44 * s, 250); c.graze(i, p.x + (i ? 8 : -8) * s, p.y + (i ? 22 : -18) * s, "blade");
      if (c.hits) { const back = way * 9 * weight(t) * s; t.figure.root.x += back; root.x += back; t.was += back; a.was += back; c.shove = -18; }
    }
    await c.until("swing"); stage.heard(t, "swing", "blade", true); c.shout(); await c.until("impact");
    const m = mid(); c.arc(m.x, m.y - 10 * s, 138 * s, 2, -1.7, 66 * s, 340, stage.effects);
  },
  /** Head over heels through the air, and a crescent as large as a house. */
  async "crescent-rush"(c) {
    const { stage, a, t, s, way } = c, { animator, root } = a.figure, x = c.beside(40), y = t.home.y + 3, at = (m: Mark) => animator.move("special").marks!.find((q) => q.mark === m)!.t, rate = 1.25;
    a.charging = false; stage.settle(a); a.figure.light(c.color); c.homeward = "leap"; c.dusk(0.42); c.draw(() => c.middle(a), 130 * s, 12, 260);
    stage.leapTo(a, "special", x, y, { fade: 0.14, from: 0.22, rate }); await c.until("leap"); const fly = ((at("land") - at("leap")) / rate) * 1000;
    stage.heard(a, "leap"); stage.moment(a, c.def, "charge"); c.say(); root.zIndex = y + 1; stage.streak(a, x, y, c.color); stage.afterimages(a, x, y, [0.1, 0.28, 0.46, 0.64, 0.82]); stage.dust(a, 1.4); c.cam(t, 1.07, 0.9);
    void c.tween(fly * 0.74, (k) => { c.turn(a, TAU * ease.inOut(k)); c.raise(a, 58 * s * Math.sin(k * Math.PI)); }).then(() => { if (!c.closed) { c.turn(a, 0); c.raise(a, 0); } });
    await c.until(at("impact") - 0.2); c.dodge(); c.swing(); await c.until("impact");
    const m = c.middle(t); c.arc(m.x - way * 46 * s, m.y - 6 * s, 176 * s, -2.5, 1.25, 92 * s, 440, stage.effects); c.ring(m.x, t.home.y, 210 * s, 460); stage.dust(a, 1.4); c.shove = 46;
  },
  /** An open hand goes along the steel, and where it has been the steel answers. */
  async "read-the-blade"(c) {
    const { stage, a, s } = c; c.begin("read-blade", { rate: 1.2 }); c.dusk(0.34); c.cam(a, 1.09, 1.1); await c.until("swing");
    for (let i = 0; i < 5; i++) { c.later(i * 56 + 1, () => { const p = c.tip(i / 4); c.glint(p.x, p.y, (26 + i * 7) * s, 230); stage.spark(p.x, p.y, c.color, { vx: (Math.random() - 0.5) * 60, vy: -70 * s, gravity: 0, life: 0.5, size: 0.4 * s }); }); }
    await c.until("release"); c.loose(0.8); const m = c.middle(a); c.show("self"); c.arc(m.x, m.y, 104 * s, -1.9, 2.5, 30 * s, 360); c.ring(m.x, a.home.y, 120 * s, 420); await c.beat(200);
  },

  // ───────────── Weaver ─────────────

  /** Three papers rise out of the sleeve, and each hand throws one. */
  async "first-seal"(c) {
    const { stage, a, t, s, way } = c, me = c.middle(a), foe = c.middle(t), k0 = clamp(t.figure.height / 240, 0.85, 1.3) * s, goal = times(3, (i) => ({ x: foe.x + (i - 1) * 62 * k0 * way + (c.hits ? 0 : way * 90 * s), y: foe.y + [14, -78, 34][i]! * k0 }));
    c.begin("toss3", { rate: 1.12 }); c.show("cast"); c.pieces("paper", 3, 300, (i, k) => { const q = (i / 3) * TAU + k * 8; return { x: me.x + Math.cos(q) * 56 * s, y: me.y + (70 - 110 * k) * s + Math.sin(q) * 14 * s, deep: Math.sin(q), size: 0.85 * Math.min(1, k * 4), turn: q * 0.3 }; }, a);
    for (let i = 0; i < 3; i++) {
      await c.until("release"); if (i) stage.heard(a, "flight", c.def.element, false); else c.loose(); const from = c.hand(), to = goal[i]!, left = [520, 350, 190][i]!;
      c.pieces("paper", 1, left, (_, k) => { const q = Math.min(1, (k * left) / 180); return { x: lerp(from.x, to.x, q), y: lerp(from.y, to.y, q) - Math.sin(q * Math.PI) * (46 - i * 40) * s, turn: q < 1 ? q * 9 : [-0.3, 0.12, 0.34][i]!, size: 1 }; });
      c.later(70, () => c.dodge()); if (i < 2) c.later(180, () => c.graze(i, to.x, to.y, "paper"));
    }
    await c.beat(185);
  },
  /** One palm on the ground. The sign runs along it to the foe, and there the papers stand up. */
  async "second-seal"(c) {
    const { stage, a, t, s } = c, me = c.middle(a), foe = c.middle(t), n = 9, run = 210, whole = c.brief ? 420 : 540;
    c.begin("slam", { rate: 1.1 }); c.dusk(0.38); c.cam(a, 1.06, 0.5); c.pieces("paper", 1, 270, () => { const p = c.middle(a); return { x: p.x + 14 * s * c.way, y: p.y - 108 * s, size: 1.1 }; }, a);
    await c.until("release"); c.loose(); stage.shake(7); c.show("cast"); c.ring(me.x, a.home.y, 150 * s, 380); stage.dust(a, 1);
    for (let i = 1; i <= 5; i++) c.later(i * (run / 5), () => { const x = lerp(me.x, foe.x, i / 5), y = lerp(a.home.y, t.home.y, i / 5); c.ring(x, y, (38 + i * 9) * s, 300); stage.spark(x, y, c.color, { vx: 0, vy: -150 * s, gravity: 0, life: 0.4, size: 0.6 * s }); });
    await c.beat(run * 0.7); c.cam(t, 1.08, 0.9);
    c.pieces("paper", n, whole, (i, k) => { const on = ease.out(part(k, i * 0.02, 0.3 + i * 0.02)), shut = ease.in(part(k, 0.55)), q = (i / n) * TAU + k * 5.5, r = lerp(112, 22, shut) * s; return { x: foe.x + Math.cos(q) * r, y: foe.y + 88 * s - on * (88 + Math.sin(i * 2.4) * 36) * s + Math.sin(q) * r * 0.26, deep: Math.sin(q), turn: Math.cos(q) * 0.25, size: 0.95 * on }; });
    await c.beat(whole - 190); c.dodge(); await c.beat(180);
  },
  /** Light comes down out of the great sign, one pillar after the other, and the last one where the foe stands. */
  async cataclysm(c) {
    const { stage, a, t, s } = c, me = c.middle(a), foe = c.middle(t), n = stage.calm ? 2 : 4;
    c.begin("cast-heavy", { from: 0.1, rate: 1.3 }); c.dusk(0.52); c.show("cast"); c.draw(() => c.middle(a), 170 * s, 16, 480); c.later(140, () => c.show("travel"));
    await c.until("release"); c.loose(); c.cam(t, 1.05, 1);
    for (let i = 1; i <= n; i++) { const x = lerp(me.x, foe.x, i / (n + 1)), y = lerp(a.home.y, t.home.y, i / (n + 1)) + (i % 2 ? 10 : -6) * s; c.pillar(x, y, (34 + i * 8) * s, 380); c.ring(x, y, 90 * s, 340); stage.shake(4 + i); stage.heard(null, "flight", c.def.element, true); stage.dust(t, 0.3); if (i === n - 1) c.dodge(); await c.beat(74); }
    c.pillar(foe.x, t.home.y, 150 * s, 620); c.ring(foe.x, t.home.y, 300 * s, 560); c.hop = 34;
  },
  /** Papers climb around them like a stair, and then every one of them finds its place. */
  async "paper-ward"(c) {
    const { a, s } = c, m = c.middle(a), n = 12, ms = 470; c.begin("seal", { rate: 1.05 }); c.cam(a, 1.07, 0.9);
    c.pieces("paper", n, ms, (i, k) => { const on = part(k, (i / n) * 0.4, (i / n) * 0.4 + 0.3), q = i * 0.9 + k * 10; return on <= 0 ? null : { x: m.x + Math.cos(q) * (34 + 40 * k) * s, y: a.home.y - ((i / n) * 190 * ease.out(k) + 12) * s + Math.sin(q) * 15 * s, deep: Math.sin(q), turn: Math.cos(q) * 0.4, size: 0.72 * on }; }, a);
    await c.until("release"); c.loose(0.8); c.show("self"); c.ring(m.x, a.home.y, 130 * s, 420); await c.beat(200);
  },

  // ───────────── Veil ─────────────

  /** Off the ground first, because needles fall faster than they fly. Two handfuls. */
  async "needle-fan"(c) {
    const { stage, a, t, s, way } = c, foe = c.middle(t), past = c.hits ? 0 : 120 * s * way;
    c.begin("hurl", { from: 0.2, rate: 1.5 }); stage.heard(a, "leap"); stage.dust(a, 1); void c.tween(250, (k) => c.raise(a, 74 * s * ease.out(k))); stage.focus(c.middle(a).x, c.middle(a).y - 30 * s, 1.06, 0.5);
    await c.until("release"); const from = { x: c.middle(a).x + way * 50 * s, y: c.middle(a).y - 44 * s }; c.loose(); c.later(30, () => c.dodge()); c.later(90, () => stage.heard(a, "flight", c.def.element, false)); c.cam(t, 1.06, 0.6);
    c.pieces("needle", 16, 330, (i, k) => { const q = lap(k, 330, (i < 8 ? 0 : 95) + (i % 8) * 6, 140); if (q <= 0) return null; const to = { x: foe.x + past + ((i * 5) % 8 - 3.5) * 9 * s, y: foe.y + ((i % 8) - 3.5) * 24 * s }, bend = ((i % 8) - 3.5) * 9 * s * Math.sin(q * Math.PI); return { x: lerp(from.x, to.x, q), y: lerp(from.y, to.y, q) + bend, turn: Math.atan2(to.y - from.y, Math.abs(to.x - from.x)), size: 1.1, alpha: q < 1 ? 1 : 1 - part(k, 0.92) }; });
    for (let i = 0; i < 3; i++) c.later(150 + i * 46, () => c.graze(i, foe.x + (i - 1) * 16 * s, foe.y + (i - 1) * 40 * s, "paper"));
    await c.beat(285);
  },
  /** One turn too many, and nobody can say any more which of them was turning. */
  async "false-step"(c) {
    const { stage, a, s } = c, m = c.middle(a); c.begin("dance", { rate: 1.45 }, false); stage.heard(a, "dodge"); c.cam(a, 1.07, 0.9); stage.show([{ book: "mist", at: "me.feet", size: 0.7, layer: "back" }], a, a, toneOf(c.def));
    await c.beat(70); c.ghosts(4, 420, (i, k) => { const q = (i / 4) * TAU + k * 9; return { x: m.x + Math.cos(q) * 62 * s * Math.sin(k * Math.PI), y: a.home.y + Math.sin(q) * 8 * s, deep: -5, alpha: 0.5 * Math.sin(k * Math.PI), way: Math.cos(q + 1) > 0 ? 1 : -1 }; });
    await c.pirouette(4, 92); c.loose(0.8); c.show("self"); stage.doubles(a); c.ring(m.x, a.home.y, 120 * s, 400); await c.beat(200);
  },
  /** The hand opens, and the foe is surrounded by people who are not there. The hand closes, and so do they. */
  async "mirage-knot"(c) {
    const { stage, t, s } = c, foe = c.middle(t), ms = 470, n = 5; c.begin("beckon", { rate: 1.08 }); c.dusk(0.4); c.show("cast"); await c.until("swing"); c.loose(); c.show("travel"); c.cam(t, 1.07, 0.9);
    c.ghosts(n, ms, (i, k) => { const shut = ease.in(part(k, 0.6)), q = (i / n) * TAU + k * 4.4 + shut * 3, r = lerp(132, 12, shut) * s; return { x: foe.x + Math.cos(q) * r, y: t.home.y + Math.sin(q) * r * 0.24, deep: Math.sin(q), alpha: 0.85 * Math.min(1, k * 5) * (1 - part(k, 0.9)), way: Math.cos(q) > 0 ? -1 : 1 }; });
    await c.until("release"); stage.heard(t, "swing", "paper", true); c.later(20, () => c.dodge()); c.ring(foe.x, t.home.y, 120 * s, 380); await c.beat(110);
  },
  /** A dance. The petals go round the dancer, then round the foe, and everything that they touch has an edge. */
  async "thousand-petals"(c) {
    const { stage, a, t, s, way } = c, me = c.middle(a), foe = c.middle(t), n = c.brief ? 20 : 34, ms = 1180, go = 430, roll = times(n, (i) => { const r = dice(i + 7); return { q: r(0, TAU), up: r(-1, 1), far: r(0.7, 1.25), size: r(0.7, 1.2), late: r(0, 110), turn: r(0, TAU) }; });
    c.begin("dance", { rate: 1.2 }); c.dusk(0.42); c.cam(a, 1.06, 0.5);
    c.pieces("petal", n, ms, (i, k) => {
      const p = roll[i]!, out = ease.inOut(lap(k, ms, go + p.late, 210)), q = p.q + k * 17, shut = part(k, 0.62, 0.9), r = lerp(lerp(30, 78, part(k, 0, 0.25)), lerp(104, 58, shut), out) * p.far * s, x = lerp(me.x, foe.x, out), y = lerp(me.y, foe.y, out) - Math.sin(out * Math.PI) * 60 * s * p.up;
      return { x: x + Math.cos(q) * r, y: y + p.up * 74 * s + Math.sin(q) * r * 0.25, deep: out > 0.5 ? Math.sin(q) : 1, turn: p.turn + k * 9, size: p.size * Math.min(1, k * 8), alpha: 1 - part(k, 0.9) };
    });
    await c.beat(90); await c.pirouette(2, 105); await c.until("release"); c.loose(); c.cam(t, 1.08, 0.9); c.later(40, () => c.dodge()); await c.beat(c.brief ? 60 : 130);
    for (let i = 0; i < (stage.calm ? 2 : c.brief ? 3 : 4); i++) { c.arc(foe.x, foe.y + (i - 1.5) * 16 * s, (84 + i * 8) * s, i % 2 ? 2.6 : -2.7, i % 2 ? -0.7 : 0.9, 30 * s, 260); c.graze(i, foe.x + (i % 2 ? 20 : -18) * s * way, foe.y + (i - 1.5) * 28 * s, "paper"); await c.beat(74); }
  },

  // ───────────── Warden ─────────────

  /** All strength between two hands at the hip, one step, and it comes out at the back of the foe. */
  async sunder(c) {
    const { stage, a, t, s, way } = c, hold = () => { const p = c.middle(a); return { x: p.x - way * 2 * s, y: p.y + 22 * s }; };
    c.begin("palms", { rate: 1.1 }, false); stage.heard(a, "gather"); c.dusk(0.3); c.cam(a, 1.07, 0.5); c.draw(hold, 110 * s, 14, 300);
    const ball = star(c.tones); c.air.addChild(ball); void c.tween(680, (k) => { if (ball.destroyed) return; const p = k < 0.52 ? hold() : c.hand({ x: 2, y: 8 }); ball.position.set(p.x, p.y); ball.rotation = k * 17; ball.scale.set((0.62 * Math.min(1, k * 3.2) * (1 + 0.14 * Math.sin(k * 44)) * (1 - part(k, 0.95))) * s); });
    await c.beat(c.brief ? 200 : 300); await c.approach("palms", 0.38, 20); c.swing(); await c.until("impact");
    const foe = c.middle(t); for (let i = 0; i < 3; i++) c.later(i * 55 + 1, () => c.hoop(foe.x, foe.y, (74 + i * 16) * s, (120 + i * 46) * s, 380)); c.slash(foe.x + way * 60 * s, foe.y, way < 0 ? Math.PI : 0, 360 * s, 26 * s, 260); c.shove = 74;
  },
  /** One foot, and the ground stands up. */
  async bulwark(c) {
    const { stage, a, s } = c, m = c.middle(a); c.begin("stomp", { rate: 1.05 }, false); stage.heard(a, "gather"); c.cam(a, 1.07, 0.9); await c.until("release"); c.loose(0.8);
    stage.shake(9); stage.dust(a, 1.5); c.ring(m.x, a.home.y, 190 * s, 480); c.show("self");
    c.rocks(8, 620, (i) => 9 + (i % 3) * 5, (i, k) => { const q = (i / 8) * TAU + k * 3.4, up = ease.out(part(k, 0, 0.4)), fall = ease.in(part(k, 0.72)); return { x: m.x + Math.cos(q) * 84 * s, y: a.home.y + Math.sin(q) * 20 * s - (up * (64 + (i % 3) * 34) * (1 - fall)) * s, deep: Math.sin(q), turn: k * 5 + i }; }, a);
    await c.beat(200);
  },
  /** Two slow circles. Whoever comes now is expected. */
  async "answering-stance"(c) {
    const { a, s } = c, m = c.middle(a); c.begin("circle", { rate: 1.1 }, false); c.stage.heard(a, "gather"); c.cam(a, 1.07, 0.9); await c.until("swing"); c.arc(m.x, m.y, 92 * s, 2.9, -0.5, 26 * s, 420);
    c.later(130, () => c.arc(m.x, m.y, 112 * s, -0.3, 3.3, 30 * s, 420)); await c.until("release"); c.loose(0.8); c.show("self"); c.ring(m.x, a.home.y, 130 * s, 440); await c.beat(200);
  },
  /** So high that there is only a shadow left, and then there is no shadow either. */
  async "mountain-fall"(c) {
    const { stage, a, t, s, way } = c, { animator, root } = a.figure, up = stage.calm ? 120 * s : Math.max(stage.high * 0.95, 380 * s), foe = c.goal(), x = c.beside(-90) + foe.x - c.middle(t).x, y = t.home.y + 3;
    a.charging = false; stage.settle(a); a.figure.light(c.color); c.homeward = "leap"; animator.play("special", { fade: 0.12, from: 0.24, rate: 1.3 }); c.dusk(0.42); await c.until("leap");
    stage.heard(a, "leap"); stage.moment(a, c.def, "charge"); c.say(); stage.dust(a, 1.7); stage.shake(7); c.ring(a.home.x, a.home.y, 130 * s, 380); c.slash(a.home.x + way * 20 * s, a.home.y - 130 * s, -Math.PI / 2, 380 * s, 14 * s, 260);
    await c.tween(250, (k) => c.raise(a, up * ease.out(k))); c.check(); c.put(a, x, y); root.zIndex = y + 1; c.shadow(foe.x, t.home.y, 130 * s, 330); c.cam(t, 1.07, 0.9);
    await c.beat(c.brief ? 80 : 150); c.dodge(); c.swing(); animator.play("special", { fade: 0, from: 0.78, rate: 0.95 }); c.slash(x + way * 26 * s, t.home.y - 190 * s, Math.PI / 2, 560 * s, 30 * s, 240);
    await c.tween(150, (k) => c.raise(a, up * (1 - ease.in(k)))); c.check(); c.raise(a, 0);
    stage.dust(a, 1.6); c.ring(foe.x, t.home.y, 290 * s, 560); c.blast(foe.x, t.home.y - 14 * s, 78 * s, 480); c.hop = 52;
    c.rocks(10, 560, (i) => 7 + (i % 4) * 5, (i, k) => { const q = -Math.PI * (0.1 + (0.8 * i) / 9), v = (120 + (i % 3) * 60) * s; return { x: foe.x + Math.cos(q) * v * k * 1.5, y: t.home.y + Math.sin(q) * v * k * 2.4 + 330 * s * k * k, turn: k * 9 * (i % 2 ? 1 : -1) }; });
  },

  // ───────────── Ember ─────────────

  /** A kiss. Three small flames chase each other to whoever it was meant for. */
  async "cinder-kiss"(c) {
    const { a, t, s, way } = c, ms = 430, foe = c.middle(t), miss = c.hits ? 0 : 110 * s * way; c.begin("kiss", { rate: 1.1 }); c.show("cast"); c.cam(a, 1.07, 0.5);
    c.comet((k) => { const p = c.hand({ x: -20, y: -8 }); return { x: p.x + Math.sin(k * 16) * 3 * s, y: p.y - 10 * s * k }; }, 9 * s, 300, 0.9);
    await c.until("release"); c.loose(); const from = c.hand({ x: 6 }); c.cam(t, 1.06, 0.8); c.later(ms - 190, () => c.dodge());
    for (let i = 0; i < 3; i++) c.comet((u) => { const e = lerp(u, u * u * (3 - 2 * u), 0.6), turn = u * 9 + (i * TAU) / 3, wide = 54 * Math.sin(u * Math.PI) ** 0.7 * s; return { x: lerp(from.x, foe.x + miss, e), y: lerp(from.y, foe.y, e) + Math.sin(turn) * wide }; }, 17 * s, ms * 1.28, 0.28);
    await c.beat(ms - 30); if (c.hits) { c.pop(foe.x, foe.y, 84 * s, 260); }
  },
  /** One breath that takes all the air there is, and gives it back burning. */
  async "kiln-breath"(c) {
    const { stage, a, t, s, way } = c, foe = c.middle(t), mouth = () => { const p = c.middle(a); return { x: p.x + way * 42 * s, y: p.y - 42 * s }; }, pours = c.brief ? 340 : 480;
    c.begin("breathe", { rate: 1.2 }); c.dusk(0.36); await c.until("swing"); c.cam(a, 1.08, 0.4); c.draw(mouth, 170 * s, 20, 340); c.show("cast");
    await c.until("release"); c.loose(); c.cam(t, 1.07, 0.9); c.jet(mouth, { x: foe.x + way * (c.hits ? 62 : 150) * s, y: foe.y + (c.fate === "miss" ? -96 : 4) * s }, 80 * s, pours, 300);
    for (let i = 0; i < (stage.calm ? 4 : 14); i++) c.later(60 + i * 32, () => { const m = mouth(), u = Math.random(); stage.spark(lerp(m.x, foe.x, u), lerp(m.y, foe.y, u) + (Math.random() - 0.5) * 90 * u * s, i % 3 ? c.color : 0xffe9a0, { vx: way * 160 * s, vy: -(60 + Math.random() * 120) * s, gravity: 0, life: 0.5, size: (0.3 + Math.random() * 0.4) * s }); });
    c.later(90, () => c.dodge()); for (let i = 0; i < 3; i++) c.later(210 + i * 84, () => { c.graze(i, foe.x + (i - 1) * 18 * s, foe.y + (i % 2 ? 24 : -20) * s, "paper"); stage.heard(a, "flight", c.def.element, false); });
    await c.beat(c.brief ? 330 : 440); c.shove = 40;
  },

  // ───────────── Gale ─────────────

  /** It becomes quiet. Something thin comes from every side, and nobody has moved more than a finger. */
  async "briar-seal"(c) {
    const { stage, t, s, way } = c, foe = c.middle(t); c.begin("snap", { from: 0.2, rate: 1.15 }); c.show("cast"); c.dusk(0.56, 240); c.cam(t, 1.07, 1);
    for (let i = 0; i < (stage.calm ? 4 : 12); i++) stage.spark(foe.x - way * (150 + Math.random() * 60) * s, foe.y + (Math.random() - 0.5) * 160 * s, i % 3 ? c.color : 0xd8ffd0, { vx: way * (240 + Math.random() * 160) * s, vy: (Math.random() - 0.5) * 40, gravity: 0, life: 0.9, size: (0.3 + Math.random() * 0.3) * s }, "leaf");
    await c.until("release"); c.loose(0.7); c.later(20, () => c.dodge());
    for (const [i, q] of [0.35, 2.5, -1.25].entries()) { c.slash(foe.x, foe.y + (i - 1) * 24 * s, q, 340 * s, 6.500 * s, 240); c.graze(i, foe.x, foe.y + (i - 1) * 26 * s, "blade"); await c.beat(62); }
    await c.beat(c.brief ? 40 : 100); c.slash(foe.x, foe.y, way > 0 ? -0.24 : Math.PI + 0.24, 640 * s, 17 * s, 380, stage.effects);
  },
  /** The wind stands up, walks over to the foe and takes them along. */
  async "splitting-root"(c) {
    const { stage, a, t, s } = c, me = c.middle(a), foe = c.middle(t), go = 360, ms = c.brief ? 760 : 940; c.begin("conduct", { rate: 1.25 }); c.show("cast"); c.dusk(0.34); await c.until("release"); c.loose();
    c.twister((k) => { const q = ease.inOut(lap(k, ms, 60, go)); return { x: lerp(me.x + c.way * 60 * s, foe.x, q), y: lerp(a.home.y, t.home.y, q) + 8 * s }; }, 92 * s, 215 * s, ms); c.cam(t, 1.06, 1.1);
    await c.beat(go - 130); c.dodge(); await c.beat(150); c.lift(22, 260); await c.beat(90);
    for (let i = 0; i < (stage.calm || c.brief ? 2 : 3); i++) { const p = c.middle(t); c.arc(p.x, p.y, (74 + i * 12) * s, i % 2 ? 2.8 : -2.4, i % 2 ? -0.5 : 1, 28 * s, 240); c.held(i, p.x, p.y + (i - 1) * 22 * s); await c.beat(82); }
  },

  // ───────────── Stone ─────────────

  /** A kick against the ground, and the stones jump up. A hand, and they are gone again. */
  async "pebble-omen"(c) {
    const { stage, a, t, s, way } = c, { animator } = a.figure, me = c.middle(a), foe = c.middle(t), n = stage.calm ? 4 : 7, wait = 265, gap = 36, fly = 125, ms = wait + n * gap + fly, miss = c.hits ? 0 : 130 * s * way;
    c.begin("stomp", { rate: 1.3 }); await c.until("release"); stage.shake(7); stage.dust(a, 1.3); c.ring(me.x + way * 40 * s, a.home.y, 100 * s, 340); stage.heard(a, "step");
    c.rocks(n, ms, (i) => 14 + (i % 3) * 6, (i, k) => { const up = ease.out(lap(k, ms, i * 8, 170)), q = lap(k, ms, wait + i * gap, fly); if (q >= 1) return null; const x0 = me.x + way * (30 + ((i * 3) % 7) * 11) * s, y0 = lerp(a.home.y, me.y - (i % 4) * 30 * s + 30 * s, up) + Math.sin(k * 16 + i) * 3 * s, e = q * q; return { x: lerp(x0, foe.x + miss, e), y: lerp(y0, foe.y + (i - 3) * 17 * s, e), turn: k * 7 + i }; });
    await c.beat(wait - 120); animator.play("cast", { fade: 0.07, from: 0.25, rate: 1.1 }); await c.beat(120); c.loose(); c.cam(t, 1.06, 0.8); c.dodge();
    for (let i = 0; i < n - 1; i++) { const y = foe.y + (i - 3) * 17 * s; c.later(fly + i * gap, () => { c.graze(i, foe.x - way * 10 * s, y, "blunt"); if (c.hits) stage.spark(foe.x, y, 0xb89868, { vx: -way * 130 * s, vy: -120 * s, gravity: 700 * s, life: 0.5, size: 0.5 * s }, "rock"); }); }
    await c.beat(fly + (n - 1) * gap); c.shove = 28;
  },
  /** Two hands take hold of something above the clouds, and pull. */
  async "falling-gate"(c) {
    const { stage, a, t, s } = c, foe = c.goal(), rate = 1.15, down = (a.figure.animator.move("pulldown").marks!.find((m) => m.mark === "release")!.t / rate / (c.brief ? 1.15 : 1)) * 1000, early = 215;
    c.begin("pulldown", { rate }); c.show("cast"); c.dusk(0.4); c.draw(() => { const p = c.middle(a); return { x: p.x, y: p.y - 130 * s }; }, 110 * s, 10, 320); c.shadow(foe.x, t.home.y, 150 * s, down + 90);
    await c.beat(Math.max(40, down - early)); c.show("travel"); c.cam(t, 1.07, 0.9); for (const x of [-64, 62]) c.slash(foe.x + x * s, t.home.y - 260 * s, Math.PI / 2, 620 * s, 9 * s, 320); await c.beat(60); c.dodge(); await c.until("release"); c.loose(); await c.beat(300 - early + 5);
    c.ring(foe.x, t.home.y, 260 * s, 520); stage.shake(10); c.hop = 30;
    c.rocks(8, 520, (i) => 7 + (i % 3) * 4, (i, k) => { const q = -Math.PI * (0.08 + (0.84 * i) / 7), v = (130 + (i % 3) * 40) * s; return { x: foe.x + Math.cos(q) * v * (0.4 + k * 1.2), y: t.home.y + Math.sin(q) * v * k * 1.9 + 280 * s * k * k, turn: k * 8 }; });
  },

  // ───────────── Storm ─────────────

  /** One thread between two fingers and the foe, and everything that runs along it. */
  async "static-thread"(c) {
    const { stage, t, s, way } = c, { root } = t.figure, foe = c.middle(t), miss = c.hits ? 0 : 120 * s * way; c.begin("cast", { from: 0.04, rate: 1.12 }); c.draw(() => c.hand({ x: -20 }), 90 * s, 9, 260); await c.until("release"); c.loose(); c.later(10, () => c.dodge()); c.dusk(0.3, 90); c.cam(t, 1.07, 0.9);
    const from = () => c.hand({ x: 8 }), home = root.x; c.show("travel"); for (let i = 0; i < 2; i++) c.lightning(from, () => ({ x: foe.x + miss, y: foe.y + (i ? 34 : -20) * s }), (7 - i * 2) * s, 430);
    // Whoever hangs on it cannot stand still
    if (c.hits) void c.tween(330, (k) => { root.x = home + Math.sin(k * 62) * 5 * s * (1 - k) * weight(t); t.was = root.x; }).then(() => { if (!c.closed) { root.x = home; t.was = home; } });
    for (let i = 0; i < 3; i++) { await c.beat(i ? 92 : 50); c.graze(i, foe.x + (i - 1) * 20 * s, foe.y + (i - 1) * 34 * s, "paper"); if (i) stage.heard(t, "flight", c.def.element, false); }
    await c.beat(100);
  },
  /** A finger in the clouds. Left, right, and then there. */
  async skybreak(c) {
    const { stage, a, t, s, way } = c, foe = c.middle(t), sky = -30, feet = t.home.y; c.begin("skyward", { rate: 1.2 }); c.show("cast"); c.dusk(0.58, 240); await c.until("release");
    const top = () => { const p = c.middle(a); return { x: p.x + way * 12 * s, y: p.y - 136 * s }; }; c.lightning(top, () => ({ x: a.home.x + way * 50 * s, y: sky }), 7 * s, 340); stage.heard(a, "flight", c.def.element, false); c.draw(top, 120 * s, 12, 300); c.show("travel"); c.cam(t, 1.05, 1.2);
    await c.until("release"); c.loose();
    for (const [i, x] of (c.brief ? [-96] : [-112, 104]).entries()) { c.lightning(() => ({ x: foe.x + (x * 1.5) * s, y: sky }), () => ({ x: foe.x + x * s, y: feet + 8 * s }), 11 * s, 300); c.ring(foe.x + x * s, feet + 8 * s, 84 * s, 320); stage.burst(foe.x + x * s, feet, c.color, 6, 260); stage.shake(6); stage.heard(t, "flight", c.def.element, true); if (i === 0) c.dodge(); await c.beat(92); }
    c.lightning(() => ({ x: foe.x - way * 46 * s, y: sky }), () => ({ x: foe.x, y: feet }), 22 * s, 420, stage.effects); c.ring(foe.x, feet, 230 * s, 480); c.hop = 24;
  },

  // ───────────── Tide ─────────────

  /** An open hand, and behind the foe the sea stands up. The hand closes, and it comes. */
  async undertow(c) {
    const { t, s, way } = c, foe = c.middle(t), ms = 940, go = 330, big = clamp(t.figure.height / 240, 0.9, 1.3), feet = t.home.y; c.begin("beckon", { rate: 1.08 }); c.show("cast"); c.dusk(0.3); await c.until("swing"); c.cam(t, 1.06, 1.1);
    c.wave((k) => { const grow = ease.out(lap(k, ms, 0, 260)), run = ease.inOut(lap(k, ms, go - 90, 430)), fall = ease.in(part(k, 0.68, 1)); return { x: foe.x + way * lerp(150, -120, run) * s, y: feet + 8 * s, wide: lerp(0.5, 1.12, grow) * (1 + fall * 0.5) * big, tall: 1.5 * grow * (1 - fall * 0.95) * big * (1 + 0.04 * Math.sin(k * 40)) }; }, -way, ms);
    for (let i = 0; i < (c.stage.calm ? 3 : 12); i++) c.later(go + i * 26, () => c.stage.spark(foe.x + way * (80 - i * 16) * s, feet - (60 + Math.random() * 90) * s, i % 2 ? c.color : 0xffffff, { vx: -way * (60 + Math.random() * 160) * s, vy: -(80 + Math.random() * 160) * s, gravity: 620 * s, life: 0.6, size: (0.35 + Math.random() * 0.4) * s }, "drop"));
    await c.until("release"); c.loose(); c.later(20, () => c.dodge()); await c.beat(60); c.show("travel"); c.graze(0, foe.x + way * 26 * s, foe.y + 20 * s, "blunt"); await c.beat(c.brief ? 70 : 110); c.shove = -84;
  },
  /** Water comes up around the foe and closes over their head. It holds them, and then it lets go all at once. */
  async "drowned-moon"(c) {
    const { t, s } = c, ms = c.brief ? 640 : 760, R = 84 * clamp(t.figure.height / 240, 0.85, 1.35); c.begin("circle", { rate: 1.05 }); c.show("cast"); c.dusk(0.44); c.cam(t, 1.07, 1.2); await c.until("swing"); c.loose();
    const at = c.goal(), up = () => (c.hits ? c.middle(t) : { x: at.x, y: at.y - 26 * s });
    // Streams out of the ground that find each other around the foe
    for (let i = 0; i < (c.brief ? 3 : 5); i++) c.comet((u) => { const q = (i / 5) * TAU + u * 5.5, r = lerp(230, R * 0.9, ease.inOut(u)) * s, rise = ease.inOut(u); return { x: at.x + Math.cos(q) * r, y: lerp(t.home.y + 6 * s, at.y - 26 * s, rise) + Math.sin(q) * r * lerp(0.16, 0.9, rise) }; }, 15 * s, 430 + i * 30, 0.5);
    c.later(200, () => c.sphere(up, R * 1.12 * s, ms - 180));
    await c.beat(240); c.dodge(); c.lift(14, 330); await c.beat(140); for (let i = 0; i < (c.brief ? 1 : 2); i++) { const p = c.middle(t); c.held(i, p.x + (i ? 24 : -20) * s, p.y + (i ? -20 : 18) * s); await c.beat(130); }
    c.ring(at.x, t.home.y, 190 * s, 440);
  },
};
/** The jutsu that have a scene of their own. */
export const STAGED: readonly string[] = Object.keys(SKILLS);

/** How somebody carries this out, or null if their movement says everything: that of a beast, and of an attack that only one foe has. `turn` counts their blows, so that no two in a row are the same. */
export function planOf(def: ActionDef, body: Body, moves: (clip: Move) => boolean, turn: number): Plan | null {
  if (!("person" in body)) return null;
  const way = wayOf(def, body); if (way.clip === def.id && def.kind !== "strike") return null;
  if (SKILLS[def.id]) return SKILLS[def.id]!;
  if (way.kind !== "dash") return null;
  const all = (["strike", "second", "third"] as const).filter(moves); return blow(all[turn % all.length]!);
}
/** Shows it until the blow lands. */
export async function playSkill(c: Skill, plan: Plan): Promise<void> { try { await plan(c); } catch (e) { if (e !== CLOSED) { c.end(true); throw e; } } }
