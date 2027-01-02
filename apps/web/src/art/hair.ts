import type { Appearance } from "@bell/content";
import { INK, dark, mix, short } from "./pen.ts";
import type { Pen, Point } from "./pen.ts";

// Hair is made of locks. A lock follows a curve that can bend twice, swells on its way and runs out into a point, and a
// second, smaller point may split off. Each brings its own shade, light and strands. Together they get one outline.

/** Where it grows, two places that pull it, its tip, half its width at the root and in the middle, and how far a second point leans out: to its left below 0, to its right above 0. */
export type Lock = readonly [x: number, y: number, x1: number, y1: number, x2: number, y2: number, tx: number, ty: number, root: number, belly: number, fork?: number];

const between = (a: Point, b: Point, t: number): Point => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
type Curve = readonly [Point, Point, Point, Point];
const on = ([a, b, c, d]: Curve, t: number): Point => { const u = 1 - t, k = [u * u * u, 3 * u * u * t, 3 * u * t * t, t * t * t] as const; return [a[0] * k[0] + b[0] * k[1] + c[0] * k[2] + d[0] * k[3], a[1] * k[0] + b[1] * k[1] + c[1] * k[2] + d[1] * k[3]]; };
/** The piece of a curve from `s` to `e`. */
const piece = (q: Curve, s: number, e: number): Curve => {
  const cut = ([a, b, c, d]: Curve, t: number): [Curve, Curve] => { const ab = between(a, b, t), bc = between(b, c, t), cd = between(c, d, t), l = between(ab, bc, t), r = between(bc, cd, t), m = between(l, r, t); return [[a, ab, l, m], [m, r, cd, d]]; };
  const rest = s ? cut(q, s)[1] : q; return e < 1 ? cut(rest, (e - s) / (1 - s))[0] : rest;
};
const back = ([a, b, c, d]: Curve): Curve => [d, c, b, a];

/** Writes an outline with as few letters as it can, each point seen from the one before. `fine` says into how many steps a unit is cut. */
class Line {
  d = ""; private x = 0; private y = 0; private readonly fine: number;
  constructor(fine = 2) { this.fine = fine; }
  private put(points: readonly Point[]) { let s = ""; const { x, y, fine } = this; for (const [px, py] of points) { const a = Math.round(px * fine) - x, b = Math.round(py * fine) - y; s += (s && a >= 0 ? " " : "") + short(a / fine) + (b >= 0 ? " " : "") + short(b / fine); } const last = points.at(-1)!; this.x = Math.round(last[0] * fine); this.y = Math.round(last[1] * fine); this.d += s; return this; }
  from(p: Point) { this.x = this.y = 0; this.d += "M"; return this.put([p]); }
  to(p: Point) { this.d += "l"; return this.put([p]); }
  bow(c: Point, p: Point) { this.d += "q"; return this.put([c, p]); }
  along([, b, c, d]: Curve) { this.d += "c"; return this.put([b, c, d]); }
  get shut() { return `${this.d}Z`; }
}

