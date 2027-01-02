import type { Appearance } from "@bell/content";
import { GOLD, INK, PAPER, dark, fold, light, limb, mix } from "./pen.ts";
import type { Pen, Point } from "./pen.ts";
import type { Draw, Fit } from "./rig.ts";

// Everything that covers the trunk, and the skirt that belongs to it. The arms, the legs, what else can hang from the
// belt and what is carried are drawn elsewhere, from the same measures.

/** Shoulders to hips. */
const trunk = (c: number, L: number, R: number, w: number, h: number) =>
  `M${L} 258Q${L + 6} 236 ${c - 24} 228L${c + 26} 228Q${R - 6} 236 ${R} 258C${R - 2} 296 ${c + w + 8} 328 ${c + w} 366L${c + h} 418H${c - h}L${c - w} 366C${c - w - 8} 328 ${L + 2} 296 ${L} 258Z`;
/** The bell of these realms, as a badge. */
const bell = (p: Pen, x: number, y: number, fill: string, k = 1) => p.group(`translate(${x} ${y}) scale(${k})`, () => p.shape("M-12 6C-7 0 -8 -7 -7 -13C-6 -25 10 -25 11 -13C12 -7 11 0 16 6Z", fill, [], 2.2).dot(2, 10, 3.4, fill, 3.4, 1.8));

/**
 * The trunk. `hang` draws whatever hangs from the belt, called at the moment when that belongs behind or over the rest.
 * `own` says whether it is the skirt of this outfit or something else.
 */
type Body = (p: Pen, f: Fit, hang: () => void, own: boolean) => void;

/**
 * A length of cloth that falls from the belt and flares on its way: from `x1` to `x2` at the top, down to two corners. The
 * hem is a wave with a border, and folds run up from it.
 */
function panel(p: Pen, [x1, x2, y]: readonly [number, number, number], [xl, yl, xr, yr]: readonly [number, number, number, number], cloth: string, { trim, band = 13, wave = 12, folds = 2, width = 3.4 }: { trim?: string; band?: number; wave?: number; folds?: number; width?: number } = {}): void {
  const dx = xr - xl, dy = yr - yl, deep = dark(cloth, 0.42), edge = (o: number) => `C${xl + dx * 0.24} ${yl + dy * 0.2 + wave + o} ${xl + dx * 0.44} ${yl + dy * 0.45 + wave * 0.9 + o} ${xl + dx * 0.56} ${yl + dy * 0.56 + o}C${xl + dx * 0.7} ${yl + dy * 0.7 - wave * 0.7 + o} ${xl + dx * 0.86} ${yl + dy * 0.86 + wave * 0.3 + o} ${xr} ${yr + o}`;
  const below = (o: number) => `M${xl - 30} ${yl + o}L${xl} ${yl + o}${edge(o)}L${xr + 30} ${yr + o}V${yr + 60}L${xl - 30} ${yl + 60}Z`, lines = Array.from({ length: folds }, (_, i): [Point, Point] => { const t = (i + 0.9) / (folds + 0.6); return [[xl + dx * t, yl + dy * t + wave * 0.6], [x1 + (x2 - x1) * (0.16 + t * 0.66), y + (yl - y) * (i % 2 ? 0.5 : 0.14)]]; });
  p.shape(`M${x1} ${y}C${x1 + (xl - x1) * 0.16} ${y + (yl - y) * 0.42} ${xl + (x1 - xl) * 0.34} ${y + (yl - y) * 0.74} ${xl} ${yl}${edge(0)}C${xr + (x2 - xr) * 0.34} ${y + (yr - y) * 0.74} ${x2 + (xr - x2) * 0.16} ${y + (yr - y) * 0.42} ${x2} ${y}Z`, cloth, [
    [`M${x1 - 30} ${y}H${x1 + (x2 - x1) * 0.2}C${x1 + (xl - x1) * 0.2 + (x2 - x1) * 0.2} ${y + (yl - y) * 0.5} ${xl + dx * 0.24} ${y + (yl - y) * 0.8} ${xl + dx * 0.2} ${yl + 60}H${xl - 40}Z`, deep, 0.9],
    [lines.slice(0, 1).map(([a, b]) => fold([a[0] + dx * 0.16, a[1]], [b[0] + 5, b[1] + 30], Math.min(18, Math.abs(dx) * 0.17), -0.06)).join(""), light(cloth, 0.3), 0.7],
    [lines.map(([a, b], i) => fold(a, b, Math.min(i % 2 ? 11 : 17, Math.abs(dx) * 0.17), 0.07)).join(""), deep],
    ...(trim ? [[below(-band - 5), dark(cloth, 0.3)], [below(-band), trim]] as const : []),
  ], width);
}
/** The end of a sash in the wind: narrow at the knot, cut at a slant. */
const ribbon = (p: Pen, points: readonly Point[], widths: readonly number[], colour: string) => p.shape(limb(points, widths), colour, [[limb(points.map(([x, y]) => [x - 2, y + 7] as Point), widths.map((w) => w * 0.55)), dark(colour, 0.4)]], 3);

