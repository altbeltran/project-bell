import { HOUND, KILN, KILN_STANCE, solveHound, solveKiln } from "../motion/beasts.ts";
import { REST } from "../motion/pose.ts";
import { GOLD, INK, PAPER, Pen, dark, light, limb } from "./pen.ts";
import type { Point } from "./pen.ts";

// Everyone without a human body. The same grid as people: 480 × 720, feet at y = 700, facing right. Each of them is a
// box of pieces for its skeleton in motion/beasts.ts, and one picture of how they stand, for lists and posters.

export type View = readonly [x: number, y: number, width: number, height: number];
/** One piece as the skeleton needs it: legs and arms hang straight down, whatever is held points to the right from (0, 0). */
export interface Piece { art: string; view: View }
export interface Creature {
  pieces: Record<string, Piece>;
  /** All of them together, standing. */
  still: string;
  /** From the feet to the top of the head, on the grid. */
  height: number;
  /** The part of the grid shown as a portrait. */
  face: string;
}

const HOT = "#ff7a2d", GLOW = "#ffd27a", WHITE = "#fff1c4";
/** Cracks with fire behind them. */
const cracks = (p: Pen, d: string, w = 5) => p.line(d, w + 3, "#5c1a10", 0.8).line(d, w, HOT).line(d, w * 0.4, GLOW);
type Draw = (p: Pen) => void;
const drawn = (name: string, draw: Draw): string => { const p = new Pen(name); draw(p); return p.art; };
const piece = (name: string, view: View, draw: Draw): Piece => ({ view, art: drawn(name, draw) });
/** The same piece where it is when they stand still. */
const placed = (name: string, [x, y]: Point, turn: number, draw: Draw): string => drawn(name, (p) => p.group(`translate(${x.toFixed(1)} ${y.toFixed(1)}) rotate(${((turn * 180) / Math.PI).toFixed(1)})`, () => draw(p)));

/** A line through joints. A leg is drawn along it: straight for the skeleton, and bent for the picture of somebody who stands. */
class Strand {
  private readonly joints: readonly Point[];
  constructor(joints: readonly Point[]) { this.joints = joints; }
  /** `u` along the bones from the first joint, `s` to the front of them. */
  at(u: number, s = 0): Point {
    const j = this.joints; let i = 0, from = 0;
    const long = (n: number) => Math.hypot(j[n + 1]![0] - j[n]![0], j[n + 1]![1] - j[n]![1]), way = (n: number): Point => [(j[n + 1]![0] - j[n]![0]) / long(n), (j[n + 1]![1] - j[n]![1]) / long(n)];
    while (i < j.length - 2 && u > from + long(i)) from += long(i++);
    const [dx, dy] = way(i), left = u - from, right = from + long(i) - u;
    // In a joint the side is halfway between those of both bones
    let nx = dy, ny = -dx; const next = right < 14 && i < j.length - 2 ? way(i + 1) : left < 14 && i ? way(i - 1) : null;
    if (next) { const k = 0.5 * (1 - Math.min(left < 14 && i ? left : 99, right) / 14); nx = nx * (1 - k) + next[1] * k; ny = ny * (1 - k) - next[0] * k; const n = Math.hypot(nx, ny); nx /= n; ny /= n; }
    return [j[i]![0] + dx * left + nx * s, j[i]![1] + dy * left + ny * s];
  }
  /** An outline with a width at each place, moved by `s` to the front. */
  tube(rows: readonly (readonly [u: number, width: number])[], s = 0): string { return limb(rows.map(([u]) => this.at(u, s)), rows.map(([, w]) => w)); }
  line(points: readonly (readonly [u: number, s: number])[]): string { return points.map(([u, s], i) => { const [x, y] = this.at(u, s); return `${i ? "L" : "M"}${x.toFixed(1)} ${y.toFixed(1)}`; }).join(""); }
}
const straight = ([x, y]: Point, bones: readonly number[]): Point[] => { const all: Point[] = [[x, y]]; for (const b of bones) all.push([x, all.at(-1)![1] + b]); return all; };

// ───────────── Slag hound ─────────────

