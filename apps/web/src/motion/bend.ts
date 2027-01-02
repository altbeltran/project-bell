import type { Point } from "../art/pen.ts";

// How a flat drawing bends. Every function here takes the corners of a grid as they were drawn and writes where they
// are now. No pictures and no PixiJS: only points, so that tests can look at every one of them.

/** Angles are measured from straight down. A limb that points forwards, to the right, has a quarter turn. */
export const down = (a: number): Point => [Math.sin(a), Math.cos(a)];
/** What was to the right of a limb that hung straight down. */
const across = (a: number): Point => [Math.cos(a), -Math.sin(a)];
export const RAD = Math.PI / 180;
export const clamp = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v));
export const smooth = (t: number) => { const k = clamp(t, 0, 1); return k * k * (3 - 2 * k); };
export const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
/** Turns `p` around `at`. Clockwise on the screen is positive here, as in PixiJS. */
export const turned = (x: number, y: number, by: number): Point => { const c = Math.cos(by), s = Math.sin(by); return [x * c - y * s, x * s + y * c]; };

export interface Grid { points: Float32Array; uvs: Float32Array; indices: Uint32Array }
/** A net over the rectangle [x, y, width, height], with a line at each of `cols` and `rows`. They lie closer together where the drawing bends. */
export function gridOf([x, y, w, h]: readonly [number, number, number, number], cols: readonly number[], rows: readonly number[]): Grid {
  const points: number[] = [], uvs: number[] = [], indices: number[] = [];
  for (const [r, py] of rows.entries()) for (const [c, px] of cols.entries()) {
    points.push(px, py);
    uvs.push((px - x) / w, (py - y) / h);
    if (r && c) { const b = r * cols.length + c, a = b - cols.length; indices.push(a - 1, a, b, a - 1, b, b - 1); }
  }
  return { points: new Float32Array(points), uvs: new Float32Array(uvs), indices: new Uint32Array(indices) };
}
export const evenly = (from: number, to: number, n: number) => Array.from({ length: n + 1 }, (_, i) => from + ((to - from) * i) / n);

/**
 * How far a row reaches on the inside of a bend. Rows would cross each other there. So they end where the two halves of
 * the limb meet, and only the row in the middle goes out to the corner: that closes the fold as skin and cloth do.
 * `from` leads from the joint to the middle of the row, `a` is its direction, and `own` that of its bone (none for the middle row).
 */
function crease(half: number, a1: number, a2: number, a: number, from: Point, own: number | null): number {
  if (Math.abs(a2 - a1) < 0.12) return 1;
  const way = Math.sign(a2 - a1), dot = (p: Point, q: Point) => p[0] * q[0] + p[1] * q[1], row = across(a), middle = down((a1 + a2) / 2), side = across(own ?? a1);
  const edge = (half - way * dot(from, side)) / Math.max(0.2, dot(row, side)), meet = own !== null ? -dot(from, middle) / (way * dot(row, middle)) : Infinity;
  return clamp(Math.min(edge, meet > 0 ? meet : Infinity) / half, 0.3, 2);
}

/**
 * A limb as it was drawn: hanging straight down from `top`, with the lengths of its bones and how round each joint is.
 * `half` is half its width at a joint. Joints that have one fold on the inside.
 */
export interface LimbBind { top: Point; bones: readonly number[]; round: readonly number[]; half?: readonly number[] }

/**
 * Bends a limb. The middle line runs through the joints in an arc, and every row of the grid stays square to it, so that
 * a sleeve keeps its width in the bend. The outside of a joint is pushed out a little, where the bone would be.
 * `angles` has one more entry than there are joints between bones.
 */