/** A lock as curves: 0 is the middle, -1 its left edge and 1 its right edge, seen from the root. `by` makes it larger on every side. As a dark copy behind itself it is an outline that runs out with the tip, as a brush does. */
function shapeOf([x, y, x1, y1, x2, y2, ex, ey, thin, wide, fork = 0]: Lock, by = 0) {
  const normal = (a: Point, b: Point): Point => { const dx = b[0] - a[0], dy = b[1] - a[1], l = Math.hypot(dx, dy) || 1; return [-dy / l, dx / l]; }, [ny, nx] = normal([x2, y2], [ex, ey]), tx = ex + nx * by * 1.9, ty = ey - ny * by * 1.9, root = thin + by, n2 = normal([x1, y1], [ex, ey]);
  // The tip moves ahead. Where a lock turns, that would pull its outline to one side, so the place before the tip moves back as far
  const pull = (tx - ex) * n2[0] + (ty - ey) * n2[1], p = [[x, y], [x1, y1], [x2 - n2[0] * pull, y2 - n2[1] * pull], [tx, ty]] as const;
  const n0 = normal(p[0], p[1]), n1 = normal(p[0], [x2, y2]), m = normal(p[1], [x2, y2]), to = (n: Point) => n[0] * m[0] + n[1] * m[1];
  // Where a lock turns sharply, its edges have to move further to stay as far away
  const belly = wide + by / Math.max(0.42, to(n0) * 0.12 + to(n1) * 0.48 + to(n2) * 0.3), off = (q: Point, n: Point, by: number): Point => [q[0] + n[0] * by, q[1] + n[1] * by];
  const lanes = new Map<number, Curve>(), lane = (a: number): Curve => { let q = lanes.get(a); if (!q) lanes.set(a, (q = [off(p[0], n0, root * a), off(p[1], n1, belly * 1.28 * a), off(p[2], n2, belly * 0.8 * a), p[3]])); return q; };
  /** The second point: where it leaves the edge, how it gets there, its tip and the notch beside it. */
  const second = (side: number) => { const own = lane(side), lean = wide * Math.abs(fork), at = on(own, 0.84), far = off(at, n2, side * (lean + by)), hip = on(own, 0.72), deep = on(lane(side * 0.3), 0.7); return { own, hip, out: off(hip, n2, side * (lean * 0.3 + by * 0.8)), tip: [far[0] + nx * by * 2, far[1] - ny * by * 2] as Point, notch: [deep[0] + nx * by, deep[1] - ny * by] as Point }; };
  /** One edge from `t` to the tip, with the second point if it has one there. */
  const edge = (line: Line, side: number, t = 0) => {
    if (!fork || Math.sign(fork) !== side) return line.along(piece(lane(side), t, 1));
    const { own, hip, out, tip, notch } = second(side);
    return line.along(piece(own, t, 0.56)).bow(out, tip).bow(between(hip, notch, 0.55), notch).bow(on(lane(side * 0.5), 0.86), p[3]);
  };
  const outline = () => edge(new Line(5).from(lane(-1)[0]), -1);
  const tail = (line: Line, side: number) => {
    if (!fork || Math.sign(fork) !== side) return line.along(back(lane(side)));
    const { own, hip, out, tip, notch } = second(side);
    return line.bow(on(lane(side * 0.5), 0.86), notch).bow(between(hip, notch, 0.55), tip).bow(out, on(own, 0.56)).along(back(piece(own, 0, 0.56)));
  };
  // The light comes from the upper right
  const lit = n1[0] * 0.55 - n1[1] * 0.83;
  return { lane, edge, outline: () => tail(outline(), 1), lit: Math.abs(lit), sunny: lit < 0 ? -1 : 1, forked: Math.sign(fork), long: Math.hypot(tx - x, ty - y), wide: belly * 2 };
}
/** The outline of one lock, moved a little if asked. The fringe throws its shadow on the face this way. */
export const lockPath = ([x, y, x1, y1, x2, y2, tx, ty, ...rest]: Lock, dx = 0, dy = 0): string => shapeOf([x + dx, y + dy, x1 + dx, y1 + dy, x2 + dx, y2 + dy, tx + dx, ty + dy, ...rest]).outline().shut;
/** A place on a lock, and half its width there. */
export const onLock = (lock: Lock, t: number): { at: Point; half: number } => { const { lane } = shapeOf(lock), a = on(lane(-1), t), b = on(lane(1), t); return { at: between(a, b, 0.5), half: Math.hypot(a[0] - b[0], a[1] - b[1]) / 2 }; };

export interface HairPaint { base: string; shade: string; deep: string; glow: string; shine: string; line: string; /** The colour from the top of the head to the ends. */ fall: string }
export const hairPaint = (hair: string): HairPaint => {
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(hair.slice(i, i + 2), 16)) as [number, number, number], black = r + g + b < 250, white = Math.min(r, g, b) > 200;
  // Golden hair turns amber in the shade. Mixed with violet it would look like mud
  const golden = g > 150 && r - b > 90, into = golden ? "#b0521f" : white ? "#7d76b8" : "#1f1148", by = golden ? 0.36 : white ? 0.38 : black ? 0.34 : 0.3;
  const shade = mix(hair, into, by), glow = black ? mix(hair, "#7a8cf0", 0.34) : mix(hair, white ? "#ffffff" : "#ffe2b0", white ? 0.7 : 0.3);
  return {
    base: hair, shade, deep: mix(hair, golden ? "#7a3016" : into, by + (white ? 0.24 : 0.28)), glow, shine: black ? mix(hair, "#b9c6ff", 0.7) : mix(hair, "#ffffff", white ? 1 : 0.66), line: mix(dark(hair, white ? 0.5 : 0.66), INK, white ? 0.1 : 0.35),
    fall: `<linearGradient id="fall" gradientUnits="userSpaceOnUse" x1="292" y1="44" x2="196" y2="262"><stop stop-color="${mix(hair, glow, 0.5)}"/><stop offset=".42" stop-color="${hair}"/><stop offset="1" stop-color="${mix(hair, shade, 0.5)}"/></linearGradient>`,
  };
};
/** A stroke with two sharp ends along a piece of a curve. */
const gleam = (line: Line, [a, b, c, d]: Curve, wide: number): Line => {
  const dx = d[0] - a[0], dy = d[1] - a[1], l = Math.hypot(dx, dy) || 1, x = (-dy / l) * wide, y = (dx / l) * wide;
  return line.from(a).along([a, [b[0] + x, b[1] + y], [c[0] + x * 0.7, c[1] + y * 0.7], d]).along([d, [c[0] - x * 0.3, c[1] - y * 0.3], [b[0] - x * 0.3, b[1] - y * 0.3], a]);
};