const HIDE = "#43364f", PLATE = "#6d5a74";
function paw(p: Pen, [x, y]: Point, c: string) {
  p.shape(`M${x - 15} ${y - 10}C${x - 4} ${y - 21} ${x + 14} ${y - 17} ${x + 27} ${y - 8}C${x + 38} ${y - 3} ${x + 43} ${y + 5} ${x + 43} ${y + 15}H${x - 12}C${x - 19} ${y + 6} ${x - 19} ${y - 2} ${x - 15} ${y - 10}Z`, c, [[`M${x - 22} ${y + 5}H${x + 50}V${y + 18}H${x - 22}Z`, dark(c, 0.36)], [`M${x} ${y - 15}C${x + 12} ${y - 15} ${x + 26} ${y - 8} ${x + 36} ${y + 1}C${x + 24} ${y - 6} ${x + 10} ${y - 10} ${x} ${y - 9}Z`, light(c, 0.24)]], 3.4);
  p.line(`M${x + 13} ${y - 1}Q${x + 18} ${y + 6} ${x + 16} ${y + 13}M${x + 27} ${y + 1}Q${x + 31} ${y + 7} ${x + 30} ${y + 13}`, 2.2);
  p.shape(`M${x + 39} ${y + 3}L${x + 56} ${y + 14}L${x + 40} ${y + 14}Z M${x + 24} ${y + 5}L${x + 36} ${y + 15}L${x + 23} ${y + 15}Z M${x + 9} ${y + 6}L${x + 19} ${y + 15}L${x + 7} ${y + 15}Z`, PAPER, [], 2);
}
function hindLeg(p: Pen, joints: readonly Point[], c: string, near: boolean) {
  const l = new Strand(joints);
  paw(p, joints[3]!, c);
  p.shape(l.tube([[-54, 16], [-47, 56], [-26, 94], [2, 104], [30, 86], [56, 58], [80, 40], [106, 30], [124, 28], [146, 25], [164, 27]]), c, [
    [l.tube([[-60, 70], [0, 84], [46, 60], [80, 30], [120, 22], [166, 18]], -30), dark(c, 0.36)],
    [l.tube([[-44, 8], [-18, 20], [16, 18], [44, 6]], 34), light(c, 0.24)],
  ], 4);
  if (near) cracks(p, l.line([[-16, -34], [-2, -6], [-20, 8], [4, 30]])), cracks(p, l.line([[84, 6], [104, -2]]), 4);
}
function foreLeg(p: Pen, joints: readonly Point[], c: string, near: boolean) {
  const l = new Strand(joints);
  paw(p, joints[3]!, c);
  p.shape(l.tube([[-58, 14], [-50, 52], [-28, 86], [0, 92], [30, 74], [56, 54], [74, 44], [100, 36], [124, 28], [140, 27], [160, 29]]), c, [
    [l.tube([[-64, 60], [0, 66], [50, 40], [90, 24], [130, 18], [162, 18]], -26), dark(c, 0.36)],
    [l.tube([[-46, 8], [-20, 18], [14, 16], [40, 6]], 27), light(c, 0.24)],
  ], 4);
  if (near) cracks(p, l.line([[-20, -22], [0, -8], [-8, 10], [22, 8]])), cracks(p, l.line([[86, 2], [112, -3]]), 4);
}