const pathfinderSkirt: Draw = (p, { c, h, cloth, main }) => {
  panel(p, [c + 14, c + h + 5, 398], [c + 40, 524, c + h + 50, 494], dark(cloth, 0.06), { trim: main, band: 9, folds: 1 });
  panel(p, [c - h - 5, c - 4, 398], [c - h - 58, 530, c - 24, 566], cloth, { trim: main, band: 9 });
};
/** Behind the legs: the back of the tunic, and a sash that is far too long for anybody who means to be careful. */
const pathfinderTail: Draw = (p, { c, h, cloth, main }) => {
  panel(p, [c - h, c + h, 398], [c - h - 40, 580, c + h + 12, 560], dark(cloth, 0.4), { trim: dark(main, 0.4), band: 9, folds: 3 });
  ribbon(p, [[c - h + 8, 392], [c - h - 38, 440], [c - h - 62, 520], [c - h - 126, 596]], [16, 26, 36, 5], main);
  ribbon(p, [[c - h + 10, 396], [c - h - 20, 452], [c - h - 28, 540], [c - h - 74, 634]], [14, 23, 32, 5], dark(main, 0.14));
};
const pathfinder: Body = (p, { c, L, R, w, h, cloth, deep, pale, side, glow, folds }, hang) => {
  p.shape(trunk(c, L, R, w, h), cloth, [[side, deep], [glow, pale, 0.55], [folds, deep]], 3.4);
  p.shape(`M${c - 24} 228L${c + 4} 286L${c + 28} 228Z`, "#3a2c40", [], 2.6).line(`M${c - 14} 234L${c + 14} 262M${c - 2} 230L${c + 20} 250M${c + 18} 232L${c - 8} 262M${c + 6} 230L${c - 16} 252`, 1.4, "#8d7c94");
  // Jacket fronts cross, left over right
  p.shape(`M${c + 24} 226L${c + 40} 232L${c + 12} 292L${c - 26} 372L${c - 42} 366L${c - 8} 286Z`, PAPER, [[`M${c - 8} 286L${c - 42} 366L${c - 34} 370L${c + 2} 290Z`, "#c9ab8e"]], 3);
  p.shape(`M${c - 26} 226L${c - 42} 232L${c - 8} 296L${c + 34} 368L${c + 44} 356L${c + 10} 288Z`, PAPER, [[`M${c - 42} 232L${c - 8} 296L${c + 34} 368L${c + 28} 372L${c - 20} 296Z`, "#c9ab8e"]], 3);
  p.line(`M${L + 14} 292C${L + 26} 306 ${L + 34} 312 ${L + 46} 314M${R - 12} 290C${R - 20} 304 ${R - 26} 310 ${R - 36} 312`, 2.4, dark(cloth, 0.55));
  p.shape(`M${R - 26} 238L${R - 8} 246L${c - w + 4} 366L${c - w - 6} 350Z`, "#7a4a2c", [[`M${R - 26} 238L${c - w - 6} 350L${c - w - 2} 358L${R - 18} 242Z`, "#a86d40"]], 3).shape(`M${c - 36} 316L${c - 4} 330L${c - 14} 366L${c - 46} 352Z`, "#8f5a34", [[`M${c - 50} 344L${c - 8} 362L${c - 14} 370H${c - 52}Z`, "#5c351f"], [`M${c - 36} 316L${c - 4} 330L${c - 7} 340L${c - 39} 326Z`, "#b57845"]], 3).dot(c - 24, 336, 4, GOLD, 4, 2);
  hang();
};

const duellistSkirt: Draw = (p, { c, h, cloth, main }) => {
  panel(p, [c + 27, c + h + 6, 410], [c + h + 4, 652, c + h + 92, 604], dark(cloth, 0.06), { trim: main, folds: 1 });
  panel(p, [c - h - 6, c - 18, 410], [c - h - 104, 640, c - h + 10, 688], cloth, { trim: main });
};
const duellistTail: Draw = (p, { c, h, cloth, main }) => panel(p, [c - h, c + h, 404], [c - h - 66, 664, c + h + 62, 640], dark(cloth, 0.46), { trim: dark(main, 0.42), folds: 4, wave: 18 });
const duellist: Body = (p, { c, L, R, w, h, cloth, deep, pale, side, glow, folds }, hang) => {
  p.shape(trunk(c, L, R, w, h), "#3e3450", [[side, "#251b33"], [folds, "#251b33"]], 3.4);
  p.line(`M${c - 2} 262C${c + 12} 300 ${c + 12} 340 ${c + 6} 372M${c - 26} 300C${c} 312 ${c + 24} 310 ${c + 34} 302M${c - 24} 334C${c} 346 ${c + 20} 344 ${c + 32} 336`, 2, "#241930");
  // A coat with a high collar, open in front
  p.shape(`M${c - 22} 222C${c - 34} 230 ${L + 4} 236 ${L - 2} 258C${L} 300 ${c - w - 8} 336 ${c - w - 3} 372L${c - h - 6} 420L${c - 16} 420C${c - 20} 360 ${c - 26} 290 ${c - 8} 256Z`, cloth, [[side, deep], [`M${c - 22} 222L${c - 8} 256C${c - 26} 290 ${c - 20} 360 ${c - 16} 420H${c - 26}C${c - 32} 350 ${c - 36} 290 ${c - 22} 254Z`, pale, 0.8]], 3.4);
  p.shape(`M${c + 28} 222C${c + 40} 230 ${R - 4} 236 ${R + 2} 258C${R} 300 ${c + w + 8} 336 ${c + w + 3} 372L${c + h + 6} 420L${c + 26} 420C${c + 32} 360 ${c + 36} 296 ${c + 18} 258Z`, cloth, [[glow, pale, 0.6], [`M${c + 28} 222L${c + 18} 258C${c + 36} 296 ${c + 32} 360 ${c + 26} 420H${c + 34}C${c + 40} 356 ${c + 44} 296 ${c + 28} 258Z`, deep]], 3.4);
  p.shape(`M${c - 34} 246C${c - 42} 222 ${c - 40} 200 ${c - 30} 188L${c - 6} 258Z`, dark(cloth, 0.1), [[`M${c - 44} 250L${c - 38} 196L${c - 20} 250Z`, deep]], 3.2).shape(`M${c + 36} 246C${c + 46} 222 ${c + 46} 204 ${c + 38} 192L${c + 14} 258Z`, light(cloth, 0.14), [], 3.2);
  hang();
};