interface Way { /** Covers the roots. */ cap?: string; /** Hair that lies in the shadow of the head. */ all?: boolean; /** How many locks at the beginning stand off from the head, so that the contour of the whole head is their outline. */ free?: number; /** Smooth hair, with a ring of light. */ ring?: boolean; /** The heavy outline of hair that hangs behind everything. */ heavy?: boolean; /** Drawn a second time, so the contour has it already. */ again?: boolean }
/** Everything shares one outline, then the locks are painted one over the other. */
export function drawLocks(p: Pen, locks: readonly Lock[], paint: HairPaint, { cap = "", all = false, free = 0, ring = false, heavy = false, again = false }: Way = {}): void {
  const shapes = locks.map((l) => shapeOf(l)), paths = shapes.map((s) => s.outline().d), base = all ? paint.shade : "url(#fall)", fill = (d: string, color: string) => (d ? `<path d="${d}" fill="${color}"/>` : "");
  const around = (some: readonly Lock[], by: number) => some.map((l) => shapeOf(l, by).outline().shut).join("");
  if (!all) p.add(paint.fall);
  if (!heavy && !again) {
    if (cap) p.behind(cap, true);
    // Locks over the face are far from the contour of the head
    const outer = around(locks.filter(([, , x1, , x2, , tx, ty], i) => i < free || Math.min(x1, x2, tx) < 212 || Math.max(x1, x2, tx) > 284 || ty > 190), 3.1);
    if (outer) p.around(outer);
  }
  const inked = around(locks.slice(free), heavy ? 2.6 : 2);
  if (cap) p.add(`<path d="${cap}" fill="${INK}" stroke="${INK}" stroke-width="${heavy ? 5.2 : 4}"/>`);
  if (inked) p.add(`<path d="${inked}"${heavy ? ' transform="translate(-.8 .9)"' : ""} fill="${INK}"/>`);
  if (cap) p.add(fill(cap, base));
  p.add('<g stroke-linecap="round">');
  for (const [i, { lane, edge, lit, sunny, forked, long, wide }] of shapes.entries()) {
    const shady = -sunny, split = forked === shady; let out = fill(paths[i]!, base);
    /** A crescent along one edge, from `s` to `e`. It begins as a point, so that nobody sees where the lock was put on. */
    const crescent = (side: number, inner: number, s: number, e = 1) => { const from = on(lane(side), s), [, b, c, d] = back(piece(lane(inner), s, e)), rim = piece(lane(side), s, e), line = new Line().from(from); return (e === 1 ? edge(line, side, s) : line.along(rim)).along([d, b, between(c, rim[1], 0.45), from]).shut; };
    if (!all) {
      out += fill(crescent(shady, shady * 0.02, 0.05), paint.shade) + fill(split ? crescent(shady, shady * 0.45, 0.12, 0.6) : crescent(shady, shady * 0.46, 0.12), paint.deep);
      if (wide > 9) out += fill(crescent(sunny, sunny * 0.68, 0.14, forked === sunny ? 0.56 : 0.95), paint.glow);
      // Smooth hair around the head catches the light in a broken ring, on one strand after the other
      if (i < free && long > 90 && ring) { const s = new Line(); for (const [k, across] of [0.86, 0.66, 0.46, 0.24, 0.02, -0.24].entries()) { const t = 0.27 + [0.03, -0.01, 0.05, 0, 0.06, 0.03][k]!; gleam(s, piece(lane(sunny * across), t, t + [0.09, 0.19, 0.12, 0.2, 0.1, 0.07][k]!), [1.5, 2.6, 1.8, 2.6, 1.7, 1.2][k]!); } out += fill(s.shut, paint.shine); }
      // One broad gleam where the lock turns to the sun, and a small one beside it
      else if (long > 30 && wide > 15 && lit > 0.3) { const s = gleam(new Line(), piece(lane(sunny * 0.48), 0.24, 0.6), Math.min(5, wide * 0.12)); if (wide > 24) gleam(s, piece(lane(sunny * 0.16), 0.32, 0.5), 2); out += fill(s.shut, paint.shine); }
    }
    // A few strands, never evenly spaced
    if (long > 38 && wide > 14) out += `<path d="${new Line().from(on(lane(shady * 0.3), 0.14)).along(piece(lane(shady * 0.3), 0.14, 0.8)).d}${wide > 26 ? new Line().from(on(lane(sunny * 0.3), 0.56)).along(piece(lane(sunny * 0.3), 0.56, 0.88)).d : ""}" fill="none" stroke="${paint.deep}" stroke-width="1.3"/>`;
    // The line between two locks starts below the root, so that the lock seems to grow out of the head
    p.add(`${out}<path d="${edge(new Line().from(on(lane(shady), 0.16)), shady, 0.16).d}" fill="none" stroke="${paint.line}" stroke-width="1.7"/>`);
  }
  p.add("</g>");
}
/** Locks that were drawn with the rest of the hair, once more over an ear or a band. Only what lies below `edge` is drawn, so that no root shows. The opacity makes the browser cut them all at once. One by one, each would leave a thin line along the edge. */
export function drawOver(p: Pen, id: string, edge: string, locks: readonly Lock[], paint: HairPaint): void {
  p.add(`<clipPath id="${id}"><path d="${edge}V300H120Z"/></clipPath><g clip-path="url(#${id})" opacity=".999">`);
  drawLocks(p, locks, paint, { again: true });
  p.add("</g>");
}
/** A plait from the nape down over the shoulder: two strands that fall over each other in turn. */
export function drawPlait(p: Pen, { base, shade, deep, glow, shine }: HairPaint, cord: string): void {
  const at = (i: number): Point => [203 - Math.sin(i * 0.62) * 5 - i * 0.4, 196 + i * 23.5], fill = (line: Line, color: string, more = "") => `<path d="${line.shut}" fill="${color}"${more}/>`;
  const end = new Line().from([194, 376]).along([[194, 376], [188, 392], [186, 404], [176, 424]]).bow([192, 417], [198, 430]).bow([203, 415], [214, 414]).along([[214, 414], [208, 400], [208, 390], [206, 376]]);
  p.behind(end.shut).add(fill(end, base, ` stroke="${INK}" stroke-width="2.6" stroke-linejoin="round"`) + fill(new Line().from([194, 376]).along([[194, 376], [188, 392], [186, 404], [176, 424]]).bow([192, 417], [198, 430]).bow([195, 400], [201, 376]), shade));
  let all = "";
  for (let i = 7; i >= 0; i--) for (const side of i % 2 ? [1, -1] : [-1, 1]) {
    const [x, y] = at(i), [nx, ny] = at(i + 1), w = (18.5 - i * 1.1) * side, lobe = new Line().from([x - w * 0.16, y + 7]);
    lobe.along([[0, 0], [x + w * 0.35, y - 11], [x + w * 1.16, y - 5], [x + w, y + 11]]).along([[0, 0], [x + w * 0.84, y + 24], [nx + w * 0.2, ny + 6], [nx - w * 0.14, ny + 10]]).along([[0, 0], [nx - w * 0.02, ny], [x + w * 0.1, y + 16], [x - w * 0.16, y + 7]]);
    const edge = new Line().from([x + w * 0.1, y + 3]).along([[0, 0], [x + w * 0.5, y - 5], [x + w * 1.02, y - 1], [x + w * 0.88, y + 10]]).along([[0, 0], [x + w * 0.8, y + 4], [x + w * 0.5, y + 1], [x + w * 0.1, y + 3]]);
    all += lobe.shut; p.add(fill(lobe, side < 0 ? shade : base, ` stroke="${INK}" stroke-width="2.4" stroke-linejoin="round"`) + fill(edge, side < 0 ? base : glow) + (side < 0 ? "" : fill(new Line().from([x + w * 0.44, y + 2]).bow([x + w * 0.84, y + 2], [x + w * 0.72, y + 12]).bow([x + w * 0.66, y + 6], [x + w * 0.44, y + 2]), shine)));
    p.add(`<path d="${new Line().from([x + w * 0.22, y + 9]).bow([x + w * 0.56, y + 12], [nx + w * 0.16, ny + 1]).d}" fill="none" stroke="${deep}" stroke-width="1.3"/>`);
  }
  p.behind(all);
  const wound = "M190 369H211M190 375.5H211M190 382H211"; p.line(wound, 7.4, INK).line(wound, 4.4, cord);
}