function hound(): Creature {
  const far = dark(HIDE, 0.34), { hind, fore } = HOUND, stand = solveHound(REST);
  // Straight down for the skeleton, and as they stand for the picture
  const legs = { hindF: [hind, "F", hindLeg], foreF: [fore, "F", foreLeg], hindN: [hind, "N", hindLeg], foreN: [fore, "N", foreLeg] } as const;
  const legViews = Object.entries(legs).map(([name, [kind, side, draw]]) => { const top = kind.top[side]; return [name, piece(name, [top[0] - 66, top[1] - 62, 136, 250], (p) => draw(p, straight(top, kind.bones), side === "N" ? HIDE : far, side === "N"))] as const; });
  const legNow = (name: keyof typeof legs) => drawn(name, (p) => legs[name][2](p, stand[name].joints, legs[name][1] === "N" ? HIDE : far, legs[name][1] === "N"));
  const pieces = {
    ...Object.fromEntries(legViews),
    tail: piece("tail", [2, 326, 156, 238], (p) => p.shape("M126 552C78 558 26 524 14 456C30 472 46 476 54 468C34 438 36 396 62 362C64 392 76 408 90 412C84 384 92 360 110 342C108 380 124 404 130 432C146 474 148 512 146 540Z", HOT, [["M126 548C84 546 50 516 40 480C62 490 76 484 78 468C64 446 64 424 70 408C82 426 96 432 106 430C102 410 104 394 108 382C122 432 136 482 138 536Z", GLOW], ["M126 544C98 534 80 512 76 494C92 494 98 484 98 468C116 484 128 510 132 536Z", WHITE]])),
    trunk: piece("trunk", [76, 398, 336, 236], (p) => {
      p.shape("M92 556C82 506 118 478 164 486C212 494 250 476 292 458C344 440 394 466 396 520C398 572 366 610 322 616C280 618 246 582 206 578C174 576 152 600 126 598C104 594 94 578 92 556Z", HIDE, [
        ["M80 560C160 548 230 548 290 572C340 588 372 574 400 540V630H80Z", dark(HIDE, 0.4)], ["M110 510C150 486 210 508 292 474C330 460 366 470 380 494C340 482 310 488 280 500C220 520 160 508 110 526Z", light(HIDE, 0.25)],
      ], 4);
      // Ribs, where the belly is drawn in
      p.line("M236 534C246 552 248 566 244 580M260 528C272 548 276 566 272 588M286 524C298 546 304 570 300 598", 2.4, dark(HIDE, 0.5));
      p.shape("M102 520L96 472L136 494L150 442L184 488L212 432L236 478L276 412L296 462L340 440C300 494 260 498 226 506C180 512 140 508 102 520Z", PLATE, [["M102 520C160 500 240 510 340 452V480C300 520 160 530 100 536Z", dark(PLATE, 0.4)], ["M150 442L184 488L168 492Z M212 432L236 478L222 484Z M276 412L296 462L280 470Z", light(PLATE, 0.4)]], 3.8);
      cracks(p, "M196 520L218 540L238 528L254 552M182 556L202 566");
    }),
    neck: piece("neck", [266, 396, 160, 190], (p) => {
      p.shape("M282 492C286 446 316 416 356 410C388 414 404 440 400 474C398 520 382 556 344 570C304 570 280 536 282 492Z", HIDE, [["M270 520C310 552 356 540 404 470V580H270Z", dark(HIDE, 0.4)], ["M296 470C308 436 334 420 362 418C336 432 320 454 314 484Z", light(HIDE, 0.22)]], 4);
      cracks(p, "M322 510L338 526L332 548", 4.4);
    }),
    mane: piece("mane", [188, 336, 210, 220], (p) => p.shape("M392 412C360 362 312 342 262 352C286 364 298 378 304 390C270 378 232 388 208 414C240 414 258 422 268 436C238 440 210 458 198 490C232 478 258 484 278 496C266 512 258 530 260 550C298 526 340 530 372 506Z", HOT, [["M386 418C356 380 322 366 296 368C316 382 324 396 324 410C292 402 262 410 246 420C274 424 288 434 294 450C266 454 244 466 232 480C264 476 286 486 296 500C288 510 284 520 282 534C312 512 342 516 368 498Z", GLOW], ["M384 432C362 406 346 396 332 392C342 406 344 418 342 430C320 424 302 428 290 434C310 440 320 450 322 464C302 464 288 472 280 480C306 482 318 492 322 504L362 488Z", WHITE]], 3.8)),
    // What is seen when it opens its jaws: fire, down to the throat
    jaw: piece("jaw", [342, 444, 134, 102], (p) => {
      p.shape("M356 470C366 454 392 452 418 462C436 470 444 482 440 496L400 508L360 496Z", "#7a1d12", [["M372 476C392 466 418 470 432 488L404 502L372 492Z", HOT], ["M386 482C400 476 416 480 424 490L402 498Z", GLOW]], 2.8);
      p.shape("M350 474C358 486 380 490 400 487L424 496L454 494L468 483L463 509C442 530 414 532 394 524C372 516 354 500 350 474Z", HIDE, [["M346 500C380 520 430 520 470 494V540H346Z", dark(HIDE, 0.42)], ["M400 500C420 508 440 508 458 500C444 516 416 518 400 500Z", light(HIDE, 0.18)]], 3.6);
      p.shape("M408 492L416 474L426 496Z M430 497L438 480L447 496Z M452 495L460 474L467 487Z", PAPER, [], 2.2);
    }),
    skull: piece("skull", [298, 328, 192, 200], (p) => {
      p.shape("M322 508C300 462 320 416 360 400L346 340L390 384L412 386L434 336L438 396C456 406 470 424 480 442L476 458L448 464L412 468L398 482C392 502 372 516 346 518C336 518 328 514 322 508Z", HIDE, [
        ["M306 520C346 520 378 500 398 470L480 466V570H300Z", dark(HIDE, 0.42)], ["M352 420C390 396 440 400 474 440C430 420 390 420 350 444Z", light(HIDE, 0.24)], ["M352 352L382 388L366 396Z M432 350L434 394L420 390Z", dark(HIDE, 0.6)],
      ], 4.2);
      p.shape("M416 466L424 485L433 465Z M438 464L446 483L454 462Z M460 460L467 478L474 457Z", PAPER, [], 2.2);
      // A plate of fired clay over the brow
      p.shape("M362 404L392 386L414 388L438 398L478 440L446 432L424 430L396 418L374 424Z", PLATE, [["M374 424L396 418L424 430L478 440L440 416L400 404L362 412Z", dark(PLATE, 0.42)]], 3.2);
      p.shape("M392 424L426 434L412 446L394 440Z", "#fff1a8", [], 3).dot(411, 437, 4, "#c2261a");
      cracks(p, "M336 462L354 478L346 498M372 452L380 466L372 482", 4.4);
      p.shape("M468 438L482 442L477 454L466 450Z", INK, [], 0);
    }),
    lid: piece("lid", [386, 416, 48, 36], (p) => p.shape("M390 422L428 433L413 448L392 442Z", dark(HIDE, 0.2), [], 3).line("M394 440L412 444L426 434", 3.4)),
  } satisfies Record<string, Piece>;
  const all: Record<string, Piece> = pieces;
  return { height: 330, face: "278 326 208 208", pieces: all, still: [legNow("hindF"), legNow("foreF"), pieces.tail.art, pieces.trunk.art, legNow("hindN"), legNow("foreN"), pieces.mane.art, pieces.neck.art, pieces.jaw.art, pieces.skull.art].join("") };
}

// ───────────── Cinder moth ─────────────