const mysticSkirt: Draw = (p, { c, h, cloth, main }) => {
  panel(p, [c + 24, c + h + 5, 392], [c + h + 2, 694, c + h + 96, 642], dark(cloth, 0.06), { trim: main, band: 15, wave: 14, folds: 1 });
  panel(p, [c - h - 5, c - 10, 392], [c - h - 100, 664, c - h + 22, 712], cloth, { trim: main, band: 15, wave: 14 });
};
const mysticTail: Draw = (p, { c, h, cloth, main }) => panel(p, [c - h, c + h, 396], [c - h - 62, 712, c + h + 52, 696], dark(cloth, 0.46), { trim: dark(main, 0.42), band: 15, folds: 4, wave: 18 });
const mystic: Body = (p, { c, L, R, w, h, cloth, deep, pale, main, side, glow, folds }, hang, own) => {
  p.shape(trunk(c, L, R, w, h), cloth, [[side, deep], [glow, pale, 0.55], [folds, deep]], 3.4);
  hang();
  const paper = mix(cloth, PAPER, 0.82), crease = mix(cloth, "#cdb9a4", 0.7);
  if (own) {
    p.shape(`M${c - 26} 226L${c - 6} 240L${c + 2} 268L${c + 10} 240L${c + 28} 226L${c + 36} 234L${c + 26} 300L${c + 27} 400L${c + 36} 640L${c + 5} 672L${c - 30} 642L${c - 20} 400L${c - 20} 300L${c - 38} 234Z`, paper, [[`M${c - 38} 226L${c - 6} 240L${c + 2} 268V690H${c - 36}Z`, crease], [`M${c - 36} 626L${c + 5} 656L${c + 42} 624V690H${c - 36}Z`, main]], 3.2);
    // The bell, stitched in the element's colour
    p.shape(`M${c - 14} 498C${c - 8} 490 ${c - 9} 480 ${c - 8} 472C${c - 7} 456 ${c + 13} 456 ${c + 14} 472C${c + 15} 480 ${c + 14} 490 ${c + 20} 498Z`, main, [], 0).dot(c + 3, 503, 4, main).line(`M${c + 2} 304V340M${c - 7} 318H${c + 11}M${c + 2} 430V446M${c - 6} 536H${c + 12}M${c + 3} 522V560M${c - 4} 550H${c + 10}`, 4, main);
  } else {
    // Over another skirt the long cloth ends under the sash
    p.shape(`M${c - 26} 226L${c - 6} 240L${c + 2} 268L${c + 10} 240L${c + 28} 226L${c + 36} 234L${c + 26} 300L${c + 28} 392H${c - 24}L${c - 20} 300L${c - 38} 234Z`, paper, [[`M${c - 38} 226L${c - 6} 240L${c + 2} 268V400H${c - 30}Z`, crease]], 3.2).line(`M${c + 2} 304V340M${c - 7} 318H${c + 11}`, 4, main);
  }
  p.shape(`M${L - 6} 262C${L + 2} 232 ${c - 34} 222 ${c - 24} 224L${c - 6} 258C${c - 36} 288 ${L + 26} 296 ${L + 4} 292Z M${R + 6} 262C${R - 2} 232 ${c + 38} 222 ${c + 28} 224L${c + 12} 258C${c + 40} 286 ${R - 22} 294 ${R - 2} 290Z`, dark(cloth, 0.12), [[`M${L - 10} 226H${c - 40}V300H${L - 10}Z`, deep]], 3.4).line(`M${L + 4} 288C${L + 28} 290 ${c - 38} 282 ${c - 12} 256M${R - 2} 286C${R - 24} 288 ${c + 42} 280 ${c + 18} 256`, 3, main);
};