type Style = Appearance["hair"];
/** Under spikes, and under hats that press the hair down. */
const LOW = "M202 168C189 118 206 77 252 74C297 75 306 112 298 146C290 122 270 110 250 112C230 114 216 134 214 164Z";
/** Smooth hair stands well off the skull, or it would look like a bowl. */
const FULL = "M199 172C183 120 206 63 252 62C300 63 312 114 301 152C293 122 272 109 250 111C230 113 216 134 213 168Z";
const COMBED = "M203 172C189 118 206 69 252 66C296 67 308 106 298 142C288 114 270 102 252 102C230 104 216 128 214 170Z";
/** Covers the skull and the roots of the fringe. */
export const CAP: Record<Style, string> = {
  "bell-tails": LOW, windswept: LOW, mane: LOW, tousled: LOW, long: FULL, bob: FULL, braid: FULL, layered: FULL, ponytail: COMBED, topknot: COMBED, "twin-tails": COMBED,
  cropped: "M205 158C196 116 212 82 252 79C292 81 302 112 295 138C286 118 268 108 250 110C232 112 218 128 214 154Z", undercut: "M238 112C226 92 240 72 264 72C298 74 306 98 300 120C284 106 260 104 238 112Z",
};
export const flatCap = (style: Style): string => (CAP[style] === FULL ? LOW : CAP[style]);