function moth(): Creature {
  const NEAR = "#c4553a", FAR = "#8c3f34", FUR = "#d9b48c", DARK = "#5a3a44", LEGS = "M264 436L302 474L298 506L306 516M252 446L276 494L264 528L272 538M240 450L242 506L228 532L234 544";
  const eye = (p: Pen, x: number, y: number, r: number) => p.dot(x, y, r, INK, r * 1.12).dot(x, y, r * 0.8, HOT, r * 0.92).dot(x, y, r * 0.48, GLOW, r * 0.56).dot(x, y, r * 0.2, INK, r * 0.36);
  const embers = (p: Pen, d: string, w = 5) => p.line(d, w, HOT, 0.9).line(d, w * 0.42, GLOW);
  const upperN = "M240 412C206 302 138 200 44 194C34 200 32 214 36 224L28 236C30 250 34 260 42 268L36 282C42 296 50 304 62 310L60 324C70 336 84 344 100 348C140 390 194 418 240 426Z", lowerN = "M240 416C176 418 104 450 98 512C100 524 106 532 116 534L122 546C138 552 152 546 164 534L180 522C186 540 194 552 208 550C230 544 244 500 244 448Z";
  const upperF = "M248 406C262 300 326 206 404 188C414 192 420 204 418 214L428 226C430 240 428 250 424 258L430 272C428 286 420 296 412 304L414 318C406 330 396 340 384 346C352 392 296 416 250 422Z", lowerF = "M250 418C300 418 350 440 358 490C358 502 352 512 342 514L334 524C320 526 310 518 302 506L288 498C282 514 274 520 264 514C254 500 250 468 250 440Z";
  const pieces = {
    lowerF: piece("lowerF", [242, 408, 126, 126], (p) => { p.shape(lowerF, dark(FAR, 0.16), [["M300 408C360 420 380 470 372 540H300C340 520 344 470 300 408Z", dark(FAR, 0.42), 0.8]], 3.6).line("M258 428C290 450 316 470 334 500M256 436C268 462 276 484 278 500", 2.2, dark(FAR, 0.5)); embers(p, "M342 474L352 486M330 500L336 512", 4); }),
    upperF: piece("upperF", [236, 178, 204, 256], (p) => {
      p.shape(upperF, FAR, [["M250 424C312 398 366 340 392 196H440V440Z", dark(FAR, 0.34), 0.75], ["M262 372C284 296 330 236 384 210C340 250 300 310 282 380Z", light(FAR, 0.16), 0.7]], 3.8);
      p.line("M256 404C300 370 330 330 346 300M394 206C402 244 396 284 380 314M258 396C286 330 322 276 366 232", 2.4, dark(FAR, 0.55)); eye(p, 366, 276, 24); embers(p, "M394 206L410 202M404 234L422 232M408 266L424 268M400 298L412 304");
    }),
    tail: piece("tail", [164, 404, 104, 160], (p) => {
      p.shape("M226 420C196 446 178 490 178 548C200 552 236 520 256 446Z", DARK, [["M226 420C196 446 178 490 178 548L190 546C194 500 214 460 240 436Z", dark(DARK, 0.45)]], 3.8);
      p.line("M208 454C222 462 236 468 249 468M194 484C208 494 222 500 234 500M184 514C196 522 206 526 216 525", 7, HOT, 0.95).line("M212 456C224 463 236 467 246 467M198 486C210 494 220 498 230 498M188 516C198 522 206 524 213 523", 2.6, GLOW).shape("M178 536L170 556L190 546Z", INK, [], 2);
    }),
    legs: piece("legs", [218, 424, 96, 128], (p) => p.line(LEGS, 8, INK).line(LEGS, 3.8, "#8a6058")),
    thorax: piece("thorax", [200, 326, 102, 128], (p) => {
      // Fur stands up in tufts all around
      p.shape("M218 402L204 396L212 386L202 374L214 368L210 352L224 354L226 338L240 346L252 332L262 344L278 338L280 354L294 358L288 370L298 382L286 390L290 406L278 408L276 424L262 422L256 436L244 428L232 438L228 426L216 426Z", FUR, [["M206 372C212 410 232 430 264 436V460H196Z", dark(FUR, 0.4)], ["M242 350C260 346 276 356 284 374C268 362 254 360 242 362Z", light(FUR, 0.5)]], 3.6).line("M230 366L236 382M250 360L252 378M268 368L264 384M224 394L236 402M280 392L268 400M244 398L248 412", 2.6, dark(FUR, 0.45));
    }),
    feelerF: piece("feelerF", [276, 234, 96, 92], (p) => feeler(p, [[288, 316], [302, 280], [326, 256], [358, 248]])),
    feelerN: piece("feelerN", [202, 220, 84, 106], (p) => feeler(p, [[272, 318], [266, 280], [248, 250], [216, 234]])),
    head: piece("head", [240, 300, 80, 88], (p) => {
      p.shape("M250 344C246 314 270 302 292 310C312 320 314 348 300 362C280 372 256 366 250 344Z", "#6b4650", [["M246 340C262 366 290 368 306 356V376H246Z", dark("#6b4650", 0.45)], ["M260 318C274 308 292 312 302 324C288 316 274 318 262 326Z", light("#6b4650", 0.3)]], 3.6);
      p.dot(292, 334, 14, INK, 17).dot(292, 334, 10.5, HOT, 13.5).dot(294, 329, 4.5, GLOW, 5.5).dot(264, 328, 7, INK, 10).dot(264, 328, 4.5, HOT, 7);
      p.line("M302 356C314 362 316 374 306 380", 3.4);
    }),
    lid: piece("lid", [252, 314, 60, 42], (p) => p.dot(292, 334, 13.4, "#54363f", 16.4).line("M280 338Q292 346 304 336", 3.2).dot(264, 328, 6.4, "#54363f", 9.4).line("M259 330Q264 334 269 330", 2.6)),
    lowerN: piece("lowerN", [88, 406, 166, 154], (p) => { p.shape(lowerN, dark(NEAR, 0.18), [["M100 512C130 530 180 520 244 440V560H90Z", dark(NEAR, 0.42), 0.85]], 3.6).line("M232 432C196 450 160 478 136 516M236 442C214 474 200 500 196 526", 2.4, dark(NEAR, 0.5)); eye(p, 150, 496, 12); embers(p, "M106 500L118 506M118 528L128 522M196 536L200 524", 4); }),
    upperN: piece("upperN", [20, 184, 234, 252], (p) => {
      p.shape(upperN, NEAR, [["M44 194C70 280 140 360 240 426H20V194Z", dark(NEAR, 0.36), 0.75], ["M62 206C122 214 182 290 218 374C172 300 110 240 54 226Z", light(NEAR, 0.35), 0.8]], 3.8);
      p.line("M232 406C190 370 158 330 140 304M52 204C60 250 80 292 104 322M226 384C190 318 144 262 86 222", 2.4, dark(NEAR, 0.5)); eye(p, 112, 278, 26); embers(p, "M56 212L38 212M46 244L30 248M56 278L40 286M76 310L64 320");
    }),
  };
  return { height: 430, face: "160 240 220 220", pieces, still: (["lowerF", "upperF", "tail", "legs", "thorax", "feelerF", "head", "feelerN", "lowerN", "upperN"] as const).map((k) => pieces[k].art).join("") };
}
/** A feather that smells the wind. */
function feeler(p: Pen, line: readonly [Point, Point, Point, Point]) {
  const [a, b, c, d] = line, on = (t: number): Point => { const u = 1 - t; return [0, 1].map((k) => u ** 3 * a[k]! + 3 * u * u * t * b[k]! + 3 * u * t * t * c[k]! + t ** 3 * d[k]!) as unknown as Point; }, stem = `M${a[0]} ${a[1]}C${b[0]} ${b[1]} ${c[0]} ${c[1]} ${d[0]} ${d[1]}`;
  for (let i = 0; i < 7; i++) { const t = 0.26 + i * 0.11, [x, y] = on(t), [x2, y2] = on(t + 0.04), l = Math.hypot(x2 - x, y2 - y), dx = (x2 - x) / l, dy = (y2 - y) / l, r = 15 - Math.abs(i - 3) * 2.4; p.line(`M${x} ${y}l${(dx * 0.7 - dy) * r} ${(dy * 0.7 + dx) * r}M${x} ${y}l${(dx * 0.7 + dy) * r} ${(dy * 0.7 - dx) * r}`, 3); }
  p.line(stem, 6.4).line(stem, 3, "#c79a72");
}

