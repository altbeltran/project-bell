import { smooth } from "./bend.ts";
import { CHANNELS, REST, faceAt, sample, timeIn } from "./pose.ts";
import type { Channel, Compiled, Face, Mark, Pose } from "./pose.ts";

// Plays one clip at a time. When another one starts, the difference between the two poses is kept and fades away, and so does
// the difference in speed. So any clip may interrupt any other in the middle of a move, and an arm that swings swings on.

/** Feet stand where they stand. Only what hangs on the body carries its momentum along. */
const SWINGS = (["x", "y", "hip", "chest", "twist", "head", "armN", "elbowN", "handN", "armF", "elbowF", "handF"] as const) satisfies readonly Channel[];
/** In degrees or units a second. Nobody is thrown out of their joints by it. */
const FASTEST = 900;

export interface Play { /** Seconds until the last move is forgotten. */ fade?: number; /** Where in the clip to begin. */ from?: number; /** How fast this one is played. */ rate?: number }

export class Animator<Name extends string = string> {
  time = 0;
  /** 1 is real time. */
  rate = 1;
  readonly pose: Pose = { ...REST };
  onMark: (mark: Mark, clip: Name) => void = () => {};
  private clips: { readonly [K in Name]?: Compiled };
  private base: Name;
  private now: Name;
  private own = 1;
  private offset = { ...REST };
  /** How fast everything moves that swings: now, and how much of it the clip that plays did not ask for. */
  private readonly speed: Record<(typeof SWINGS)[number], number> = Object.fromEntries(SWINGS.map((c) => [c, 0])) as never;
  private readonly carried = { ...this.speed };
  private fade = 0;
  private faded = 1;
  private blinkIn = 1.6;
  private waiting: { mark: Mark | number | null; done: () => void }[] = [];
  /** Not everybody can do everything: `clips` has the movements of this one. */
  constructor(clips: { readonly [K in Name]?: Compiled }, idle: NoInfer<Name>) { this.clips = clips; this.base = idle; this.now = idle; sample(this.clip, 0, this.pose); }

  /** Whether this one has learnt that movement. */
  has(name: Name): boolean { return this.clips[name] !== undefined; }
  get playing(): Name { return this.now; }
  get clip(): Compiled { return this.move(this.now); }
  move(name: Name): Compiled { const clip = this.clips[name]; if (!clip) throw new Error(`Nobody here can do "${name}"`); return clip; }
  /** Where every clip that ends goes back to. */
  get resting(): Name { return this.base; }

  play(name: Name, { fade = 0.09, from = 0, rate = 1 }: Play = {}): void {
    const before = { ...this.pose }, start = sample(this.move(name), from);
    for (const c of CHANNELS) this.offset[c] = before[c] - start[c];
    const soon = sample(this.move(name), from + 0.008);
    for (const c of SWINGS) this.carried[c] = Math.max(-FASTEST, Math.min(FASTEST, this.speed[c] / rate - (soon[c] - start[c]) / 0.008));
    this.now = name; this.own = rate; this.time = from; this.fade = fade; this.faded = 0;
    this.letGo();
    if (from === 0) for (const { t, mark } of this.clip.marks ?? []) if (t === 0) this.pass(mark);
    this.shape();
  }
  /** What to do between all other moves, such as standing behind a raised guard. A move that is being played ends first. */
  rest(name: Name, fade = 0.16): void {
    const waits = this.now === this.base;
    if (this.base === name) return;
    this.base = name;
    if (waits) this.play(name, { fade });
  }
  /** Resolves when the clip that plays now passes `mark`, or a time. Also when it ends or is interrupted, so nobody waits for ever. */
  until(mark: Mark | number | null = null): Promise<void> {
    if (typeof mark === "number" ? this.time >= mark : this.clip.loop && !this.clip.marks?.some((m) => m.mark === mark)) return Promise.resolve();
    return new Promise((done) => this.waiting.push({ mark, done }));
  }
  /** Whoever waits for anything goes on now. */
  letGo(): void { for (const w of this.waiting.splice(0)) w.done(); }
  private pass(mark: Mark): void {
    this.onMark(mark, this.now);
    const ready = this.waiting.filter((w) => w.mark === mark);
    this.waiting = this.waiting.filter((w) => w.mark !== mark);
    for (const w of ready) w.done();
  }

  /** Shows one moment of a clip, for looking at it closely, or for somebody who has been lying there for a while. */
  seek(name: Name, time: number): void { for (const c of SWINGS) this.speed[c] = 0; this.now = name; this.time = time; this.fade = 0; this.letGo(); this.shape(); }
  update(dt: number): void {
    const step = dt * this.rate * this.own, clip = this.clip, was = this.time;
    this.time += step; this.faded += step; this.blinkIn -= dt * this.rate;
    if (this.blinkIn < -0.12) this.blinkIn = 1.8 + ((this.time * 7.31 + was * 3.7) % 1) * 3;
    // A long frame may pass the end of a circle more than once, but nobody needs to hear a step twice
    const a = timeIn(clip, was), b = clip.loop ? timeIn(clip, this.time) : this.time;
    for (const { t, mark } of clip.marks ?? []) if (a <= b ? t > a && t <= b : t > a || t <= b) { this.pass(mark); if (this.clip !== clip) return; }
    if (this.waiting.some((w) => typeof w.mark === "number" && w.mark <= this.time)) { const all = this.waiting; this.waiting = []; for (const w of all) if (typeof w.mark === "number" && w.mark <= this.time) w.done(); else this.waiting.push(w); }
    if (!clip.loop && this.time >= clip.length) { if (clip.hold) this.letGo(); else return this.play(this.base, { fade: 0.12 }); }
    const before = SWINGS.map((c) => this.pose[c]);
    this.shape();
    if (dt > 1e-4) SWINGS.forEach((c, i) => { this.speed[c] = (this.pose[c] - before[i]!) / (dt * this.rate); });
  }
  private shape(): void {
    sample(this.clip, this.time, this.pose);
    // Whoever stands there with a raised weapon still breathes
    if (this.clip.hold && this.time > this.clip.length) this.pose.breath += Math.sin((this.time - this.clip.length) * 2.4) * 0.7;
    const k = this.fade ? 1 - smooth(this.faded / this.fade) : 0;
    if (!k) return;
    for (const c of CHANNELS) this.pose[c] += this.offset[c] * k;
    const t = Math.min(1, this.faded / this.fade), drift = t * (1 - t) ** 2 * this.fade;
    for (const c of SWINGS) this.pose[c] += this.carried[c] * drift;
    // A foot that has to go somewhere else steps there. It never slides
    for (const [foot, lift] of [["footN", "liftN"], ["footF", "liftF"]] as const satisfies [Channel, Channel][]) this.pose[lift] += Math.sin(k * Math.PI) * Math.min(26, Math.abs(this.offset[foot]) * 0.4);
  }
  /** Eyes close now and then, unless the face has something to say. */
  get face(): Face | null { return faceAt(this.clip, this.time) ?? (this.blinkIn < 0 ? "blink" : null); }
}