const sentinelSkirt: Draw = (p, { c, h, cloth, main, look }) => {
  panel(p, [c + 18, c + h + 6, 400], [c + 42, 560, c + h + 48, 536], dark(cloth, 0.3), { trim: GOLD, band: 8 });
  panel(p, [c - h - 6, c - 14, 400], [c - h - 52, 556, c - 28, 582], dark(cloth, 0.22), { trim: GOLD, band: 8 });
  if (!look.traits?.includes("apron")) p.shape(`M${c - 17} 404H${c + 25}L${c + 31} 556L${c + 5} 588L${c - 24} 558Z`, main, [[`M${c - 30} 400H${c - 6}L${c - 12} 600H${c - 34}Z`, dark(main, 0.4)], [fold([c + 12, 590], [c + 8, 450], 12), dark(main, 0.4)]], 3.2).line(`M${c - 13} 420L${c - 18} 552L${c + 5} 576L${c + 25} 550L${c + 21} 420`, 2.8, GOLD);
  for (const [x, y, wide, turn, far] of [[c + 34, 402, 46, -12, true], [c - 2, 408, 52, -1, false], [c - 40, 404, 48, 12, false]] as const) p.group(`translate(${x} ${y}) rotate(${turn})`, () => {
    const plate = far ? dark(cloth, 0.2) : cloth;
    for (let i = 2; i >= 0; i--) p.shape(`M${-wide / 2 - i * 2} ${i * 24}H${wide / 2 + i * 2}V${i * 24 + 28}Q0 ${i * 24 + 36} ${-wide / 2 - i * 2} ${i * 24 + 28}Z`, plate, [[`M${-wide} ${i * 24 - 4}H${-wide * 0.18}V${i * 24 + 40}H${-wide}Z`, dark(plate, 0.42)], [`M${-wide} ${i * 24 + 22}H${wide}V${i * 24 + 25.500}H${-wide}Z`, GOLD]], 2.8);
  });
};
const sentinelTail: Draw = (p, { c, h, cloth }) => panel(p, [c - h, c + h, 400], [c - h - 30, 590, c + h + 22, 576], dark(cloth, 0.5), { trim: dark(GOLD, 0.4), band: 8, folds: 3 });
const sentinel: Body = (p, { c, L, R, w, h, cloth, deep, pale, side, glow }, hang) => {
  p.shape(trunk(c, L, R, w, h), "#43364e", [[side, "#291d36"]], 3.4);
  hang();
  p.shape(`M${L + 8} 254C${L + 22} 240 ${c - 26} 236 ${c - 16} 236Q${c + 2} 252 ${c + 20} 236C${c + 36} 238 ${R - 18} 244 ${R - 6} 254L${c + w + 6} 330L${c + w + 4} 372Q${c} 392 ${c - w - 4} 372L${c - w - 6} 330Z`, cloth, [[side, deep], [glow, pale, 0.8], [`M${L} 324Q${c} 346 ${R} 322V334Q${c} 358 ${L} 336Z`, dark(cloth, 0.62)], [`M${L} 352Q${c} 374 ${R} 350V358Q${c} 382 ${L} 360Z`, dark(cloth, 0.62)], [`M${c - 24} 268C${c - 12} 284 ${c + 18} 284 ${c + 32} 266L${c + 26} 298Q${c + 4} 314 ${c - 18} 298Z`, light(cloth, 0.24), 0.8]], 3.6);
  p.shape(`M${c - 9} 312C${c - 4} 306 ${c - 5} 299 ${c - 4} 293C${c - 3} 281 ${c + 13} 281 ${c + 14} 293C${c + 15} 299 ${c + 14} 306 ${c + 19} 312Z`, GOLD, [], 2.2).dot(c + 5, 316, 3.4, GOLD, 3.4, 1.8);
  p.line(`M${L + 24} 262L${c - w + 6} 326M${R - 18} 262L${c + w - 4} 326`, 4, GOLD);
  for (let i = 2; i >= 0; i--) p.shape(`M${L + 24} ${238 + i * 20}C${L} ${232 + i * 20} ${L - 20} ${244 + i * 22} ${L - 24} ${264 + i * 24}L${L - 20} ${280 + i * 23}C${L - 4} ${268 + i * 20} ${L + 12} ${268 + i * 20} ${L + 30} ${272 + i * 18}Z`, light(cloth, 0.08), [[`M${L - 30} ${256 + i * 24}L${L + 34} ${258 + i * 19}V${300 + i * 20}H${L - 30}Z`, dark(cloth, 0.4)]], 3).line(`M${L - 18} ${275 + i * 23}C${L - 4} ${263 + i * 20} ${L + 12} ${263 + i * 20} ${L + 28} ${267 + i * 18}`, 3, GOLD);
};

// ───────────── Drifter: a torn waistcoat over a bandaged chest ─────────────

const drifter: Body = (p, { c, L, R, w, h, cloth, deep, pale, main, side, glow }, hang) => {
  const linen = "#e6d6b8", worn = dark(cloth, 0.12);
  p.shape(trunk(c, L, R, w, h), linen, [[side, dark(linen, 0.34)]], 3.4);
  for (let i = 0; i < 6; i++) p.line(`M${L + 6} ${268 + i * 20}Q${c} ${290 + i * 17 + (i % 2 ? 12 : 0)} ${R - 6} ${262 + i * 21}`, 2, dark(linen, 0.42));
  hang();
  // Two ragged fronts that were a long coat once
  p.shape(`M${c - 22} 226C${c - 36} 230 ${L + 2} 234 ${L - 4} 252L${L - 9} 268L${L - 1} 266L${L} 286C${L + 4} 320 ${c - w - 6} 344 ${c - w - 4} 370L${c - h - 12} 440L${c - h - 22} 486L${c - h - 6} 470L${c - h - 10} 512L${c - h + 12} 474L${c - h + 16} 498L${c - 16} 446C${c - 28} 380 ${c - 34} 306 ${c - 12} 262Z`, worn, [
    [`M${L - 30} 226H${c - 40}C${c - 54} 300 ${c - 40} 380 ${c - 44} 530H${L - 40}Z`, deep], [`M${c - 22} 226L${c - 12} 262C${c - 34} 306 ${c - 28} 380 ${c - 16} 446H${c - 26}C${c - 38} 380 ${c - 44} 306 ${c - 24} 258Z`, pale, 0.7],
  ], 3.4);
  p.shape(`M${c + 28} 226C${c + 42} 230 ${R - 2} 234 ${R + 4} 252L${R + 8} 270L${R} 266C${R - 1} 306 ${c + w + 8} 340 ${c + w + 4} 370L${c + h + 14} 440L${c + h + 30} 478L${c + h + 12} 466L${c + h + 10} 500L${c + h - 8} 462L${c + 26} 444C${c + 34} 380 ${c + 40} 306 ${c + 18} 262Z`, worn, [
    [glow, pale, 0.5], [`M${c + 28} 226L${c + 18} 262C${c + 40} 306 ${c + 34} 380 ${c + 26} 444H${c + 35}C${c + 44} 376 ${c + 50} 306 ${c + 30} 258Z`, deep],
  ], 3.4);
  // A patch, sewn on by somebody who had never sewn
  p.shape(`M${c + 30} 314L${c + 48} 308L${c + 50} 334L${c + 34} 338Z`, mix(main, "#6a5a4e", 0.4), [], 2).line(`M${c + 27} 320h7M${c + 29} 330h7M${c + 38} 306v7M${c + 45} 331v7`, 1.8, linen);
  // The collar stands up on one side only
  p.shape(`M${c - 36} 250C${c - 46} 224 ${c - 42} 204 ${c - 34} 192L${c - 26} 204L${c - 20} 198L${c - 8} 258Z`, dark(cloth, 0.2), [[`M${c - 48} 254L${c - 40} 200L${c - 22} 254Z`, deep]], 3.2);
  p.shape(`M${c + 14} 262L${c + 30} 222L${c + 48} 236L${c + 40} 252Z`, light(cloth, 0.1), [], 3);
};