// ───────────── Straw sentinel ─────────────

function sentinel(): Creature {
  const straw = "#d8b368", wood = "#7c5a3d", rope = "#a5382e";
  const stalks = (p: Pen, xs: readonly number[], y: number, h: number, lean = 0) => { for (const [i, x] of xs.entries()) p.line(`M${x} ${y}L${x + (i % 2 ? 6 : -5) + lean} ${y + h}`, 3, i % 3 ? dark(straw, 0.35) : INK); };
  const pieces = {
    stone: piece("stone", [140, 654, 204, 54], (p) => p.shape("M150 700C160 676 200 664 240 664C284 664 324 676 334 700Z", "#4c4150", [["M150 700C160 680 200 676 230 680L220 704H150Z", dark("#4c4150", 0.4)]], 3.6)),
    post: piece("post", [212, 420, 58, 274], (p) => p.shape("M226 430H256L260 684H222Z", wood, [["M220 430H236V690H220Z", dark(wood, 0.45)]], 3.6).line("M244 480L246 540M250 580L248 640", 2, dark(wood, 0.6))),
    body: piece("body", [166, 292, 146, 276], (p) => {
      p.shape("M182 300C176 380 172 440 184 520L196 548L206 526L220 556L236 530L252 558L266 528L282 550L296 518C310 440 306 380 298 300Z", straw, [["M170 300H214C202 380 204 460 214 560H170Z", dark(straw, 0.42)]], 4);
      stalks(p, [206, 226, 244, 262, 280], 330, 60); stalks(p, [200, 220, 240, 262, 284], 440, 74);
      p.line("M180 366C216 380 266 380 302 366M178 430C216 446 268 446 302 430", 13, INK).line("M180 366C216 380 266 380 302 366M178 430C216 446 268 446 302 430", 7.5, rope);
      // Targets painted by generations of students
      p.dot(246, 400, 25, INK).dot(246, 400, 21.5, PAPER).dot(246, 400, 13, rope).dot(246, 400, 5, PAPER).line("M222 470L240 492M236 468L226 494", 3.6);
    }),
    beam: piece("beam", [40, 240, 440, 142], (p) => {
      p.shape("M112 322L372 330L372 350L112 344Z", wood, [["M110 334L374 342V354H110Z", dark(wood, 0.45)]], 3.6);
      p.shape("M130 310C120 330 120 350 132 366L176 360L176 316Z M306 316L306 362L350 368C362 352 362 326 350 308Z", straw, [["M120 342H364V372H120Z", dark(straw, 0.42)]], 3.6);
      p.group("translate(372 340) rotate(-38)", () => p.shape("M-30 -8L118 -13L130 0L118 11L-30 8Z", "#a98762", [["M-34 1H134V14H-34Z", dark("#a98762", 0.45)]], 3.6).line("M6 -16V16", 7).line("M6 -14V14", 3, rope));
      p.group("translate(118 334) rotate(-140)", () => p.shape("M-16 -7L80 -9L88 0L80 9L-16 7Z", "#a98762", [["M-20 1H90V12H-20Z", dark("#a98762", 0.45)]], 3.4));
    }),
    head: piece("head", [138, 120, 208, 188], (p) => {
      p.shape("M196 280C176 220 196 184 242 182C290 184 308 222 288 282C278 306 208 306 196 280Z", "#e3cfa2", [["M180 220H212C206 260 214 290 240 304H180Z", dark("#e3cfa2", 0.4)]], 4);
      p.line("M198 288C222 300 262 300 286 288", 11, INK).line("M198 288C222 300 262 300 286 288", 6, rope);
      p.line("M224 232L240 246M240 232L224 246M264 230L280 244M280 230L264 244", 5).line("M232 268C246 260 262 260 276 270", 4.6).line("M246 250L254 252", 3);
      p.shape("M146 214C184 150 218 140 246 128C276 142 306 154 338 212C280 196 204 196 146 214Z", "#a98a52", [["M146 214C176 160 210 146 246 128C222 160 206 180 200 206Z", dark("#a98a52", 0.42)]], 4).line("M246 130L230 200M246 130L268 199M246 130L306 204M246 130L186 206", 2.2, dark("#a98a52", 0.55));
    }),
  };
  return { height: 560, face: "140 120 210 210", pieces, still: (["post", "stone", "body", "beam", "head"] as const).map((k) => pieces[k].art).join("") };
}

