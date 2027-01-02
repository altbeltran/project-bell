import { DEFAULT_APPEARANCE } from "@bell/content";
import { onHead } from "../apps/web/src/art/head.ts";
import { ELEMENT_COLOR, HAIR } from "../apps/web/src/art/palette.ts";
import type { Point } from "../apps/web/src/art/pen.ts";
import { PARTS, drawParts } from "../apps/web/src/art/person.ts";
import type { Part, PersonLook } from "../apps/web/src/art/person.ts";
import { BONES, HIPS, raised } from "../apps/web/src/art/rig.ts";
import { RAD, bendCloth, bendLimb, bendToes, bendTrunk, clamp, turned } from "../apps/web/src/motion/bend.ts";
import { gripOf } from "../apps/web/src/motion/blade.ts";
import { movesFor } from "../apps/web/src/motion/clips.ts";
import { sample } from "../apps/web/src/motion/pose.ts";
import { GROUND, NECK, TRUNK, shoulderOf, solve } from "../apps/web/src/motion/skeleton.ts";
import { Chain } from "../apps/web/src/motion/spring.ts";
import type { Tie } from "../apps/web/src/motion/spring.ts";

// The hero, running, as a strip of drawings. In a fight the graphics chip bends a flat picture of every limb. Here the same
// functions bend the outlines themselves, once, so that a page without any program can show the same run.

type Matrix = readonly [number, number, number, number, number, number];
const times = ([a, b, c, d, e, f]: Matrix, [g, h, i, j, k, l]: Matrix): Matrix => [a * g + c * h, b * g + d * h, a * i + c * j, b * i + d * j, a * k + c * l + e, b * k + d * l + f];
/** What a `transform` says. The drawings move, turn and size, and nothing else. */
function matrixOf(text: string): Matrix {
  let m: Matrix = [1, 0, 0, 1, 0, 0];
  for (const [, kind, list] of text.matchAll(/(\w+)\(([^)]*)\)/g)) {
    const [a = 0, b, c = 0] = list!.trim().split(/[\s,]+/).map(Number);
    if (kind === "translate") m = times(m, [1, 0, 0, 1, a, b ?? 0]);
    else if (kind === "scale") m = times(m, [a, 0, 0, b ?? a, 0, 0]);
    else if (kind === "rotate") { const k = Math.cos(a * RAD), s = Math.sin(a * RAD), x = b ?? 0; m = times(m, [k, s, -s, k, x - x * k + c * s, c - x * s - c * k]); }
    else throw new Error(`The runner cannot be drawn with ${kind}`);
  }
  return m;
}

