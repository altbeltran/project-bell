import type { Appearance } from "@bell/content";
import { GOLD, INK, dark, light, mix } from "./pen.ts";
import type { Pen, Point } from "./pen.ts";
import { forearmOf, greave, outline, strapOn, stripe } from "./limbs.ts";
import { between, jointsOf, legOf } from "./rig.ts";
import type { Fit, Kit } from "./rig.ts";

// What is worn over the clothes. Each piece says what it adds to each layer, and starts from the joints and measures of
// the body it is worn on. To add one: write its kit here and its name in the manifest.

type Side = "near" | "far";
/** A strap around a limb between two joints, at right angles to it. */
export function band(p: Pen, a: Point, b: Point, t: number, half: number, fill: string, width = 3.6): void {
  const [x, y] = between(a, b, t), l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, ux = (b[0] - a[0]) / l, uy = (b[1] - a[1]) / l, n = (v: number) => v.toFixed(1);
  const d = `M${n(x + uy * half)} ${n(y - ux * half)}Q${n(x + ux * 7)} ${n(y + uy * 7)} ${n(x - uy * half)} ${n(y + ux * half)}`;
  p.line(d, width + 2.9, INK).line(d, width, fill);
}
const STEEL = "#97a2bf", LEATHER = "#6b4330", STRAW = "#e8cf94";

// ───────────── Neck ─────────────

const scarf: Kit = {
  torso: (p, { main }) => {
    const k = light(main, 0.06);
    p.shape("M202 218C220 240 270 242 294 214C308 228 308 254 292 266C262 286 220 280 200 260C190 244 192 228 202 218Z", k, [["M188 238C220 268 272 268 308 240V290H188Z", dark(k, 0.36)], ["M250 238C270 238 284 230 294 218L300 226C288 242 270 248 252 248Z", light(k, 0.5), 0.7]], 3.4).line("M216 238C236 250 268 250 288 236M210 254C230 266 252 268 266 264", 2.4, dark(k, 0.55));
  },
  back: (p, { main, second }) => {
    p.shape("M222 232C176 236 146 268 100 256C68 248 46 262 16 292C58 286 84 306 124 298C170 288 200 270 234 258Z", second, [["M234 258C196 268 166 284 124 298C84 306 58 286 16 292C60 270 116 284 222 246Z", dark(second, 0.36)], ["M222 232C176 236 146 268 100 256L96 262C140 274 176 250 224 240Z", light(second, 0.45), 0.8]], 3.4);
    p.shape("M224 238C184 254 162 300 116 314C88 324 70 344 56 374C92 354 122 360 154 338C190 312 210 280 238 264Z", main, [["M238 264C210 284 190 312 154 338C122 360 92 354 56 374C98 336 168 304 232 252Z", dark(main, 0.36)], ["M224 238C184 254 162 300 116 314L112 322C160 308 186 268 228 246Z", light(main, 0.45), 0.8]], 3.4);
  },
};
const beads: Kit = {
  torso: (p, { main }) => {
    const wood = "#7d4a34", at = (t: number): Point => [212 + 78 * t, 236 + 4 * 74 * t * (1 - t) + 4 * t];
    p.line("M212 236Q252 384 290 240", 2.4, INK);
    for (let i = 0; i <= 10; i++) {
      const [x, y] = at(i / 10), big = i === 5, r = big ? 9.5 : 7.2, c = big ? main : i % 2 ? wood : dark(wood, 0.16);
      p.dot(+x.toFixed(1), +y.toFixed(1), r, c, r, 2.4).dot(+(x + r * 0.3).toFixed(1), +(y - r * 0.34).toFixed(1), r * 0.26, "#ffe9c4");
    }
    p.shape("M244 322C248 317 247 312 247 308H257C257 312 256 317 260 322Z", GOLD, [], 2).line("M249 325L247 342M252 325V346M255 325L257 342", 2.2, main);
  },
};
/** Two ribbons, as long as the wind allows. */
const streamer: Kit = {
  torso: (p, { main, second }) => {
    const k = light(main, 0.06);
    p.shape("M205 220C224 238 268 238 291 216L296 232C272 256 224 256 203 238Z", k, [["M198 232C226 250 270 250 300 226V262H198Z", dark(k, 0.36)], ["M250 233C268 232 282 226 291 217L294 223C282 234 268 240 251 240Z", light(k, 0.5), 0.8]], 3.2);
    p.shape("M206 226C196 224 190 234 196 242C190 250 198 260 208 254C218 252 220 232 206 226Z", second, [["M186 220H202V264H186Z", dark(second, 0.36)]], 2.8);
  },
  back: (p, { main, second }) => {
    p.shape("M222 226C182 216 152 256 108 244C74 234 38 222 4 246L30 256L10 272C44 256 74 270 106 270C152 270 184 250 230 246Z", main, [["M230 246C184 250 152 270 106 270C74 270 44 256 10 272L22 262C60 250 80 262 108 258C152 252 180 240 226 238Z", dark(main, 0.36)], ["M222 226C182 216 152 256 108 244L106 249C152 262 182 226 224 233Z", light(main, 0.5), 0.8]], 3.2);
    p.shape("M224 234C190 246 176 296 130 306C92 314 58 314 28 346L54 348L44 370C68 340 100 344 138 326C184 306 204 268 236 252Z", second, [["M236 252C204 268 184 306 138 326C100 344 68 340 44 370L52 350C80 328 104 332 134 316C178 296 200 256 232 244Z", dark(second, 0.36)], ["M224 234C190 246 176 296 130 306L128 311C178 304 196 254 228 240Z", light(second, 0.5), 0.8]], 3.2);
  },
};