/** What is left of the back of the coat. */
const drifterTail: Draw = (p, { c, h, cloth, main }) => {
  const worn = dark(cloth, 0.4);
  p.shape(`M${c - h} 396C${c - h - 20} 470 ${c - h - 50} 540 ${c - h - 84} 612L${c - h - 52} 600L${c - h - 48} 650L${c - h - 16} 606L${c - 20} 640L${c - 4} 596L${c + 26} 634L${c + 44} 590L${c + h + 40} 606C${c + h + 26} 530 ${c + h + 10} 460 ${c + h} 396Z`, worn, [[fold([c - h - 30, 640], [c - h + 10, 430], 20) + fold([c - 10, 640], [c - 6, 440], 18) + fold([c + 40, 620], [c + 24, 440], 16), dark(worn, 0.45)]], 3.4);
  ribbon(p, [[c - h + 6, 392], [c - h - 44, 434], [c - h - 66, 506], [c - h - 130, 574]], [15, 25, 33, 5], main);
};

// ───────────── Lantern night: a robe for the one night when nobody fights ─────────────

/** A paper lantern, stitched into the cloth. */
const lantern = (p: Pen, second: string, [x, y, k]: readonly [number, number, number]) =>
  p.add(`<g transform="translate(${x} ${y}) scale(${k})"><circle r="19" fill="#ffd27a" opacity=".28"/><path d="M-6 -13H6V-10C14 -8 14 8 6 10V13H-6V10C-14 8 -14 -8 -6 -10Z" fill="#ffcf6e"/><path d="M-6 -13H6V-10H-6ZM-6 10H6V13H-6Z" fill="${second}"/><path d="M-10 -4H10M-11 1H11M-10 6H10" stroke="#e08a2e" stroke-width="1.6" fill="none"/></g>`);
const lanternNightSkirt: Draw = (p, { c, h, cloth, deep, pale, main, second }) => {
  const paper = "#fff3d8";
  // Skirt, folded left over right and opened by the step
  p.shape(`M${c - h - 2} 396C${c - h - 10} 470 ${c - h - 34} 556 ${c - h - 44} 616Q${c - 40} 634 ${c + 4} 622L${c + 12} 520L${c + 34} 612Q${c + h + 16} 616 ${c + h + 40} 598C${c + h + 30} 540 ${c + h + 12} 470 ${c + h + 2} 396Z`, cloth, [
    [`M${c - h - 60} 390H${c - 28}C${c - 34} 480 ${c - 56} 560 ${c - 62} 640H${c - h - 60}Z`, deep], [`M${c + 12} 520L${c + 34} 612L${c + 56} 610L${c + 16} 470Z`, deep], [`M${c + h - 4} 396C${c + h + 6} 470 ${c + h + 22} 540 ${c + h + 30} 600H${c + h + 50}V396Z`, pale, 0.6],
    // Waves along the hem
    [`M${c - h - 60} 640V590Q${c - h - 30} 570 ${c - h - 6} 588Q${c - 34} 566 ${c - 14} 590Q${c + 6} 572 ${c + 26} 588Q${c + 50} 566 ${c + 70} 584Q${c + 90} 566 ${c + 110} 580V640Z`, main], [`M${c - h - 60} 606Q${c - h - 30} 586 ${c - h - 6} 604Q${c - 34} 582 ${c - 14} 606Q${c + 6} 588 ${c + 26} 604Q${c + 50} 582 ${c + 70} 600Q${c + 90} 582 ${c + 110} 596V601Q${c + 90} 588 ${c + 70} 606Q${c + 50} 588 ${c + 26} 610Q${c + 6} 594 ${c - 14} 612Q${c - 34} 588 ${c - h - 6} 610Q${c - h - 30} 592 ${c - h - 60} 612Z`, paper, 0.9],
  ], 3.6);
  // Paper lanterns drift up the cloth
  for (const at of [[c - 40, 540, 1], [c - 14, 486, 0.8], [c + 44, 528, 0.95], [c - 50, 462, 0.7], [c + 34, 460, 0.66]] as const) lantern(p, second, at);
};
const lanternNight: Body = (p, { c, L, R, w, h, cloth, deep, pale, main, second, side, glow, folds }, hang) => {
  const hem = light(cloth, 0.1), paper = "#fff3d8";
  p.shape(trunk(c, L, R, w, h), cloth, [[side, deep], [glow, pale, 0.5], [folds, deep]], 3.4);
  hang();
  for (const at of [[L + 20, 288, 0.7], [R - 16, 304, 0.66]] as const) lantern(p, second, at);
  // Collar: white under the colour of the element
  p.shape(`M${c - 24} 226L${c - 34} 230L${c - 4} 296L${c + 26} 342L${c + 38} 332L${c + 10} 284Z`, paper, [[`M${c - 34} 230L${c - 4} 296L${c + 26} 342L${c + 20} 346L${c - 14} 296Z`, "#d9c3b4"]], 2.8);
  p.shape(`M${c + 26} 224L${c + 40} 230L${c + 12} 290L${c - 24} 344L${c - 38} 336L${c - 8} 286Z`, main, [[`M${c - 8} 286L${c - 38} 336L${c - 32} 340L${c + 2} 288Z`, dark(main, 0.36)]], 3);
  // A broad belt of stiff silk with a bow behind
  p.shape(`M${c - w - 8} 392C${c - h - 40} 356 ${c - h - 62} 360 ${c - h - 60} 382C${c - h - 60} 402 ${c - h - 34} 412 ${c - w - 8} 404C${c - h - 26} 424 ${c - h - 36} 452 ${c - h - 34} 474L${c - h - 14} 470C${c - h - 10} 446 ${c - w} 424 ${c - w + 8} 408Z`, second, [[`M${c - h - 70} 386Q${c - h - 30} 392 ${c - w + 8} 396V480H${c - h - 70}Z`, dark(second, 0.32)]], 3.2);
  p.shape(`M${c - w - 7} 342C${c - 18} 354 ${c + 18} 354 ${c + w + 7} 342L${c + w + 13} 404C${c + 22} 420 ${c - 24} 420 ${c - w - 13} 404Z`, second, [[`M${c - w - 20} 336H${c - 20}C${c - 26} 370 ${c - 20} 400 ${c - 22} 424H${c - w - 20}Z`, dark(second, 0.32)], [`M${c - w - 20} 362C${c - 18} 374 ${c + 18} 374 ${c + w + 20} 360V369C${c + 18} 384 ${c - 18} 384 ${c - w - 20} 372Z`, light(second, 0.4), 0.8]], 3.2);
  p.line(`M${c - w - 9} 382C${c - 20} 394 ${c + 18} 394 ${c + w + 10} 380`, 7, INK).line(`M${c - w - 9} 382C${c - 20} 394 ${c + 18} 394 ${c + w + 10} 380`, 4.4, main);
  bell(p, c + 18, 398, hem);
};