export function bendLimb(from: Float32Array, to: Float32Array, { top, bones, round, half }: LimbBind, [rx, ry]: Point, angles: readonly number[], long: readonly number[] = bones): void {
  const joints: Point[] = [[rx, ry]], starts = [0];
  for (const [i, l] of bones.entries()) { const [dx, dy] = down(angles[i]!), [x, y] = joints[i]!; joints.push([x + dx * long[i]!, y + dy * long[i]!]); starts.push(starts[i]! + l); }
  // A bone that comes towards us looks shorter: only its straight part does, so that it still meets its joints
  const onBone = (i: number, along: number): number => {
    const l = bones[i], now = long[i]; if (l === undefined || now === undefined || l === now) return along;
    const lo = i > 0 ? round[i - 1]! : 0, hi = i < angles.length - 1 ? round[i]! : 0; return lo + ((along - lo) * Math.max(1, now - hi - lo)) / (l - hi - lo);
  };
  // Every row of the grid has one middle, one direction and one bend. They are worked out once for the whole row
  let row = NaN, x = 0, y = 0, ax = 1, ay = 0, bend = 0, swell = 0, inner = 1;
  for (let v = 0; v < from.length; v += 2) {
    const side = from[v]! - top[0], u = from[v + 1]! - top[1];
    if (u !== row) {
      row = u;
      // Which bone is this on, and is it inside the arc of a joint?
      let bone = 0;
      while (bone < angles.length - 1 && u > starts[bone + 1]!) bone++;
      let a = angles[bone]!;
      const near = bone > 0 && u - starts[bone]! < round[bone - 1]! ? bone : bone < angles.length - 1 && starts[bone + 1]! - u < round[bone]! ? bone + 1 : 0;
      bend = swell = 0; inner = 1;
      if (near) {
        const r = round[near - 1]!, a1 = angles[near - 1]!, a2 = angles[near]!, t = clamp((u - starts[near]! + r) / (2 * r), 0, 1), [jx, jy] = joints[near]!, d1 = down(a1), d2 = down(a2), k1 = (1 - t) * (1 - t), k2 = t * t;
        x = jx - d1[0] * r * k1 + d2[0] * r * k2; y = jy - d1[1] * r * k1 + d2[1] * r * k2;
        a = lerp(a1, a2, smooth(t)); bend = a2 - a1;
        swell = Math.sin(t * Math.PI) * Math.min(1, Math.abs(bend) / 1.6);
        inner = half?.[near - 1] ? crease(half[near - 1]!, a1, a2, a, [x - jx, y - jy], Math.abs(t - 0.5) < 0.03 ? null : t < 0.5 ? a1 : a2) : 1 - 0.12 * swell;
      } else { const [jx, jy] = joints[bone]!, d = down(a), along = onBone(bone, u - starts[bone]!); x = jx + d[0] * along; y = jy + d[1] * along; }
      [ax, ay] = across(a);
    }
    const wide = Math.sign(side) !== Math.sign(bend) ? 1 + 0.3 * swell : inner;
    to[v] = x + ax * side * wide; to[v + 1] = y + ay * side * wide;
  }
}

/** Where the toes bend, seen from the ankle of a drawn leg. */
export const BALL: Point = [52, 50];
/**
 * The toes stay on the ground while the heel rises. `ankle` is where the ankle was drawn, `end` where it is now, and
 * `tip` the angle of the foot. In the air they follow the foot, as far as there is room under them.
 */
export function bendToes(from: Float32Array, to: Float32Array, ankle: Point, end: Point, tip: number, ground: number): void {
  if (tip >= 0) return;
  const [ax, ay] = across(tip), [dx, dy] = down(tip), x = end[0] + ax * BALL[0] + dx * BALL[1], y = end[1] + ay * BALL[0] + dy * BALL[1], free = Math.asin(clamp((ground - y) / 27, 0, 1)), turn = clamp(tip + free, -0.72, 0);
  for (let v = 0; v < from.length; v += 2) {
    const over = from[v]! - ankle[0] - BALL[0], high = from[v + 1]! - ankle[1] - BALL[1]; if (over < -40 || from[v + 1]! < ankle[1]) continue;
    // The sole bends at the ball of the foot, and the leather above it over a longer stretch, so that it does not fold
    const [ox, oy] = across(tip - Math.max(0, Math.sign(over)) * turn), [hx, hy] = down(tip - turn * smooth((over + 40) / 50));
    to[v] = x + ox * over + hx * high; to[v + 1] = y + oy * over + hy * high;
  }
}