// ───────────── Shoulders and arms ─────────────

const plate = (side: Side) => (p: Pen, { look, cloth }: Fit) => {
  const [s, e] = jointsOf(look, side), far = side === "far", c = far ? dark(cloth, 0.28) : mix(cloth, "#2a1d38", 0.18), turn = (Math.atan2(e[1] - s[1], e[0] - s[0]) * 180) / Math.PI - 90, k = look.frame === "broad" ? 1.12 : 0.96;
  p.group(`translate(${s[0] + (far ? 4 : -4)} ${s[1] - 6}) rotate(${(turn * 0.8).toFixed(1)}) scale(${k})`, () => {
    for (let i = 2; i >= 0; i--) {
      const y = i * 19, w = 34 + i * 2.5;
      p.shape(`M${-w} ${y + 4}C${-w + 4} ${y - 22} ${w - 8} ${y - 26} ${w - 2} ${y}L${w + 1} ${y + 17}C${w - 14} ${y + 9} ${-w + 12} ${y + 11} ${-w - 3} ${y + 22}Z`, c, [[`M${-w - 6} ${y - 24}H${-w * 0.3}V${y + 26}H${-w - 6}Z`, dark(c, 0.42)], [`M${w * 0.1} ${y - 24}H${w * 0.6}V${y + 14}H${w * 0.2}Z`, light(c, 0.3), 0.7]], 3);
      p.line(`M${-w} ${y + 18}C${-w + 14} ${y + 8} ${w - 14} ${y + 6} ${w - 1} ${y + 13.5}`, 2.8, GOLD);
    }
    if (!far) p.dot(2, -3, 5, GOLD, 5, 2.2);
  });
};
const guard = (side: Side) => (p: Pen, fit: Fit) => {
  const far = side === "far", c = far ? dark(STEEL, 0.24) : STEEL, f = forearmOf(fit, side, 0.12, 0.86, 4), tone = far ? dark(fit.main, 0.25) : fit.main;
  p.shape(outline(f, [5, 0]), c, [[stripe(f, -0.6, 0.55), dark(c, 0.42), 0.9], [stripe(f, 0.44, 0.14), "#f2f6ff", 0.9]], 3.2);
  for (const t of [0.2, 0.78]) strapOn(p, f, t, tone);
};
const glove = (side: Side) => (p: Pen, fit: Fit) => {
  const c = side === "far" ? dark(GLOVE, 0.3) : GLOVE, f = forearmOf(fit, side, 0.5, 0.97, 2.6);
  p.shape(outline(f), c, [[stripe(f, -0.62, 0.5), dark(c, 0.42), 0.9], [stripe(f, 0.5, 0.17), light(c, 0.5), 0.7]], 3);
  strapOn(p, f, 0.62, fit.main, 3.4);
};
/** Hands in gloves have this colour instead of the skin's. */
export const GLOVE = "#4d3a4c";