/** The two thin tails of the bell-tails. The cords and the bells are drawn onto them. */
export const BELL_TAILS: readonly Lock[] = [[212, 170, 172, 196, 150, 262, 92, 300, 12, 16], [222, 180, 190, 220, 184, 290, 132, 350, 11, 14]];

/** Behind the head and the neck. */
export const BACK: Record<Style, readonly Lock[]> = {
  "bell-tails": [...BELL_TAILS, [216, 164, 192, 190, 192, 212, 166, 230, 14, 16, -0.5]],
  windswept: [[226, 186, 202, 206, 196, 236, 168, 250, 15, 16], [214, 176, 178, 192, 164, 218, 126, 222, 17, 20, -0.5]],
  topknot: [[220, 182, 204, 196, 208, 212, 192, 226, 9, 10]],
  long: [[288, 148, 312, 210, 292, 270, 318, 334, 12, 16], [272, 160, 288, 230, 270, 300, 286, 368, 16, 20], [248, 166, 246, 250, 254, 316, 232, 398, 18, 23], [222, 152, 184, 226, 216, 312, 158, 394, 18, 24, -0.4], [212, 136, 146, 192, 188, 284, 108, 340, 18, 22, 0.45]],
  bob: [[286, 140, 310, 168, 306, 200, 292, 226, 14, 16], [262, 160, 272, 190, 270, 214, 262, 236, 20, 20], [236, 160, 228, 190, 230, 214, 226, 240, 20, 20], [212, 146, 184, 170, 188, 208, 208, 236, 16, 18]],
  braid: [[222, 170, 200, 184, 202, 206, 192, 226, 14, 15], [236, 176, 226, 196, 230, 212, 222, 228, 12, 12]],
  cropped: [[220, 180, 202, 188, 196, 200, 178, 204, 12, 12], [210, 164, 190, 172, 182, 180, 166, 178, 12, 12]],
  undercut: [],
  mane: [[288, 156, 326, 212, 302, 262, 346, 304, 15, 19, 0.5], [266, 178, 282, 240, 262, 296, 282, 350, 18, 22], [232, 184, 202, 250, 218, 326, 172, 378, 22, 28, -0.4], [214, 174, 150, 234, 176, 304, 98, 352, 22, 28, 0.5], [206, 158, 120, 186, 138, 262, 54, 284, 20, 27, -0.5]],
  tousled: [[236, 180, 232, 206, 246, 222, 232, 240, 13, 13], [220, 176, 198, 196, 204, 224, 184, 232, 14, 15], [210, 160, 178, 172, 180, 202, 158, 204, 14, 15]],
  layered: [[288, 140, 318, 184, 300, 228, 334, 250, 13, 15, 0.5], [272, 156, 292, 210, 274, 254, 300, 284, 16, 18], [244, 164, 242, 220, 250, 260, 230, 300, 18, 20], [224, 160, 196, 214, 212, 262, 174, 292, 17, 19, -0.5], [212, 146, 172, 184, 192, 236, 146, 254, 15, 18, 0.5]],
  ponytail: [[222, 176, 206, 192, 212, 208, 200, 224, 9, 10], [206, 122, 158, 140, 178, 250, 146, 322, 9, 16], [205, 118, 126, 112, 156, 262, 106, 344, 11, 22, 0.4], [204, 113, 100, 76, 142, 246, 74, 306, 12, 24, -0.4], [204, 108, 112, 40, 104, 196, 46, 236, 11, 20]],
  "twin-tails": [
    [208, 126, 168, 150, 190, 250, 156, 318, 9, 15], [207, 122, 128, 104, 168, 262, 108, 334, 11, 22, 0.4], [206, 116, 104, 62, 140, 224, 64, 276, 12, 22, -0.4],
    [296, 122, 330, 150, 314, 240, 342, 300, 8, 13], [297, 118, 366, 104, 330, 250, 384, 314, 10, 19, -0.4], [298, 113, 386, 62, 358, 212, 424, 256, 11, 19, 0.4],
  ],
};