// ───────────── Night guard: close, dark and quiet ─────────────

const nightCloth = (cloth: string) => mix(cloth, "#171228", 0.72);
const nightwatchSkirt: Draw = (p, { c, h, cloth }) => {
  const night = nightCloth(cloth);
  // Long tails, cut to a point
  p.shape(`M${c - h - 4} 408C${c - h - 14} 470 ${c - h - 34} 540 ${c - h - 58} 606L${c - 44} 574L${c - 22} 430L${c + 10} 430L${c + 22} 590L${c + 48} 548L${c + h + 30} 566C${c + h + 22} 510 ${c + h + 10} 460 ${c + h + 4} 408Z`, night, [
    [`M${c - h - 70} 400H${c - 32}C${c - 36} 480 ${c - 60} 560 ${c - 70} 620H${c - h - 70}Z`, dark(night, 0.5)], [`M${c - h - 58} 606L${c - 44} 574L${c - 40} 552L${c - h - 48} 582ZM${c + 22} 590L${c + 48} 548L${c + h + 30} 566L${c + h + 26} 548L${c + 46} 530L${c + 20} 570Z`, cloth], [`M${c + 10} 430L${c + 22} 590L${c + 32} 574L${c + 24} 426Z`, dark(night, 0.5)],
  ], 3.6);
};
const nightwatchTail: Draw = (p, { c, h, cloth, main }) => {
  const night = dark(nightCloth(cloth), 0.3);
  panel(p, [c - h, c - 4, 402], [c - h - 88, 660, c - h - 22, 622], night, { trim: dark(cloth, 0.2) }); panel(p, [c - 8, c + h, 402], [c + 2, 640, c + h + 54, 620], night, { trim: dark(cloth, 0.2) });
  ribbon(p, [[c - h + 8, 394], [c - h - 44, 436], [c - h - 74, 510], [c - h - 134, 576]], [13, 21, 28, 4], main);
};
const nightwatch: Body = (p, { c, L, R, w, h, cloth, deep, main, side, glow, folds }, hang) => {
  const night = nightCloth(cloth), edge = light(night, 0.26), steel = "#b9c3da";
  hang();
  p.shape(trunk(c, L, R, w, h), night, [[side, dark(night, 0.5)], [glow, edge, 0.7], [folds, dark(night, 0.5)]], 3.4);
  // The front closes along one side, under a row of small catches
  p.shape(`M${c + 24} 228L${R - 10} 240C${R - 14} 290 ${c + w + 4} 330 ${c + w} 366L${c + h - 2} 414L${c - 6} 418C${c - 2} 350 ${c + 4} 300 ${c + 24} 228Z`, cloth, [[`M${c + 24} 228C${c + 4} 300 ${c - 2} 350 ${c - 6} 418H${c + 8}C${c + 12} 350 ${c + 18} 300 ${c + 34} 236Z`, deep], [glow, light(cloth, 0.3), 0.7]], 3);
  for (let i = 0; i < 4; i++) p.shape(`M${c + 8 - i * 3} ${276 + i * 28}l16 3l-1 8l-16 -3Z`, steel, [], 1.8);
  // A collar up to the chin
  p.shape(`M${c - 32} 250C${c - 30} 226 ${c - 26} 206 ${c - 22} 194C${c - 4} 208 ${c + 18} 212 ${c + 32} 206C${c + 36} 222 ${c + 40} 236 ${c + 40} 248C${c + 18} 266 ${c - 14} 266 ${c - 32} 250Z`, night, [[`M${c - 40} 256L${c - 24} 190L${c - 6} 204L${c - 12} 268Z`, dark(night, 0.5)], [`M${c - 24} 190C${c - 4} 206 ${c + 18} 210 ${c + 34} 204V211C${c + 18} 217 ${c - 6} 213 ${c - 26} 199Z`, main]], 3.2);
  // Two narrow plates that turn a knife, held by crossed straps
  p.line(`M${L + 8} 262L${c + w + 2} 360M${c + 38} 250L${c - w - 2} 352`, 11, INK).line(`M${L + 8} 262L${c + w + 2} 360M${c + 38} 250L${c - w - 2} 352`, 6.500, "#6b4a3c");
  p.shape(`M${c - 20} 288L${c + 2} 280L${c + 20} 290L${c + 16} 322L${c} 334L${c - 17} 320Z`, steel, [[`M${c - 24} 278H${c - 4}V340H${c - 24}Z`, "#77819f"], [`M${c + 4} 282L${c + 18} 290L${c + 16} 300L${c + 4} 292Z`, "#f4f8ff"]], 2.8);
  p.shape(`M${c - 9} 314C${c - 5} 309 ${c - 6} 304 ${c - 5} 299C${c - 4} 290 ${c + 6} 290 ${c + 7} 299C${c + 7} 304 ${c + 7} 309 ${c + 11} 314Z`, main, [], 1.6).dot(c + 1, 317, 2.4, main);
};