// ───────────── Belt ─────────────

const pouches: Kit = {
  torso: (p, { c, w, h }) => {
    const band = `M${c - w - 12} 389C${c - 20} 403 ${c + 20} 403 ${c + w + 12} 387`;
    p.line(band, 13, INK).line(band, 8.5, LEATHER).shape(`M${c + 2} 389h17v17h-17Z`, GOLD, [], 2.4).line(`M${c + 7} 397.500h8`, 2.6, INK);
    for (const [x, y, k] of [[c - h - 6, 396, 1], [c + h - 20, 392, 0.82]] as const) p.group(`translate(${x} ${y}) scale(${k})`, () => {
      const hide = "#93603c";
      p.shape("M-16 2H17L20 38Q18 46 8 47H-10Q-19 45 -19 37Z", hide, [["M-22 0H-6V50H-22Z", dark(hide, 0.42)], ["M-20 34H22V50H-20Z", dark(hide, 0.3), 0.8]], 3).shape("M-18 0H19L18 19Q1 30 -17 19Z", light(hide, 0.14), [["M-20 -2H-6V26H-20Z", dark(hide, 0.34)]], 2.8).dot(1, 19, 3.6, GOLD, 3.6, 1.8);
    });
  },
};
const rope: Kit = {
  torso: (p, { c, w, main }) => {
    const y = 388, a = c - w - 13, b = c + w + 13;
    p.shape(`M${a} ${y - 9}C${c - 18} ${y + 7} ${c + 18} ${y + 7} ${b} ${y - 11}L${b + 2} ${y + 8}C${c + 20} ${y + 29} ${c - 20} ${y + 29} ${a - 2} ${y + 10}Z`, STRAW, [[`M${a - 6} ${y + 3}C${c - 18} ${y + 19} ${c + 18} ${y + 19} ${b + 6} ${y + 1}V${y + 34}H${a - 6}Z`, dark(STRAW, 0.3)]], 3.2);
    const n = 9;
    for (let i = 0; i < n; i++) { const t = (i + 0.4) / n, x = a + (b - a) * t, dip = 4 * 12 * t * (1 - t); p.line(`M${(x - 5).toFixed(1)} ${(y + dip + 11).toFixed(1)}Q${x.toFixed(1)} ${(y + dip + 1).toFixed(1)} ${(x + 7).toFixed(1)} ${(y + dip - 7).toFixed(1)}`, 2.4, dark(STRAW, 0.55)); }
    for (const [x, len] of [[c - 22, 60], [c + 12, 74], [c + 34, 52]] as const) {
      p.line(`M${x} 404L${x - 3} ${404 + len - 26}`, 6, INK).line(`M${x} 404L${x - 3} ${404 + len - 26}`, 3, STRAW);
      if (x === c + 12) p.shape(`M${x - 14} ${404 + len - 8}C${x - 9} ${404 + len - 16} ${x - 13} ${404 + len - 34} ${x - 3} ${404 + len - 34}C${x + 7} ${404 + len - 34} ${x + 3} ${404 + len - 16} ${x + 8} ${404 + len - 8}Z`, GOLD, [[`M${x - 16} ${404 + len - 40}H${x - 6}V${404 + len}H${x - 16}Z`, dark(GOLD, 0.4)]], 2.6).dot(x - 3, 404 + len - 4, 3.6, INK);
      else p.shape(`M${x - 8} ${404 + len - 28}H${x + 2}L${x + 7} ${404 + len}L${x + 1} ${404 + len - 5}L${x - 3} ${404 + len + 3}L${x - 7} ${404 + len - 5}L${x - 13} ${404 + len}Z`, main, [[`M${x - 14} ${404 + len - 28}H${x - 5}V${404 + len + 4}H${x - 14}Z`, dark(main, 0.4)]], 2.6);
    }
  },
};
/** A bag on a long strap, for herbs, bandages and letters. */
const satchel: Kit = {
  torso: (p, { c, R, w, h, main }) => {
    const strap = `M${R - 20} 242L${c - w - 8} 378L${c - h - 8} 420`, canvas = "#d9c59b";
    p.line(strap, 11, INK).line(strap, 6.6, "#8f6b46");
    p.group(`translate(${c - h - 6} 430) rotate(5)`, () => {
      p.shape("M-34 -12H27L30 30Q29 44 15 44H-22Q-36 44 -37 30Z", canvas, [["M-44 -16H-12V50H-44Z", dark(canvas, 0.36)], ["M-44 32H36V50H-44Z", dark(canvas, 0.26), 0.8]], 3.2);
      p.shape("M-37 -15H30L31 10Q-2 34 -37 12Z", light(canvas, 0.2), [["M-42 -18H-14V32H-42Z", dark(canvas, 0.24)]], 3);
      // One leaf, for whoever needs help
      p.shape("M-14 10C-14 -4 -2 -10 12 -9C13 4 4 14 -8 12Z", main, [], 2).line("M-15 14C-10 6 -2 0 8 -5", 1.8, INK).dot(-2, 24, 3.6, GOLD, 3.6, 1.8);
    });
  },
};