/** The trunk: hips, a chest that leans on them, and whatever hangs below the belt. */
export interface TrunkBind { hips: Point; waist: Point; neck: Point; belt: number; ground: number }
export interface TrunkNow { hips: Point; hip: number; chest: number; /** The neck reaches from the chest to the head, whatever the angle between them. */ head: number; twist: number; breath: number; /** How far the back and the front of a skirt swing out. */ skirt: readonly [back: number, front: number] }
/** Works out once what all points of a trunk have in common, and then writes where each of them is. Points of one row come after each other. */
function trunkOf({ hips, waist, neck, belt, ground }: TrunkBind, now: TrunkNow): (x: number, y: number, to: Float32Array | [number, number], v: number) => void {
  const hc = Math.cos(now.hip), hs = Math.sin(now.hip), sx = waist[0] - hips[0], sy = waist[1] - hips[1], wx = now.hips[0] + sx * hc - sy * hs, wy = now.hips[1] + sx * hs + sy * hc, narrow = 0.07 * Math.abs(now.twist);
  let row = NaN, high = 0, c = 1, s = 0, k = 0;
  return function put(x, y, to, v) {
    if (y < neck[1]) {
      put(neck[0], neck[1], to, v);
      const a = lerp(now.hip + now.chest, now.head, smooth((neck[1] - y) / 23) * 0.8), nc = Math.cos(a), ns = Math.sin(a), dx = x - neck[0], dy = y - neck[1];
      to[v] = to[v]! + dx * nc - dy * ns; to[v + 1] = to[v + 1]! + dx * ns + dy * nc;
      return;
    }
    if (y !== row) { row = y; high = clamp((waist[1] - y) / 114, 0, 1); const a = now.hip + now.chest * smooth((waist[1] + 12 - y) / 58); c = Math.cos(a); s = Math.sin(a); k = smooth((y - belt) / 90); }
    if (y <= belt) {
      // The chest turns towards us or away: it gets a little narrower and its middle moves
      const px = (x - waist[0]) * (1 - narrow * high + now.breath * 0.006 * high) + now.twist * 9 * high, py = y - now.breath * 2.4 * high - waist[1];
      to[v] = wx + px * c - py * s; to[v + 1] = wy + px * s + py * c;
      return;
    }
    // Below the belt the cloth hangs from the hips and is pushed by the legs
    const t = clamp((x - hips[0] + 48) / 96, 0, 1), swing = lerp(now.skirt[0], now.skirt[1], smooth(t)), len = y - belt, a = lerp(now.hip, -swing, k), dx = x - hips[0], dy = belt - hips[1];
    let ox = now.hips[0] + dx * hc - dy * hs - len * Math.sin(a), oy = now.hips[1] + dx * hs + dy * hc + len * Math.cos(a);
    // A long robe does not go into the ground. It lies down on it, and spreads
    const under = oy - (ground - 26);
    if (under > 0) { oy = ground - 26 + 24 * (1 - Math.exp(-under / 24)); ox += (t - 0.5) * Math.min(under, 60) * 0.7; }
    to[v] = ox; to[v + 1] = oy;
  };
}
/** Where a point of the trunk is now. Shoulders and neck are found the same way, so nothing ever comes apart. */
export function trunkPoint(bind: TrunkBind, now: TrunkNow, x: number, y: number): Point { const to: [number, number] = [0, 0]; trunkOf(bind, now)(x, y, to, 0); return to; }
export function bendTrunk(from: Float32Array, to: Float32Array, bind: TrunkBind, now: TrunkNow): void {
  const put = trunkOf(bind, now);
  for (let v = 0; v < from.length; v += 2) put(from[v]!, from[v + 1]!, to, v);
}

/** The middle line of the cloth that is being bent. One for all of them, because this happens for every figure in every frame. */
const LINE = new Float64Array(34);