// ───────────── Kiln Mother ─────────────

const CLAY = "#9a5540", GLAZE = "#4f2f3b", SKIN = "#b9806a", IRON = "#8b93a8";
function clayArm(p: Pen, joints: readonly Point[], c: string) {
  const l = new Strand(joints);
  p.shape(l.tube([[-38, 24], [-30, 62], [-10, 86], [26, 88], [66, 78], [100, 72], [132, 64], [172, 52], [208, 50]]), c, [
    [l.tube([[-44, 60], [30, 64], [100, 46], [150, 36], [210, 30]], -26), dark(c, 0.42)], [l.tube([[-28, 8], [10, 18], [60, 12], [84, 4]], 24), light(c, 0.32), 0.8], [l.tube([[112, 6], [150, 12], [190, 6]], 16), light(c, 0.32), 0.7],
  ], 4.4);
  // Rings of glaze where the clay was joined
  for (const [u, w] of [[60, 78], [182, 50]] as const) p.shape(l.tube([[u - 9, w], [u + 9, w - 2]]), GLAZE, [], 3).line(l.line([[u, -w / 2 + 5], [u, w / 2 - 5]]), 3.4, GOLD);
  cracks(p, l.line([[10, 6], [28, -10], [46, 2]]), 4);
}
/** A fist around something that points to the right. */
const fist: Draw = (p) => p.shape("M-22 -24C-8 -34 20 -32 27 -18C33 4 20 26 0 26C-22 24 -31 0 -22 -24Z", SKIN, [["M-30 2H34V30H-30Z", dark(SKIN, 0.4)]], 3.8).line("M4 -21L22 -19M3 -7L26 -5M4 7L23 9", 2.6);
/** One half of the tongs. The other one is the same upside down. */
const blade = (side: 1 | -1): Draw => (p) => p.group(`scale(1 ${side})`, () => p.line("M-46 12L144 -14", 13).line("M-46 12L144 -14", 6.6, IRON).shape("M136 -25L170 -34L206 -26L216 -3L204 0L194 -9L168 -12L146 -4Z", "#6b7388", [["M160 -20L196 -18L216 -3L204 0L190 -10Z", HOT, 0.9], ["M140 -24L170 -34L204 -27L170 -28Z", light("#6b7388", 0.4)]], 3.6));
const scoop: Draw = (p) => p.line("M-40 0H112", 12).line("M-40 0H112", 6, IRON).shape("M104 -26C136 -36 164 -28 176 -8C166 24 128 32 106 22C98 8 98 -12 104 -26Z", "#5b6378", [["M98 4H180V34H98Z", dark("#5b6378", 0.4)]], 3.6).shape("M112 -16C132 -26 154 -20 164 -6C150 -2 130 0 112 0Z", HOT, [["M122 -14C136 -18 148 -14 154 -8L130 -4Z", GLOW]], 2.6);
const shoulder = (dx: number): Draw => (p) => p.group(`translate(${dx} 0)`, () => {
  p.shape("M136 392C112 366 120 324 160 312C190 318 206 342 202 374C184 386 158 392 136 392Z", GLAZE, [["M110 356C150 372 180 374 208 364V400H110Z", dark(GLAZE, 0.5)], ["M134 346C142 328 156 320 172 322C158 330 148 342 144 356Z", light(GLAZE, 0.3)]], 4).line("M126 352C150 342 176 342 200 352", 4, GOLD).line("M136 378C156 380 180 376 198 368", 3, GOLD);
});