// ───────────── Legs ─────────────

/** A guard of steel on the shin. */
const shin = (side: Side) => (p: Pen, { look, cloth, main }: Fit) => { const [, knee, ankle] = legOf(look, side); greave(p, { far: side === "far", k: look.frame === "broad" ? 1.1 : 0.94, knee, ankle }, mix(STEEL, cloth, 0.3), main); };
/** Quilted pads over the trousers. */
const pad = (side: Side) => (p: Pen, { look, main }: Fit) => {
  const [hip, [x, y], ankle] = legOf(look, side), far = side === "far", c0 = "#76543e", c = far ? dark(c0, 0.3) : c0, k = look.frame === "broad" ? 1.1 : 0.94;
  for (const [a, b, t] of [[hip, [x, y], 0.86], [[x, y], ankle, 0.13]] as const) band(p, a, b, t, (t > 0.5 ? 25.5 : 24) * k, dark(c, 0.3), 5);
  p.shape(`M${x - 15 * k} ${y - 21}Q${x + 6} ${y - 29} ${x + 25 * k} ${y - 19}L${x + 29 * k} ${y + 6}Q${x + 8} ${y + 27} ${x - 15 * k} ${y + 9}Z`, c, [[`M${x - 30} ${y - 34}H${x - 1}V${y + 34}H${x - 30}Z`, dark(c, 0.4)], [`M${x + 14 * k} ${y - 26}H${x + 21 * k}V${y + 22}H${x + 14 * k}Z`, light(c, 0.4), 0.6]], 3.2);
  p.line(`M${x - 13 * k} ${y - 7}Q${x + 8} ${y - 1} ${x + 27 * k} ${y - 8}M${x + 5} ${y - 24}Q${x + 9} ${y - 4} ${x + 6} ${y + 17}`, 2.4, far ? dark(main, 0.25) : main);
};

// ───────────── Back ─────────────