/** How far a round edge may be from the drawing it comes from, in units of the grid: about a fifth of a pixel where it is shown. */
const FINE = 0.5;
/** An outline: its commands, and all of their points one after the other. Only M, L, C and Z are left. */
interface Outline { commands: string; points: number[] }
function outlineOf(d: string): Outline {
  const words = d.match(/[a-zA-Z]|-?(?:\d*\.\d+|\d+)(?:e-?\d+)?/g) ?? [], points: number[] = [];
  let commands = "", i = 0, mode = "", x = 0, y = 0, sx = 0, sy = 0;
  const next = () => Number(words[i++]), put = (c: string, ...p: number[]) => { commands += c; points.push(...p); x = p.at(-2)!; y = p.at(-1)!; };
  while (i < words.length) {
    if (/[a-zA-Z]/.test(words[i]!)) mode = words[i++]!;
    const kind = mode.toUpperCase(), ox = kind === mode ? 0 : x, oy = kind === mode ? 0 : y;
    if (kind === "Z") { commands += "Z"; x = sx; y = sy; }
    else if (kind === "M") { put("M", next() + ox, next() + oy); sx = x; sy = y; mode = kind === mode ? "L" : "l"; }
    else if (kind === "L") put("L", next() + ox, next() + oy);
    else if (kind === "H") put("L", next() + ox, y);
    else if (kind === "V") put("L", x, next() + oy);
    else if (kind === "C") put("C", next() + ox, next() + oy, next() + ox, next() + oy, next() + ox, next() + oy);
    else if (kind === "Q") {
      // Round edges come as rows of small curves. Short lines need half the numbers, and nobody sees the difference at this size
      const x0 = x, y0 = y, cx = next() + ox, cy = next() + oy, tx = next() + ox, ty = next() + oy, n = Math.max(1, Math.ceil(Math.sqrt(Math.hypot(x0 - 2 * cx + tx, y0 - 2 * cy + ty) / 4 / FINE)));
      for (let q = 1; q <= n; q++) { const t = q / n, u = 1 - t; put("L", u * u * x0 + 2 * u * t * cx + t * t * tx, u * u * y0 + 2 * u * t * cy + t * t * ty); }
    }
    else if (kind === "A") {
      // Small round things only: the arc becomes a row of short lines
      let rx = next(); const ry = next(), tilt = next(), large = next(), sweep = next(), tx = next() + ox, ty = next() + oy, k = rx / ry; if (tilt) throw new Error("Tilted arcs are not needed here");
      const x0 = x, y0 = y * k, dx = tx - x0, dy = ty * k - y0, far = Math.hypot(dx, dy); rx = Math.max(rx, far / 2);
      const h = Math.sqrt(Math.max(0, rx * rx - (far * far) / 4)) * (large === sweep ? -1 : 1), cx = (x0 + tx) / 2 - (dy / (far || 1)) * h, cy = (y0 + ty * k) / 2 + (dx / (far || 1)) * h;
      const a = Math.atan2(y0 - cy, x0 - cx); let turn = Math.atan2(ty * k - cy, tx - cx) - a; if (sweep && turn <= 0) turn += Math.PI * 2; if (!sweep && turn >= 0) turn -= Math.PI * 2;
      const n = Math.max(2, Math.ceil(Math.abs(turn) / 0.6)); for (let q = 1; q <= n; q++) { const t = a + (turn * q) / n; put("L", cx + Math.cos(t) * rx, (cy + Math.sin(t) * rx) / k); }
    } else throw new Error(`The runner cannot be drawn with ${mode}`);
  }
  return { commands, points };
}
const USES: Record<string, number> = { M: 1, L: 1, C: 3, Z: 0 };
/** How long a line may be between two heights. Only what bends needs short ones. */
type Reach = (top: number, bottom: number) => number;
/** Leaves out corners that nobody would miss at the size this is shown in: those that lie within `by` of the line without them. */
function plainer({ commands, points }: Outline, by: number, reach: Reach): Outline {
  let out = "", i = 0; const kept: number[] = [];
  const at = (k: number): Point => [points[k * 2]!, points[k * 2 + 1]!];
  const thin = (from: number, to: number): number[] => {
    const [ax, ay] = at(from), [bx, by2] = at(to), l = Math.hypot(bx - ax, by2 - ay); let worst = -1, far = 0;
    for (let k = from + 1; k < to; k++) { const [x, y] = at(k), d = l < 0.01 ? Math.hypot(x - ax, y - ay) : Math.abs((bx - ax) * (y - ay) - (by2 - ay) * (x - ax)) / l; if (d > far || worst < 0) { far = d; worst = k; } }
    // Long lines keep a point on their way where something bends, or a knee could not bend them
    if (worst < 0 || (far < by && l < reach(Math.min(ay, by2), Math.max(ay, by2)))) return [to];
    if (far < by) worst = (from + to) >> 1;
    return [...thin(from, worst), ...thin(worst, to)];
  };
  for (let c = 0; c < commands.length; c++) {
    let run = 0; while (commands[c + run] === "L") run++;
    if (run) { const keep = thin(i / 2 - 1, i / 2 - 1 + run); out += "L".repeat(keep.length); for (const k of keep) kept.push(...at(k)); i += run * 2; c += run - 1; continue; }
    const n = USES[commands[c]!]! * 2; out += commands[c]; kept.push(...points.slice(i, i + n)); i += n;
  }
  return { commands: out, points: kept };
}
/** Whole numbers, each seen from the point before: a third of the size. They are counted from the first point, so that the same shape a little further on is the same text, which compresses to nothing. */
function written({ commands, points }: Outline): string {
  const [fx = 0, fy = 0] = points, left = Math.round(fx) - fx, up = Math.round(fy) - fy;
  let x = 0, y = 0, i = 0, d = "", sx = 0, sy = 0;
  for (const c of commands) {
    if (c === "Z") { d += "z"; x = sx; y = sy; continue; }
    d += c.toLowerCase(); let nx = x, ny = y;
    for (let k = 0; k < USES[c]!; k++) { nx = Math.round(points[i++]! + left); ny = Math.round(points[i++]! + up); const a = nx - x, b = ny - y; d += `${k && a >= 0 ? " " : ""}${a}${b < 0 ? "" : " "}${b}`; }
    x = nx; y = ny; if (c === "M") { sx = x; sy = y; }
  }
  return d;
}