const NAPE = "M206 150C206 90 290 90 292 150L262 196H224Z";
/** Covers the roots of the hair behind. */
export const BACK_CAP: Partial<Record<Style, string>> = {
  long: "M198 150C190 96 304 96 302 150L296 250H200Z", bob: "M198 140C196 90 302 90 300 140L294 206H202Z", braid: "M204 120H290L280 160L262 186H212Z", layered: "M198 146C194 94 302 94 300 146L288 208H206Z", mane: "M198 150C192 94 304 94 300 150L286 222H204Z",
};
export const napeOf = (style: Style): string => BACK_CAP[style] ?? NAPE;
/** Hair behind that lies in the shadow of the head. */
export const IN_SHADE: readonly Style[] = ["bob", "braid"];

/** Spikes and waves that grow out of the crown, painted before the fringe. Their roots lie well inside the head. */
export const CROWN: Record<Style, readonly Lock[]> = {
  // One wave that rolls back from the forehead, and one lock that will not lie down
  "bell-tails": [
    [208, 166, 194, 178, 180, 184, 162, 172, 14, 15], [207, 146, 182, 154, 164, 152, 142, 130, 18, 19, -0.5], [218, 124, 184, 116, 164, 104, 152, 76, 20, 21, 0.45], [234, 106, 204, 84, 190, 62, 190, 34, 21, 22],
    [290, 116, 308, 104, 318, 92, 320, 70, 11, 12], [274, 106, 282, 78, 276, 54, 248, 38, 18, 20, -0.5], [252, 102, 244, 66, 226, 50, 196, 52, 19, 20],
  ],
  windswept: [
    [206, 166, 182, 184, 160, 186, 126, 172, 16, 18], [206, 146, 170, 156, 142, 148, 106, 120, 20, 23, -0.5], [220, 122, 180, 112, 152, 92, 134, 56, 22, 25, 0.45], [292, 126, 314, 116, 330, 104, 338, 80, 13, 14], [238, 106, 206, 78, 194, 54, 196, 24, 22, 24],
    [284, 110, 300, 84, 304, 62, 296, 38, 16, 18], [262, 102, 256, 64, 246, 46, 224, 30, 21, 22, -0.45],
  ],
  mane: [
    [200, 172, 170, 200, 140, 196, 90, 226, 18, 23, -0.5], [206, 150, 160, 164, 124, 150, 66, 172, 22, 26, 0.5], [216, 128, 166, 122, 130, 100, 74, 110, 23, 27, -0.5], [294, 138, 316, 142, 328, 156, 350, 154, 11, 13], [290, 120, 316, 106, 330, 102, 346, 82, 14, 16, 0.5],
    [226, 110, 186, 82, 148, 68, 96, 64, 24, 28, 0.45], [242, 102, 212, 62, 178, 44, 132, 32, 24, 26, -0.45], [284, 108, 300, 78, 302, 56, 320, 38, 16, 18], [264, 102, 256, 60, 236, 42, 206, 24, 22, 24],
  ],
  tousled: [
    [203, 166, 184, 188, 160, 184, 158, 158, 14, 15], [206, 148, 176, 158, 148, 142, 156, 112, 18, 19], [218, 124, 184, 116, 160, 90, 182, 66, 20, 20, 0.4], [292, 128, 318, 114, 338, 124, 334, 150, 12, 13], [236, 106, 206, 84, 200, 50, 228, 38, 20, 20], [280, 108, 292, 76, 318, 66, 336, 84, 16, 17, -0.4], [258, 102, 244, 64, 260, 36, 290, 42, 20, 20],
  ],
  cropped: [
    [208, 164, 196, 172, 186, 166, 180, 152, 12, 12], [207, 146, 188, 146, 174, 132, 174, 112, 15, 15, -0.4], [218, 124, 194, 110, 188, 88, 198, 66, 17, 17], [292, 122, 308, 112, 318, 108, 330, 112, 9, 10], [238, 106, 218, 80, 222, 58, 240, 42, 18, 18, 0.45], [282, 108, 290, 86, 304, 74, 322, 76, 13, 14], [262, 102, 252, 70, 262, 52, 286, 42, 17, 18, 0.4],
  ],
  undercut: [[234, 122, 202, 86, 222, 46, 274, 42, 5, 20, -0.4], [236, 122, 218, 60, 288, 38, 324, 76, 5, 25, -0.4]],
  topknot: [
    [222, 90, 194, 96, 170, 116, 140, 122, 9, 13], [221, 86, 184, 80, 156, 92, 114, 84, 10, 17, -0.45], [224, 82, 192, 56, 160, 56, 118, 38, 11, 18, 0.45], [230, 80, 206, 50, 188, 40, 162, 18, 11, 16], [236, 78, 230, 56, 228, 40, 212, 24, 9, 12],
    [226, 88, 262, 48, 312, 70, 299, 152, 7, 14], [224, 92, 196, 96, 188, 136, 210, 184, 7, 14], [228, 90, 250, 66, 284, 74, 289, 118, 6, 12], [228, 92, 246, 78, 262, 84, 266, 107, 6, 9], [224, 94, 220, 104, 210, 124, 214, 152, 6, 9],
  ],
  long: [[256, 67, 208, 66, 180, 124, 196, 216, 6, 15], [249, 67, 298, 66, 316, 116, 304, 206, 6, 12]],
  bob: [[256, 67, 206, 65, 162, 148, 208, 228, 6, 17], [249, 67, 302, 64, 332, 140, 300, 216, 6, 13]],
  braid: [[270, 68, 214, 62, 176, 112, 204, 198, 6, 18], [270, 69, 224, 68, 196, 112, 208, 184, 6, 15], [261, 68, 302, 66, 316, 108, 304, 170, 6, 12]],
  layered: [[256, 67, 204, 62, 184, 130, 150, 176, 6, 18, -0.45], [256, 69, 208, 70, 200, 142, 178, 214, 6, 14], [249, 67, 304, 64, 304, 130, 336, 180, 6, 15, 0.45]],
  ponytail: [[206, 172, 196, 156, 194, 134, 205, 114, 9, 10], [298, 130, 300, 62, 244, 42, 200, 110, 7, 15], [282, 110, 270, 76, 236, 66, 202, 114, 9, 13], [256, 108, 246, 92, 226, 92, 204, 118, 9, 11]],
  "twin-tails": [[259, 67, 224, 62, 200, 84, 206, 126, 7, 15], [247, 67, 286, 62, 306, 84, 298, 122, 7, 13], [256, 74, 234, 80, 220, 100, 210, 132, 7, 11]],
};