/**
 * Hair, a scarf or a cape. The line from the knot to the end becomes a curve, and everything beside it stays beside it, so
 * cloth keeps its width however it blows. `turns` say how far each stretch of it is turned, from the knot outwards.
 */
export function bendCloth(from: Float32Array, to: Float32Array, knot: Point, end: Point, at: Point, turns: ArrayLike<number>): void {
  const reach = Math.hypot(end[0] - knot[0], end[1] - knot[1]), ax = (end[0] - knot[0]) / reach, ay = (end[1] - knot[1]) / reach, n = 16, last = turns.length - 1, [kx, ky] = knot;
  const turnAt = (k: number) => { const s = clamp(k, 0, 1) * last, i = Math.min(last - 1, Math.floor(s)); return lerp(turns[i]!, turns[i + 1]!, s - i); };
  LINE[0] = at[0]; LINE[1] = at[1];
  for (let i = 1; i <= n; i++) { const a = turnAt((i - 0.5) / n), c = Math.cos(a), s = Math.sin(a), dx = (ax * reach) / n, dy = (ay * reach) / n; LINE[i * 2] = LINE[i * 2 - 2]! + dx * c - dy * s; LINE[i * 2 + 1] = LINE[i * 2 - 1]! + dx * s + dy * c; }
  for (let v = 0; v < from.length; v += 2) {
    const x = from[v]! - kx, y = from[v + 1]! - ky, along = x * ax + y * ay, side = y * ax - x * ay, k = along / reach, a = turnAt(k), s = clamp(k, 0, 1) * n, i = Math.min(n - 1, Math.floor(s)), p = i * 2;
    // Before the knot and after the end it goes straight on
    const over = k < 0 ? along : k > 1 ? along - reach : 0, ox = ax * over - ay * side, oy = ay * over + ax * side, c = Math.cos(a), z = Math.sin(a);
    to[v] = lerp(LINE[p]!, LINE[p + 2]!, s - i) + ox * c - oy * z; to[v + 1] = lerp(LINE[p + 1]!, LINE[p + 3]!, s - i) + ox * z + oy * c;
  }
}

/** A long cloak does not go through the ground. What is too long for it lies there. */
export function layDown(to: Float32Array, ground = 706): void { for (let v = 1; v < to.length; v += 2) if (to[v]! > ground) to[v] = ground + (to[v]! - ground) * 0.12; }

/** A neck: what was drawn between two points goes from one to the other, wherever they are now, and turns with both of them. */
export function bendNeck(from: Float32Array, to: Float32Array, [a, b]: readonly [Point, Point], [p, q]: readonly [Point, Point], [ta, tb]: readonly [number, number]): void {
  const reach = Math.hypot(b[0] - a[0], b[1] - a[1]), ax = (b[0] - a[0]) / reach, ay = (b[1] - a[1]) / reach, now = Math.hypot(q[0] - p[0], q[1] - p[1]), [ux, uy] = turned(ax * now, ay * now, ta), [vx, vy] = turned(ax * now, ay * now, tb);
  for (let v = 0; v < from.length; v += 2) {
    const x = from[v]! - a[0], y = from[v + 1]! - a[1], along = x * ax + y * ay, side = y * ax - x * ay, k = clamp(along / reach, 0, 1), k2 = k * k, k3 = k2 * k, turn = lerp(ta, tb, smooth(k)), over = along < 0 ? along : along > reach ? along - reach : 0;
    const [ox, oy] = turned(ax * over - ay * side, ay * over + ax * side, turn), h1 = 2 * k3 - 3 * k2 + 1, h2 = k3 - 2 * k2 + k, h3 = 3 * k2 - 2 * k3, h4 = k3 - k2;
    to[v] = h1 * p[0] + h2 * ux + h3 * q[0] + h4 * vx + ox; to[v + 1] = h1 * p[1] + h2 * uy + h3 * q[1] + h4 * vy + oy;
  }
}