// ───────────── Kilnfire: lacquer that was fired with the Kiln Mother's own coals ─────────────

const lacquer = (cloth: string) => mix(cloth, "#1d1326", 0.66), COAL = "#ff7b2e", HOT = "#ffd884", flame = (p: Pen, d: string) => p.line(d, 5.500, COAL, 0.55).line(d, 2.400, HOT);
const kilnfireSkirt: Draw = (p, { c, h, cloth }) => {
  const black = lacquer(cloth);
  // A coat whose hem burns without ever burning up
  p.shape(`M${c - h - 6} 404C${c - h - 18} 474 ${c - h - 44} 540 ${c - h - 80} 598L${c - h - 44} 584L${c - h - 40} 620L${c - h - 8} 580L${c - 20} 606L${c - 10} 440L${c + 24} 440L${c + 48} 590L${c + 64} 556L${c + 88} 578L${c + h + 40} 536L${c + h + 62} 540C${c + h + 38} 490 ${c + h + 14} 450 ${c + h + 6} 404Z`, cloth, [
    [`M${c - h - 90} 396H${c - 30}C${c - 38} 480 ${c - 60} 560 ${c - 70} 630H${c - h - 90}Z`, dark(cloth, 0.46)], [`M${c + 24} 440L${c + 48} 590L${c + 58} 572L${c + 36} 430Z`, dark(cloth, 0.46)],
    [`M${c - h - 80} 598L${c - h - 44} 584L${c - h - 40} 620L${c - h - 8} 580L${c - 20} 606L${c - 18} 574L${c - h + 2} 548L${c - h - 24} 580L${c - h - 30} 548L${c - h - 66} 566ZM${c + 48} 590L${c + 64} 556L${c + 88} 578L${c + h + 40} 536L${c + h + 62} 540L${c + h + 48} 512L${c + h + 32} 512L${c + 84} 548L${c + 62} 528L${c + 44} 560Z`, COAL],
    [`M${c - h - 80} 598L${c - h - 44} 584L${c - h - 40} 620L${c - h - 8} 580L${c - 20} 606L${c - 19} 592L${c - h - 4} 566L${c - h - 34} 602L${c - h - 38} 570L${c - h - 74} 586ZM${c + 48} 590L${c + 64} 556L${c + 88} 578L${c + h + 40} 536L${c + h + 62} 540L${c + h + 57} 530L${c + h + 38} 525L${c + 87} 564L${c + 64} 543L${c + 47} 575Z`, HOT],
  ], 3.6);
  // Three guards for the thighs, shaped like tongues of flame
  for (const [x, turn, far] of [[c + 32, -13, true], [c - 40, 13, false], [c - 4, 0, false]] as const) p.group(`translate(${x} 402) rotate(${turn})`, () => {
    const k = far ? dark(black, 0.2) : black;
    p.shape("M-23 0H23C27 34 20 58 0 82C-20 58 -27 34 -23 0Z", k, [["M-34 -4H-7C-12 30 -8 60 0 86H-34Z", dark(k, 0.45)]], 3).line("M-17 7C-19 36 -14 52 0 70C14 52 19 36 17 7", 2.6, GOLD);
    if (!far) flame(p, "M-2 16L5 28L-3 38L2 50");
  });
};
const kilnfireTail: Draw = (p, { c, h, cloth }) => panel(p, [c - h, c + h, 402], [c - h - 70, 650, c + h + 46, 628], dark(cloth, 0.5), { trim: dark(COAL, 0.3), folds: 4, wave: 20 });
const kilnfire: Body = (p, { c, L, R, w, h, cloth, main, side, glow }, hang, own) => {
  const black = lacquer(cloth);
  // The breastplate ends at the belt. Without the skirt that belongs to it, a dark jacket shows below
  if (!own) p.shape(trunk(c, L, R, w, h), dark(black, 0.2), [[side, dark(black, 0.5)]], 3.4);
  hang();
  p.shape(`M${L + 6} 254C${L + 22} 238 ${c - 28} 234 ${c - 18} 234Q${c + 2} 254 ${c + 22} 234C${c + 38} 236 ${R - 16} 242 ${R - 4} 254L${c + w + 7} 328C${c + w + 8} 350 ${c + w + 5} 366 ${c + w + 5} 376Q${c} 394 ${c - w - 5} 376C${c - w - 5} 362 ${c - w - 8} 346 ${c - w - 7} 328Z`, black, [[side, dark(black, 0.5)], [glow, light(black, 0.26), 0.9], [`M${c - 26} 262C${c - 12} 282 ${c + 18} 282 ${c + 36} 260L${c + 30} 292Q${c + 4} 308 ${c - 20} 292Z`, light(black, 0.2), 0.9]], 3.6);
  // Cracks from the firing still glow
  flame(p, `M${c - 34} 268L${c - 22} 288L${c - 30} 304L${c - 14} 322L${c - 20} 342M${c - 22} 288L${c - 8} 292M${c + 42} 270L${c + 30} 296L${c + 38} 312L${c + 24} 336M${c + 30} 296L${c + 18} 300`);
  p.line(`M${L + 10} 256C${L + 24} 242 ${c - 28} 239 ${c - 20} 239Q${c + 2} 260 ${c + 24} 239C${c + 38} 241 ${R - 16} 247 ${R - 8} 256`, 3, GOLD).line(`M${c - w - 6} 362Q${c} 382 ${c + w + 6} 360`, 3, GOLD);
  bell(p, c + 3, 336, GOLD, 1.15);
  p.shape(`M${c - 38} 250C${c - 46} 226 ${c - 44} 204 ${c - 34} 186C${c - 30} 206 ${c - 20} 232 ${c - 4} 256Z`, main, [[`M${c - 50} 254L${c - 42} 196L${c - 24} 254Z`, dark(main, 0.4)]], 3.2).shape(`M${c + 40} 248C${c + 50} 224 ${c + 50} 206 ${c + 42} 190C${c + 38} 210 ${c + 28} 234 ${c + 12} 256Z`, light(main, 0.08), [], 3.2);
  // Shoulder guards that curl up like fire
  p.shape(`M${R - 24} 240C${R - 2} 230 ${R + 20} 236 ${R + 38} 216C${R + 40} 244 ${R + 32} 268 ${R + 14} 284L${R - 12} 270Z`, dark(black, 0.1), [[`M${R - 24} 262L${R + 40} 262V290H${R - 24}Z`, dark(black, 0.5)]], 3.2).line(`M${R - 16} 246C${R + 2} 240 ${R + 18} 242 ${R + 32} 230`, 3, GOLD);
  p.shape(`M${L + 34} 236C${L + 10} 226 ${L - 14} 232 ${L - 40} 206C${L - 44} 242 ${L - 36} 274 ${L - 18} 298L${L + 26} 284Z`, black, [[`M${L - 46} 262L${L + 34} 266V304H${L - 46}Z`, dark(black, 0.5)], [`M${L - 40} 206C${L - 14} 232 ${L + 10} 226 ${L + 34} 236V243C${L + 10} 235 ${L - 16} 242 ${L - 40} 220Z`, light(black, 0.4)]], 3.4).line(`M${L - 30} 236C${L - 12} 248 ${L + 8} 246 ${L + 28} 250M${L - 16} 290L${L + 24} 278`, 3, GOLD);
  flame(p, `M${L - 20} 254L${L - 8} 264L${L - 14} 276M${L - 8} 264L${L + 8} 266`);
};