const strap: Kit["torso"] = (p, { c, L, w }) => { p.line(`M${L + 22} 240L${c + w + 1} 364`, 12, INK).line(`M${L + 22} 240L${c + w + 1} 364`, 7.5, LEATHER).line(`M${L + 25} 239L${c + w + 2} 360`, 1.6, light(LEATHER, 0.4)); };
const scroll: Kit = {
  torso: strap,
  back: (p, { main }) => p.group("translate(232 376) rotate(-13)", () => {
    const paper = "#f4e6c4", wood = "#7a4a30", cover = mix(main, "#3a1f3a", 0.2);
    for (const x of [-158, 142]) p.shape(`M${x} -15h16v30h-16Z`, wood, [[`M${x} 3h16v14h-16Z`, dark(wood, 0.45)]], 3).dot(x + (x < 0 ? -3 : 19), 0, 8.5, GOLD, 10.5, 2.6);
    p.shape("M-142 -29H142V29H-142Z", paper, [["M-144 6H144V31H-144Z", dark(paper, 0.3)], ["M-144 -24H144V-16H-144Z", "#fffaf0", 0.9]], 3.4);
    p.shape("M-104 -31H104V31H-104Z", cover, [["M-106 5H106V33H-106Z", dark(cover, 0.4)], ["M-106 -26H106V-18H-106Z", light(cover, 0.4), 0.8]], 3.2);
    for (const x of [-76, 62]) p.shape(`M${x} -32h14v64h-14Z`, GOLD, [[`M${x} 5h14v29h-14Z`, dark(GOLD, 0.4)]], 2.6);
    // A seal that nobody has opened
    p.dot(-128, 0, 8, main, 10, 2);
  }),
};
const BRASS = "#d9a13c";
/** Three tall rods with rings. Somebody who carries these walks alone in a storm. */
const rods: Kit = {
  torso: strap,
  back: (p) => p.group("translate(208 330) rotate(-15)", () => {
    for (const [x, top, c] of [[30, -236, dark(BRASS, 0.24)], [-30, -222, dark(BRASS, 0.12)], [0, -262, BRASS]] as const) {
      p.line(`M${x} 96V${top}`, 11.5, INK).line(`M${x} 96V${top}`, 7.4, c).line(`M${x + 2} 92V${top}`, 2, "#fff0c0");
      p.line(`M${x} ${top - 2}m-13 -15a13 13 0 1 0 26 0a13 13 0 1 0 -26 0`, 8.6, INK).line(`M${x} ${top - 2}m-13 -15a13 13 0 1 0 26 0a13 13 0 1 0 -26 0`, 4.4, c).shape(`M${x - 5} ${top - 30}L${x} ${top - 46}L${x + 5} ${top - 30}Z`, c, [], 2.4);
      for (const y of [top + 34, top + 46]) p.line(`M${x - 6} ${y}H${x + 6}`, 3, INK);
    }
    for (const y of [-52, 44]) p.shape(`M-44 ${y - 9}H44V${y + 9}H-44Z`, LEATHER, [[`M-46 ${y + 1}H46V${y + 12}H-46Z`, dark(LEATHER, 0.42)]], 3).dot(-32, y, 3.4, GOLD, 3.4, 1.6).dot(32, y, 3.4, GOLD, 3.4, 1.6);
  }),
};
/** A frame with one weapon for every question. */
const rack: Kit = {
  torso: strap,
  back: (p, { main }) => p.group("translate(226 336) rotate(-6)", () => {
    const wood = "#7a4a30", steel = "#b4bfd8";
    const shaft = (d: string, w = 9, c = wood) => p.line(d, w + 4, INK).line(d, w, c);
    // A spear, a hook, a hammer and two swords
    p.group("rotate(-24)", () => { shaft("M0 150V-214"); p.shape("M0 -292C16 -262 16 -236 6 -212H-6C-16 -236 -16 -262 0 -292Z", steel, [["M-20 -296H0V-206H-20Z", dark(steel, 0.42)]], 3).shape("M-9 -214H9V-198H-9Z", GOLD, [], 2.6).shape("M-8 -196L-22 -166L-6 -174L-2 -158L4 -196Z", main, [], 2.4); });
    p.group("rotate(-52)", () => { shaft("M0 90V-150"); p.shape("M-6 -156C-44 -170 -72 -148 -78 -112C-60 -134 -36 -138 -6 -132Z", steel, [["M-84 -100C-66 -140 -36 -146 -4 -140V-126H-60Z", dark(steel, 0.42)]], 3).shape("M-9 -160H9V-128H-9Z", dark(steel, 0.3), [], 2.6); });
    p.group("rotate(26)", () => { shaft("M0 110V-160"); p.shape("M-34 -204H34L38 -160H-38Z", dark(steel, 0.34), [["M-44 -210H-12V-154H-44Z", dark(steel, 0.62)], ["M18 -204H26V-160H18Z", "#f4f8ff", 0.5]], 3.2).line("M-20 -204L-22 -160M20 -204L22 -160", 3.2, GOLD); });
    for (const [turn, c] of [[8, main], [48, "#3a3550"]] as const) p.group(`rotate(${turn})`, () => { shaft("M0 -120V-176", 8.5, c); p.shape("M-14 -124H14V-114H-14Z", GOLD, [], 2.6).line("M-4 -168L4 -158M-4 -150L4 -140", 2, light(c, 0.5)).dot(0, -180, 5.4, GOLD, 5.4, 2.4).shape("M-8 -114H8L6 120L0 130L-6 120Z", dark(c, 0.3), [["M-10 -116H-1V134H-10Z", dark(c, 0.55)]], 3); });
    for (const y of [-54, 46]) p.shape(`M-66 ${y - 9}H66V${y + 9}H-66Z`, wood, [[`M-70 ${y + 1}H70V${y + 12}H-70Z`, dark(wood, 0.45)]], 3).line(`M-40 ${y - 10}V${y + 10}M40 ${y - 10}V${y + 10}`, 3.4, main);
  }),
};
/** What is strapped on and does not swing like cloth. */
export const STIFF: readonly Appearance["back"][] = ["scroll", "rods", "rack"];
const cape: Kit = {
  torso: (p, { L, R, main }) => p.line(`M${L + 22} 246Q250 290 ${R - 20} 246`, 7, INK).line(`M${L + 22} 246Q250 290 ${R - 20} 246`, 3.6, main).dot(L + 20, 246, 8, GOLD, 8, 2.6).dot(R - 18, 246, 7, GOLD, 7, 2.6),
  back: (p, { L, R, cloth, main }) => {
    const c = mix(cloth, "#1b1430", 0.24);
    p.shape(`M${L + 10} 238C${L - 30} 290 132 390 60 498L98 486L88 548L136 508L146 580L190 530L214 590L246 540L282 572L302 520C312 420 ${R + 6} 320 ${R - 6} 240Z`, dark(main, 0.3), [["M60 498L98 486L88 548L136 508L146 580L190 530L214 590L246 540L282 572L302 520V600H40Z", dark(main, 0.55)]], 3.6);
    p.shape(`M${L + 8} 236C${L - 34} 286 124 380 50 480L92 470L80 530L130 492L142 562L186 514L212 572L242 524C262 420 280 320 ${R - 8} 238Z`, c, [[`M${L - 8} 236C${L - 60} 330 100 420 40 500H130C150 440 176 340 ${L + 34} 240Z`, dark(c, 0.44)], [`M212 572L242 524C262 420 270 320 262 240L250 244C250 330 236 440 206 540Z`, light(c, 0.26), 0.7]], 3.6);
    p.line(`M186 514C196 440 206 350 214 280M130 492C152 420 174 350 190 290`, 2.6, dark(c, 0.6));
  },
};

/** Where the kits hang. Places on the head are drawn with the head, because hair falls over them. */
export const EXTRAS: { [K in "neck" | "shoulders" | "arms" | "waist" | "legs" | "back"]: Record<Exclude<Appearance[K], "none">, Kit> } = {
  back: { scroll, rods, rack, cape },
  waist: { pouches, rope, satchel },
  neck: { scarf, beads, streamer },
  arms: { gloves: { farArm: glove("far"), arm: glove("near") }, guards: { farArm: guard("far"), arm: guard("near") } },
  shoulders: { plates: { farArm: plate("far"), arm: plate("near") } },
  legs: { knees: { farKnee: pad("far"), nearKnee: pad("near") }, guards: { farLeg: shin("far"), nearLeg: shin("near") } },
};
/** Everything somebody wears over the clothes, in the order in which it is put on. An unknown piece is simply not there. */
export const kitsOf = (look: Appearance): Kit[] =>
  (Object.keys(EXTRAS) as (keyof typeof EXTRAS)[]).flatMap((place) => (EXTRAS[place] as Record<string, Kit | undefined>)[look[place]] ?? []);
