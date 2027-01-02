import type { Point } from "../art/pen.ts";
import { clamp, lerp, turned } from "./bend.ts";

// Hair, scarves and capes are not animated. They hang on a chain of small weights that wants to keep the shape it was
// drawn in, is late when the body moves, and flies back in the wind.

export interface Tie {
  /** Where it is tied, and where its end is, on the grid of the drawing. */
  knot: Point; end: Point;
  /** From 0 to 1: how much of the turning of the body it takes part in. Long hair hangs down whatever the head does. */
  follow: number;
  /** How strongly it returns to its shape, and how soon it comes to rest. */
  stiff: number; calm: number;
  /** How much of the wind it catches. */
  wind: number;
}
const LINKS = 4, STEP = 1 / 120, FOLD = 0.62, FLOOR = 690;
const wrap = (a: number) => Math.atan2(Math.sin(a), Math.cos(a));

export class Chain {
  /** How far each stretch is turned from the way it was drawn, from the knot to the end. The first one turns with the body. */
  readonly turns = new Float64Array(LINKS + 1);
  readonly tie: Tie;
  private readonly reach: number;
  private p: { x: number; y: number; vx: number; vy: number }[] = [];
  private left = 0;
  private clock: number;
  constructor(tie: Tie, seed = 0) { this.tie = tie; this.reach = Math.hypot(tie.end[0] - tie.knot[0], tie.end[1] - tie.knot[1]); this.clock = seed; }

  private home(i: number, at: Point, turn: number): Point {
    const { knot, end, follow } = this.tie, k = i / LINKS, [x, y] = turned((end[0] - knot[0]) * k, (end[1] - knot[1]) * k, turn * lerp(1, follow, k));
    return [at[0] + x, at[1] + y];
  }
  /** Puts it to rest at once, for a new scene. */
  settle(at: Point, turn: number): void { this.p = Array.from({ length: LINKS + 1 }, (_, i) => { const [x, y] = this.home(i, at, turn); return { x, y, vx: 0, vy: 0 }; }); this.read(at, turn); }

  /** The next step begins at rest. */
  forget(): void { this.p = []; }

  /** `at` and `turn` say where the knot is now. `wind` is how fast the air goes by, in units a second; it blows backwards when negative. */
  step(dt: number, at: Point, turn: number, wind: number): void {
    if (!this.p.length) this.settle(at, turn);
    const { stiff, calm, wind: sail } = this.tie, link = this.reach / LINKS, from = this.p[0]!, x0 = from.x, y0 = from.y, whole = Math.min(dt, 0.1) + this.left, n = Math.floor(whole / STEP);
    this.left = whole - n * STEP;
    for (let s = 1; s <= n; s++) {
      this.clock += STEP;
      const k = s / n, here: Point = [lerp(x0, at[0], k), lerp(y0, at[1], k)], gust = Math.sin(this.clock * 2.6) * 26 + Math.sin(this.clock * 4.3 + 1) * 14;
      from.x = here[0]; from.y = here[1];
      for (let i = 1; i <= LINKS; i++) {
        const q = this.p[i]!, [hx, hy] = this.home(i, here, turn), soft = 1 - (i / LINKS) * 0.55;
        q.vx += ((hx - q.x) * stiff * soft - q.vx * calm + (wind + gust) * sail) * STEP;
        q.vy += ((hy - q.y) * stiff * soft - q.vy * calm + Math.sin(this.clock * (Math.abs(wind) > 200 ? 17 : 3.1) - i * 1.1) * (Math.abs(wind) * 0.5 + 24) * sail) * STEP;
        q.x += q.vx * STEP; q.y += q.vy * STEP;
        // Nothing hangs through the ground, not even on somebody who lies there
        if (q.y > FLOOR) { q.y = FLOOR; q.vy = Math.min(0, q.vy); q.vx *= 0.9; }
        // It cannot be longer than it was drawn
        const up = this.p[i - 1]!, dx = q.x - up.x, dy = q.y - up.y, d = Math.hypot(dx, dy) || 1, fix = clamp(d, link * 0.9, link * 1.04) / d;
        if (fix !== 1) { const nx = up.x + dx * fix, ny = up.y + dy * fix; q.vx += (nx - q.x) * 0.35 / STEP * 0.2; q.vy += (ny - q.y) * 0.35 / STEP * 0.2; q.x = nx; q.y = ny; }
      }
    }
    this.read(at, turn);
  }
  private read(at: Point, turn: number): void {
    const { knot, end } = this.tie, drawn = Math.atan2(end[1] - knot[1], end[0] - knot[0]);
    this.turns[0] = turn;
    let [x, y] = at;
    // Nothing folds: each stretch may only turn a little further than the one before
    for (let i = 1; i <= LINKS; i++) { const q = this.p[i]!; this.turns[i] = this.turns[i - 1]! + clamp(wrap(Math.atan2(q.y - y, q.x - x) - drawn - this.turns[i - 1]!), -FOLD, FOLD); x = q.x; y = q.y; }
  }
}