/** Fire is never still: waves run through what `bendCloth` has bent, from the knot to the tips, and it grows and shrinks. */
export function flicker(from: Float32Array, to: Float32Array, knot: Point, end: Point, clock: number, wild: number): void {
  const reach = Math.hypot(end[0] - knot[0], end[1] - knot[1]), ax = (end[0] - knot[0]) / reach, ay = (end[1] - knot[1]) / reach;
  for (let v = 0; v < from.length; v += 2) {
    const x = from[v]! - knot[0], y = from[v + 1]! - knot[1], k = clamp((x * ax + y * ay) / reach, 0, 1.3), side = (y * ax - x * ay) / reach, w = k ** 1.4 * wild;
    const across = Math.sin(k * 6.5 - clock * 12 + side * 3) * 0.075 * w * reach, along = (Math.sin(clock * 9 + side * 7) * 0.06 + Math.sin(clock * 15.7 - side * 11) * 0.035) * w * reach;
    to[v] = to[v]! - ay * across + ax * along; to[v + 1] = to[v + 1]! + ax * across + ay * along;
  }
}

/**
 * A wing. It turns around the line where it is fastened, so from the side it gets narrower as it closes, and it turns with
 * its root. `raise` lifts it, `fold` closes it (a quarter turn is edge on), `late` is how far the tip hangs behind.
 */
export function bendWing(from: Float32Array, to: Float32Array, root: Point, tip: Point, at: Point, raise: number, fold: number, late: number): void {
  const reach = Math.hypot(tip[0] - root[0], tip[1] - root[1]), ax = (tip[0] - root[0]) / reach, ay = (tip[1] - root[1]) / reach, n = 12, line: [out: number, deep: number, turn: number][] = [[0, 0, 0]];
  // The bones of the wing in depth: seen from the side only the part counts that does not come towards us
  for (let i = 1; i <= n; i++) { const k = (i - 0.5) / n, a = fold + late * 0.9 * k * k, [o, d] = line[i - 1]!; line.push([o + (Math.cos(a) * reach) / n, d + (Math.sin(a) * reach) / n, late * 0.55 * k * k]); }
  for (let v = 0; v < from.length; v += 2) {
    const x = from[v]! - root[0], y = from[v + 1]! - root[1], along = x * ax + y * ay, side = y * ax - x * ay, k = along / reach, s = clamp(k, 0, 1) * n, i = Math.min(n - 1, Math.floor(s)), p = line[i]!, q = line[i + 1]!, t = s - i;
    const over = k < 0 ? along : k > 1 ? (along - reach) * Math.cos(fold + late * 0.9) : 0, outward = lerp(p[0], q[0], t) + over, deep = lerp(p[1], q[1], t), turn = raise + lerp(p[2], q[2], t);
    // What comes towards us or goes away is a little lower or higher on the picture
    const [ox, oy] = turned(ax * outward - ay * side, ay * outward + ax * side, turn);
    to[v] = at[0] + ox; to[v + 1] = at[1] + oy + deep * 0.16;
  }
}

/** Finds room for pictures in rows on one sheet, the tallest first. Between them stays a gap, so that none shows the edge of its neighbour. */
export function shelves(views: Readonly<Record<string, readonly [x: number, y: number, width: number, height: number]>>, gap = 12): { width: number; height: number; at: Record<string, Point> } {
  const list = Object.entries(views).sort((a, b) => b[1][3] - a[1][3]), widest = Math.max(...list.map(([, v]) => v[2])), room = Math.max(widest + gap * 2, Math.sqrt(list.reduce((sum, [, v]) => sum + (v[2] + gap) * (v[3] + gap), 0)) * 1.1);
  const at: Record<string, Point> = {};
  let x = gap, y = gap, row = 0, width = 0;
  for (const [name, [, , w, h]] of list) {
    if (x + w + gap > room && x > gap) { x = gap; y += row + gap; row = 0; }
    at[name] = [x, y]; x += w + gap; row = Math.max(row, h); width = Math.max(width, x);
  }
  return { width: Math.ceil(width), height: Math.ceil(y + row + gap), at };
}