// ───────────── The list ─────────────

/**
 * An outfit is a body, a skirt, a pair of sleeves and a colour for the trousers. To add one: draw `body` from the measures
 * of the fit, never from fixed numbers, so that it suits both builds, call `hang` where the belt is, and add its id to the
 * manifest.
 */
export interface Outfit {
  body: Body;
  /** What hangs from the belt, unless something else is worn there, and what of it is seen behind the legs. */
  skirt?: Draw;
  tail?: Draw;
  trousers: (cloth: string) => string;
  /** How far the sleeve reaches: along the upper arm when `short`, along the forearm otherwise. Widths from the shoulder down. Null for none. */
  sleeve: { end: number; widths: readonly number[]; short?: boolean } | null;
  /** When the far sleeve differs. */
  farSleeve?: { end: number; widths: readonly number[] };
  /** What covers the forearm. */
  forearm: "linen" | "bracer" | "plate" | "dark";
  /** Gloves without fingers. */
  gloves?: true;
  /** Metal over the shins. It belongs to the skirt. */
  greaves?: boolean;
  /** Has a belt of its own and needs no sash: always, or only with its own skirt. */
  belted?: "always" | "skirt";
}
const onto = (c: string, t: number) => (cloth: string) => mix(cloth, c, t);
export const OUTFITS: Record<Appearance["outfit"], Outfit> = {
  pathfinder: { body: pathfinder, skirt: pathfinderSkirt, tail: pathfinderTail, trousers: onto("#2c2038", 0.6), sleeve: { end: 0.62, widths: [50, 55, 62], short: true }, forearm: "bracer", gloves: true },
  duellist: { body: duellist, skirt: duellistSkirt, tail: duellistTail, trousers: onto("#2c2038", 0.6), sleeve: { end: 0.34, widths: [48, 46, 43, 46] }, forearm: "bracer", gloves: true },
  mystic: { body: mystic, skirt: mysticSkirt, tail: mysticTail, trousers: onto("#2a1a3c", 0.5), sleeve: { end: 0.6, widths: [54, 62, 78, 118] }, forearm: "linen" },
  sentinel: { body: sentinel, skirt: sentinelSkirt, tail: sentinelTail, trousers: onto("#33263a", 0.74), sleeve: null, forearm: "plate", gloves: true, greaves: true, belted: "skirt" },
  drifter: { body: drifter, tail: drifterTail, trousers: onto("#3a2c34", 0.7), sleeve: null, forearm: "bracer", gloves: true },
  "lantern-night": { body: lanternNight, skirt: lanternNightSkirt, trousers: onto("#f3e9d5", 0.7), sleeve: { end: 0.3, widths: [54, 66, 86, 122] }, forearm: "linen", belted: "always" },
  nightwatch: { body: nightwatch, skirt: nightwatchSkirt, tail: nightwatchTail, trousers: onto("#15101f", 0.78), sleeve: { end: 0.24, widths: [48, 44, 38, 36] }, forearm: "dark", gloves: true },
  kilnfire: { body: kilnfire, skirt: kilnfireSkirt, tail: kilnfireTail, trousers: onto("#1d1326", 0.74), sleeve: { end: 0.1, widths: [48, 46, 42, 46] }, forearm: "plate", gloves: true, greaves: true, belted: "skirt" },
};