/** Over the forehead, painted from first to last. */
export const FRINGE: Record<Style, readonly Lock[]> = {
  "bell-tails": [
    [290, 106, 306, 122, 310, 150, 304, 178, 10, 11], [230, 96, 212, 116, 214, 144, 224, 166, 14, 14, -0.5], [276, 92, 294, 108, 298, 132, 292, 158, 13, 14, 0.5], [258, 92, 270, 112, 276, 130, 269, 150, 15, 14], [244, 90, 232, 112, 234, 136, 250, 158, 16, 16, 0.45], [216, 96, 203, 138, 212, 168, 208, 204, 2, 9],
  ],
  windswept: [
    [286, 102, 304, 120, 312, 142, 306, 170, 11, 12], [230, 98, 210, 118, 212, 146, 224, 167, 14, 14, -0.45], [272, 92, 290, 106, 300, 130, 294, 157, 14, 15, 0.5], [246, 92, 228, 112, 230, 138, 246, 158, 14, 15, -0.45], [258, 92, 266, 112, 274, 130, 268, 152, 15, 14], [216, 98, 201, 138, 212, 166, 207, 202, 2, 9],
  ],
  topknot: [[250, 84, 226, 100, 214, 128, 221, 160, 5, 7], [262, 82, 292, 94, 306, 136, 298, 190, 7, 10, 0.5], [212, 124, 200, 152, 211, 176, 205, 208, 6, 7]],
  long: [
    [262, 68, 304, 76, 300, 150, 310, 238, 7, 12], [250, 68, 216, 78, 210, 150, 196, 252, 8, 14, -0.4], [264, 70, 288, 90, 292, 126, 295, 160, 8, 12, 0.5], [254, 70, 230, 92, 226, 126, 218, 166, 9, 13, -0.5], [260, 70, 274, 94, 276, 124, 268, 151, 9, 11], [255, 70, 246, 98, 248, 130, 240, 156, 9, 12, 0.45],
  ],
  bob: [
    [276, 76, 308, 100, 306, 156, 300, 214, 8, 11], [272, 74, 292, 96, 298, 128, 292, 159, 9, 11], [232, 78, 204, 102, 196, 160, 210, 218, 9, 13], [236, 74, 214, 98, 212, 132, 222, 164, 9, 12, -0.4], [264, 72, 280, 98, 282, 128, 274, 153, 10, 12, 0.4], [246, 72, 232, 98, 230, 130, 238, 157, 10, 12], [255, 72, 254, 98, 258, 128, 256, 153, 10, 12, -0.4],
  ],
  braid: [[272, 70, 302, 84, 306, 130, 300, 186, 7, 11, 0.45], [214, 130, 204, 158, 211, 182, 205, 212, 4, 5], [264, 70, 228, 80, 212, 116, 214, 168, 9, 14, -0.45], [270, 72, 286, 94, 290, 124, 284, 153, 8, 12], [266, 72, 240, 92, 232, 124, 236, 159, 9, 13, -0.45], [268, 72, 264, 98, 266, 126, 260, 152, 9, 13, 0.4]],
  cropped: [[284, 104, 298, 118, 302, 136, 297, 158, 9, 10], [228, 104, 210, 120, 212, 142, 223, 158, 12, 12], [270, 96, 288, 110, 292, 128, 287, 148, 12, 12, 0.45], [244, 96, 230, 114, 232, 134, 245, 149, 13, 13], [257, 96, 264, 110, 270, 126, 264, 144, 14, 13, 0.45], [216, 108, 204, 142, 212, 164, 208, 188, 2, 7]],
  undercut: [[236, 124, 234, 110, 252, 118, 250, 147, 3, 9], [236, 122, 246, 72, 312, 62, 317, 144, 5, 22], [235, 124, 242, 90, 296, 86, 301, 176, 4, 18, 0.45], [236, 123, 242, 102, 272, 106, 274, 154, 4, 12, -0.4]],
  mane: [[284, 100, 308, 124, 300, 166, 314, 214, 11, 13], [212, 110, 196, 146, 214, 180, 202, 228, 10, 11, -0.45], [230, 98, 210, 118, 212, 146, 224, 168, 14, 14, -0.45], [272, 92, 292, 108, 300, 134, 292, 160, 14, 14, 0.45], [246, 92, 230, 112, 232, 136, 246, 158, 14, 15], [260, 92, 270, 112, 272, 132, 262, 153, 15, 14, 0.4]],
  tousled: [[284, 102, 306, 116, 316, 142, 300, 164, 11, 12], [232, 98, 206, 114, 206, 146, 226, 164, 14, 14], [272, 92, 300, 104, 302, 138, 282, 155, 14, 14], [264, 92, 276, 108, 280, 136, 266, 151, 15, 14], [246, 92, 232, 110, 232, 140, 252, 155, 15, 16, 0.4], [218, 98, 197, 138, 200, 170, 216, 190, 2, 11]],
  layered: [[268, 70, 308, 84, 298, 150, 320, 204, 7, 12, 0.45], [240, 70, 204, 94, 210, 150, 186, 214, 8, 13, -0.45], [266, 70, 290, 90, 296, 126, 291, 159, 9, 12], [246, 72, 222, 96, 216, 130, 226, 165, 9, 13, -0.45], [260, 72, 274, 98, 276, 126, 268, 151, 10, 12], [254, 72, 242, 98, 240, 130, 248, 157, 10, 13, 0.45]],
  ponytail: [[212, 126, 200, 156, 210, 184, 203, 218, 7, 7], [278, 84, 304, 102, 306, 150, 306, 204, 8, 10, 0.4], [270, 82, 288, 98, 296, 126, 291, 158, 9, 12], [248, 82, 224, 96, 212, 126, 221, 161, 10, 13, -0.45], [256, 82, 244, 104, 240, 132, 244, 157, 10, 12], [262, 82, 268, 102, 274, 126, 266, 151, 10, 12, 0.45]],
  "twin-tails": [[276, 78, 306, 98, 300, 160, 310, 222, 8, 10, 0.4], [226, 82, 202, 108, 212, 168, 198, 232, 9, 11, -0.4], [268, 70, 290, 94, 296, 126, 290, 159, 9, 12], [242, 70, 218, 94, 214, 130, 224, 165, 10, 13, -0.45], [260, 70, 276, 98, 278, 126, 270, 151, 10, 12], [251, 69, 238, 98, 238, 130, 246, 157, 10, 13, 0.45]],
};