/** A piece of a drawing: text that stays as it is, or an outline that can be bent. */
type Piece = string | Outline;
/** Takes a drawing apart. Every `transform` is worked into the points, so that they all lie on the grid of the skeleton. Without `fine`, hairlines are left out: they are thinner than a pixel here. */
function piecesOf(art: string, fine: boolean, reach: Reach): Piece[] {
  const out: Piece[] = [], stack: Matrix[] = [[1, 0, 0, 1, 0, 0]];
  for (const [, close, name, rest, alone] of art.matchAll(/<(\/?)(\w+)([^>]*?)(\/?)>/g)) {
    if (close) { if (name === "g") stack.pop(); out.push(`</${name}>`); continue; }
    const had = Object.fromEntries([...rest!.matchAll(/([\w-]+)="([^"]*)"/g)].map((m) => [m[1]!, m[2]!])), m = times(stack.at(-1)!, matrixOf(had.transform ?? "")), size = Math.sqrt(Math.abs(m[0] * m[3] - m[1] * m[2]));
    const { transform: _, class: _c, d, cx, cy, rx, ry, ...left } = had;
    if (left["stroke-width"]) left["stroke-width"] = String(Math.round(Number(left["stroke-width"]) * size * 10) / 10);
    if (left.opacity === "1") delete left.opacity;
    if (!fine && left.fill === "none" && Number(left["stroke-width"]) < (left.opacity ? 4 : 2)) continue;
    const attributes = Object.entries(left).map(([k, v]) => ` ${k}="${v}"`).join("");
    if (name === "path" || name === "ellipse") {
      const at = (name === "path" ? d! : `M${Number(cx) - Number(rx)} ${cy}a${rx} ${ry} 0 1 1 ${Number(rx) * 2} 0a${rx} ${ry} 0 1 1 ${-Number(rx) * 2} 0Z`), o = outlineOf(at);
      for (let i = 0; i < o.points.length; i += 2) { const x = o.points[i]!, y = o.points[i + 1]!; o.points[i] = m[0] * x + m[2] * y + m[4]; o.points[i + 1] = m[1] * x + m[3] * y + m[5]; }
      out.push(`<path${attributes} d="`, plainer(o, fine ? 0.9 : 1.8, reach), '"/>');
    } else { if (name === "g" && !alone) stack.push(m); out.push(`<${name}${attributes}${alone}>`); }
  }
  return out;
}
/** The names of clips have to differ from frame to frame. */
const print = (pieces: readonly Piece[], frame: string, bend?: (from: Float32Array, to: Float32Array) => void): string =>
  pieces.map((p) => {
    if (typeof p === "string") return p.replace(/(id="|url\(#)(\w+)/g, `$1${frame}$2`);
    if (!bend) return written(p);
    const from = Float32Array.from(p.points), to = new Float32Array(from.length); bend(from, to);
    return written({ commands: p.commands, points: [...to] });
  }).join("");

// ───────────── The run ─────────────

const LOOK: PersonLook = {
  ...DEFAULT_APPEARANCE, frame: "lithe", hair: "bell-tails", eyeShape: "fierce", brows: "sharp", mouth: "smirk", outfit: "pathfinder", neck: "scarf", headwear: "cloth", tool: "none", tier: 1, colors: [ELEMENT_COLOR.ember, "#ffd27a"],
};
const RUN = movesFor(LOOK.tool).run;
/** What one drawing shows, on the grid of the characters: hair and scarf fly far behind. The ground is at 700. */
export const FIELD = { x: -60, y: 30, width: 620, height: 690 } as const;
export const FRAMES = 10;
/** For the page: how long a whole round takes, and how fast the ground goes by, in units of the grid a second. */
export const PACE = { seconds: RUN.length, speed: RUN.speed! } as const;

const ties: Partial<Record<Part, Tie>> = {
  hair: { knot: raised(onHead([212, 168])), end: raised(onHead([112, 336])), follow: 0.35, stiff: 130, calm: 10, wind: 6.5 },
  scarf: { knot: raised([232, 240]), end: raised([40, 330]), follow: 0.25, stiff: 80, calm: 7, wind: 2.8 },
  robe: { knot: raised([244, 398]), end: raised([200, 640]), follow: 0.3, stiff: 120, calm: 10, wind: 7 },
};
/** At this size one colour is enough for the hair. The light that falls through it would have to turn and bend with every picture. */
const plain = (art: string): string => art.replace(/<linearGradient id="fall".*?<\/linearGradient>/g, "").replaceAll("url(#fall)", HAIR[LOOK.hairColor]).replaceAll(' opacity=".999"', "");
export function runner(): string {
  const drawn = drawParts(LOOK), art = Object.fromEntries(PARTS.map((k) => [k, plain(drawn[k])])) as Record<Part, string>, top = { near: shoulderOf(LOOK.frame, "near"), far: shoulderOf(LOOK.frame, "far") };
  const joints = (...at: readonly number[]): Reach => (a, b) => (at.some((y) => a < y + 32 && b > y - 32) ? 26 : 400), legs = ([, y]: Point) => joints(y + BONES.thigh, y + BONES.thigh + BONES.shin + 16), arms = ([, y]: Point) => joints(y + BONES.upperArm), stiff: Reach = () => 400;
  const reach: Partial<Record<Part, Reach>> = { nearLeg: legs(HIPS.near), farLeg: legs(HIPS.far), arm: arms(top.near), farArm: arms(top.far), head: stiff, hand: stiff, farHand: stiff, sheath: stiff };
  const pieces = Object.fromEntries(PARTS.map((k) => [k, piecesOf(art[k], k === "head", reach[k] ?? (() => 46))])) as Record<Part, Piece[]>;
  const near = gripOf(LOOK, "near"), far = gripOf(LOOK, "far"), chains = Object.fromEntries(Object.entries(ties).map(([k, tie], i) => [k, new Chain(tie!, i * 1.7)])) as Partial<Record<Part, Chain>>;
  const still: Partial<Record<Part, Point>> = { head: NECK, hand: near.at, farHand: far.at, sheath: raised([306, 404]) };
  const drawings: string[] = [], step = RUN.length / FRAMES, rounds = 6, before: Partial<Record<Part, number[]>>[] = [];
  // Hair and cloth need a few rounds until they swing in time with the steps. The wind never does, so the last round fades into the one before it, which ends where the last one begins
  for (let f = 0; f < FRAMES * rounds; f++) {
    const b = solve(sample(RUN, f * step), LOOK.frame), lean = b.trunk.hip + b.trunk.chest, bends: Partial<Record<Part, string>> = {}, at = f % FRAMES, last = f >= FRAMES * (rounds - 1);
    const from = (p: Point, origin: Point, at: Point, turn: number): Point => { const [x, y] = turned(p[0] - origin[0], p[1] - origin[1], turn); return [at[0] + x, at[1] + y]; };
    const knots: Partial<Record<Part, [Point, number]>> = { hair: [from(ties.hair!.knot, NECK, b.neck, b.head), b.head], scarf: [from(ties.scarf!.knot, TRUNK.neck, b.collar, lean), lean], robe: [from(ties.robe!.knot, TRUNK.hips, b.trunk.hips, b.trunk.hip), b.trunk.hip] };
    for (const [k, [at, turn]] of Object.entries(knots) as [Part, [Point, number]][]) chains[k]!.step(f ? step : 0, at, turn, -PACE.speed);
    if (!last) { before[at] = Object.fromEntries(Object.entries(chains).map(([k, c]) => [k, [...c.turns]])); continue; }
    const name = `f${at}`, swing = (k: Part) => chains[k]!.turns.map((t, i) => t + (before[at]![k]![i]! - t) * (at / FRAMES)), put = (k: Part, bend: (from: Float32Array, to: Float32Array) => void) => { bends[k] = print(pieces[k], name, bend); };
    for (const [k, [at]] of Object.entries(knots) as [Part, [Point, number]][]) put(k, (a, z) => bendCloth(a, z, ties[k]!.knot, ties[k]!.end, at, swing(k)));
    put("torso", (a, z) => bendTrunk(a, z, TRUNK, b.trunk));
    for (const [k, l, t] of [["arm", b.armN, top.near], ["farArm", b.armF, top.far]] as const) put(k, (a, z) => bendLimb(a, z, { top: t, bones: [BONES.upperArm, BONES.forearm], round: [24, 1], half: [18] }, l.root, [l.upper, l.lower, l.lower]));
    for (const [k, l, t] of [["nearLeg", b.legN, HIPS.near], ["farLeg", b.legF, HIPS.far]] as const) put(k, (a, z) => { bendLimb(a, z, { top: t, bones: [BONES.thigh, BONES.shin], round: [30, 14], half: [27] }, l.root, [l.upper, l.lower, l.tip]); bendToes(a, z, [t[0], t[1] + BONES.thigh + BONES.shin], l.end, l.tip, k === "farLeg" ? GROUND - 8 : GROUND); });
    // What only turns is drawn once and used again in every picture
    const held: Partial<Record<Part, [Point, number]>> = { head: [b.neck, b.head], hand: [b.armN.end, near.angle - b.armN.tip], farHand: [b.armF.end, far.angle - b.armF.tip], sheath: [from(still.sheath!, TRUNK.hips, b.trunk.hips, b.trunk.hip), b.trunk.hip] };
    for (const [k, [[x, y], turn]] of Object.entries(held) as [Part, [Point, number]][]) if (art[k]) { const [ox, oy] = still[k]!, r = (v: number) => Math.round(v * 10) / 10; bends[k] = `<use href="#${k}" transform="translate(${r(x)} ${r(y)}) rotate(${r((clamp(turn, -7, 7) / RAD))}) translate(${r(-ox)} ${r(-oy)})"/>`; }
    drawings.push(PARTS.map((k) => bends[k] ?? "").join(""));
  }
  const { x, y, width, height } = FIELD, once = (Object.keys(still) as Part[]).filter((k) => art[k]).map((k) => `<g id="${k}">${print(pieces[k], "")}</g>`).join("");
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${width * FRAMES} ${height}"><defs>${once}</defs>${drawings.map((d, i) => `<svg x="${i * width}" width="${width}" height="${height}" viewBox="${x} ${y} ${width} ${height}">${d}</svg>`).join("")}</svg>\n`;
}