function kilnMother(): Creature {
  const stand = solveKiln(KILN_STANCE), { shoulders, upper, lower } = KILN, far = dark(CLAY, 0.18), quarter = Math.PI / 2;
  const pieces = {
    hair: piece("hair", [118, 18, 218, 224], (p) => p.shape("M200 230C150 210 130 160 150 110C160 140 178 140 180 116C182 84 170 66 188 34C208 58 216 76 212 100C226 88 230 60 222 30C254 44 270 74 266 104C280 92 284 76 280 54C312 84 326 120 316 160C312 200 296 222 280 232Z", "#d8431f", [["M206 230C170 200 164 170 172 144C186 160 200 150 202 126C220 134 236 110 240 84C258 104 262 124 256 142C270 136 280 124 284 108C302 140 298 190 272 228Z", HOT], ["M216 230C196 206 194 186 200 166C214 172 226 158 230 138C246 154 250 168 246 182C258 178 266 168 270 158C278 184 272 206 260 228Z", GLOW]], 4)),
    // Behind the grate
    hollow: piece("hollow", [172, 576, 138, 130], (p) => p.shape("M176 702V632C178 578 304 578 306 632V702Z", "#1c0c10", [["M176 702V640C200 600 280 600 306 640V702Z", "#3a120e"]], 0)),
    grate: piece("grate", [172, 576, 138, 130], (p) => { for (const x of [200, 227, 254, 281]) p.line(`M${x} 588V690`, 11).line(`M${x} 588V690`, 5.4, "#59505f").shape(`M${x - 7} 684L${x} 700L${x + 7} 684Z`, "#59505f", [], 2.4); for (const y of [622, 660]) p.line(`M184 ${y}H298`, 11).line(`M184 ${y}H298`, 5.4, "#6d6474"); }),
    body: piece("body", [34, 336, 414, 372], (p) => {
      // The hole for the fire goes round the other way, so nothing is painted there
      p.shape("M44 700C50 560 84 430 142 374C186 336 306 336 346 374C400 430 432 560 438 700ZM300 700V632C298 582 184 582 182 632V700Z", CLAY, [
        ["M40 700C44 540 90 420 160 360L190 356C130 460 122 580 130 704H40Z", dark(CLAY, 0.45)], ["M330 380C376 440 400 540 408 700H390C384 560 360 450 312 384Z", light(CLAY, 0.35), 0.7],
        ["M40 500C160 540 320 540 440 500V520C320 560 160 560 40 520Z", GLAZE], ["M100 410C190 440 300 440 390 410V424C300 454 190 454 96 426Z", GLAZE],
      ], 5);
      for (let i = 0; i < 9; i++) p.shape(`M${72 + i * 38} 514l12 14l12 -14l-12 -10Z`, i % 2 ? GOLD : HOT, [], 2.2);
      // The mouth of the kiln
      p.shape("M158 700V622C160 548 322 548 324 622V700H300V632C298 582 184 582 182 632V700Z", "#5c342c", [["M150 700V622C160 540 200 556 190 620V700Z", dark("#5c342c", 0.5)]], 4.6);
      for (const [x, y, r] of [[164, 660, 0], [166, 620, 14], [184, 586, 40], [216, 566, 68], [254, 564, 100], [290, 578, 130], [312, 610, 160], [318, 652, 178]] as const) p.group(`translate(${x} ${y}) rotate(${r})`, () => p.line("M-13 0H15", 3, "#2b1512"));
      cracks(p, "M92 600L118 622L112 656L138 680M390 592L368 618L380 650M210 460L228 480L222 498M330 452L346 478");
    }),
    neck: piece("neck", [206, 290, 90, 84], (p) => p.shape("M222 296H278L288 356C264 370 234 370 210 356Z", SKIN, [["M206 296H240V372H206Z", dark(SKIN, 0.45)]], 3.6).line("M218 336C238 346 262 346 282 336", 4, GOLD)),
    head: piece("head", [180, 120, 138, 202], (p) => {
      // A white glazed face, repaired with gold where it once broke
      p.shape("M200 218C194 262 212 304 254 316C292 304 306 264 298 216C284 176 212 176 200 218Z", "#f0e2d2", [["M190 200H222C214 250 226 294 260 318H196Z", "#c0a3a4"]], 4);
      // Eyes without a white: embers under a heavy lid
      p.shape("M214 242C226 238 244 243 256 254C244 261 226 259 214 242Z M270 254C278 244 290 240 299 243C294 256 282 261 270 254Z", "#2b0f14", [["M228 236H250V262H228Z M277 236H293V262H277Z", HOT], ["M235 240H243V258H235Z M282 240H288V258H282Z", WHITE]], 0);
      p.add(`<path d="M210 237C226 233 246 240 259 254C244 246 228 243 215 245ZM267 254C276 242 290 236 303 239L298 246C288 243 278 247 267 254Z" fill="${INK}"/>`).line("M224 255Q236 263 248 258M276 258Q286 260 294 252", 1.6, "#7b3a34");
      p.line("M212 226Q234 226 256 242M270 242Q284 228 302 230", 3.4, "#8b2f24").line("M268 254C272 268 274 274 268 277", 2.4, "#8a6a6a").shape("M252 290C262 284 272 284 280 290C272 298 260 298 252 290Z", "#a8362c", [], 2.4);
      p.line("M240 188L248 212L238 228L244 238M298 262L282 272L286 288M206 270L222 280", 3.6, GOLD);
      p.shape("M188 226C186 184 216 160 250 158C288 160 314 186 310 226C292 196 270 190 250 190C228 190 206 198 188 226Z", GLAZE, [["M186 226C188 186 214 164 240 160C216 180 206 200 204 214Z", dark(GLAZE, 0.5)]], 4);
      p.shape("M242 164L250 128L260 164Z M206 180L200 146L222 170Z M280 170L300 146L296 182Z", GOLD, [], 3).dot(251, 176, 6, HOT, 6, 2.6);
    }),
    /** She closes her eyes, and opens her mouth for a cry. */
    lid: piece("lid", [204, 230, 104, 36], (p) => p.shape("M212 238C226 234 246 241 258 254C244 262 224 260 212 238Z M268 254C277 243 290 238 302 240C296 257 282 262 268 254Z", "#ddc6bb", [], 0).line("M213 242Q230 262 257 255M269 255Q286 262 300 243", 4)),
    cry: piece("cry", [242, 274, 48, 42], (p) => p.shape("M250 288C260 280 274 280 282 288C284 302 276 312 266 312C256 312 248 302 250 288Z", "#3a0f12", [["M252 302C260 296 272 296 280 302V314H252Z", HOT]], 3)),
    armF: piece("armF", [shoulders.F[0] - 56, shoulders.F[1] - 46, 112, 264], (p) => clayArm(p, straight(shoulders.F, [upper, lower]), far)),
    ladle: piece("ladle", [-48, -42, 234, 84], scoop),
    fistF: piece("fistF", [-38, -40, 78, 74], fist),
    shoulderF: piece("shoulderF", [292, 304, 100, 96], shoulder(180)),
    armN: piece("armN", [shoulders.N[0] - 56, shoulders.N[1] - 46, 112, 264], (p) => clayArm(p, straight(shoulders.N, [upper, lower]), CLAY)),
    bladeA: piece("bladeA", [-56, -44, 282, 70], blade(1)),
    bladeB: piece("bladeB", [-56, -26, 282, 70], blade(-1)),
    fistN: piece("fistN", [-38, -40, 78, 74], fist),
    shoulderN: piece("shoulderN", [112, 304, 100, 96], shoulder(0)),
  };
  const { armN, armF, jaw } = stand, joints = ({ root, joint, end }: typeof armN) => [root, joint, end], held = (name: string, l: typeof armN, draw: Draw, more = 0) => placed(name, l.end, quarter - l.tip + more, draw);
  return {
    height: 610, face: "140 90 230 230", pieces, still: [
      pieces.hair.art, pieces.hollow.art, drawn("embers", (p) => p.shape("M186 700C180 660 206 650 210 616C228 640 226 654 238 662C240 640 254 632 252 606C280 632 270 650 280 664C290 656 290 646 290 638C304 666 300 690 296 700Z", "#d8431f", [["M196 700C194 668 216 660 222 636C236 656 238 668 250 674C256 660 260 650 258 636C280 660 284 682 282 700Z", HOT], ["M208 700C206 680 224 674 228 660C240 672 242 682 250 686C256 676 260 668 258 658C274 674 276 688 274 700Z", GLOW]], 0)),
      pieces.grate.art, pieces.body.art, drawn("armF", (p) => clayArm(p, joints(armF), far)), held("ladle", armF, scoop), held("fistF", armF, fist), pieces.shoulderF.art, pieces.neck.art, pieces.head.art,
      drawn("armN", (p) => clayArm(p, joints(armN), CLAY)), held("bladeA", armN, blade(1), -jaw / 2), held("bladeB", armN, blade(-1), jaw / 2), held("fistN", armN, fist), pieces.shoulderN.art,
    ].join(""),
  };
}

export const CREATURES = { hound, moth, sentinel, "kiln-mother": kilnMother };
export type CreatureId = keyof typeof CREATURES;
/** Where the Kiln Mother's fire burns, on the grid. */
export const HEARTH = { x: 241, y: 698, width: 112 } as const;
/** How large they are beside a person. */
export const CREATURE_SIZE: Record<CreatureId, number> = { hound: 1.28, moth: 1.05, sentinel: 1, "kiln-mother": 1.42 };
