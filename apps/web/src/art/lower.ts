import type { Appearance } from "@bell/content";
import { SHIN, THIGH, formOf, joined, opening, outline, strapOn, stripe } from "./limbs.ts";
import type { Form, Section } from "./limbs.ts";
import { OUTFITS } from "./outfits.ts";
import { CLOTH, SKIN } from "./palette.ts";
import { GOLD, INK, along, dark, fold, light, mix } from "./pen.ts";
import type { Pen, Point } from "./pen.ts";
import { dyed } from "./rig.ts";
import type { Draw, Fit, Leg } from "./rig.ts";

// The lower half: what hangs from the belt, and what covers the legs. The upper clothing decides when the first is
// drawn, because some skirts hang under a breastplate and others over a jacket.

export interface Lower {
  /** `upper` has the colours of the jacket, `lower` those of this piece. */
  hang: (p: Pen, upper: Fit, lower: Fit) => void;
  leg: (p: Pen, f: Fit, leg: Leg, tone: string) => void;
  /** The knee and part of the calf show. */
  bare?: true;
}

/** The same measures in the colour of the lower half. */
export const lowerFit = (f: Fit): Fit => (f.look.lowerCloth === "own" ? f : dyed(f, CLOTH[f.look.lowerCloth]));
/** Trousers are darker than what is worn above them, so that the figure stands firmly. */
export const toneOf = ({ look, cloth }: Fit): string => (look.lowerCloth === "own" ? OUTFITS[look.outfit].trousers(cloth) : mix(cloth, "#2c2038", 0.24));

// ───────────── Legs ─────────────

const moved = ([x, y]: Point, by: number): Point => [x + by, y];
/** Trousers hang a little outside of the hip, so that two legs are two, and meet the bone at the knee. */
const seated = (f: Form, out: number): Form => ({ ...f, path: f.path.map((q, i) => moved(q, out * (1 - i / (f.path.length - 1)) ** 0.8)) });
/** The thigh from the seat down to `to`, `more` wider than the leg itself. */
const thigh = ({ k, far, hip, knee }: Leg, to: number, more: number, n = 5): Form => seated(formOf([hip[0], hip[1] - 8], knee, THIGH, k, 0, to, more * k, n), far ? 6 : -5);
/** What the sun and the shadow do on cloth around a leg. */
const lit = (f: Form, t: string, from = 0.04, to = 0.96) => [[stripe(f, -0.66, 0.5), dark(t, 0.4), 0.85], [stripe(f, 0.6, 0.17, from, to), light(t, 0.3), 0.75]] as const;
/** Trousers throw their shadow on what comes out of them. */
const shadow = (p: Pen, { knee, ankle, k, linen }: Leg, from: number, to: number) => p.add(`<path d="${outline(formOf(knee, ankle, SHIN, k, from, to, 1, 3))}" fill="${dark(linen, 0.62)}" opacity=".5"/>`);
/** A border across the end of a leg. */
function border(p: Pen, path: readonly Point[], width: number, colour: string, thick = 4.6): void { const { edge } = opening(path, width, width * 0.1); p.line(edge, thick + 3.8, INK).line(edge, thick, colour); }

/** Full at the thigh, and gathered in a band below the knee: the cloth falls over it at the back, and is tight over the kneecap. */
const gathered: Lower["leg"] = (p, f, leg, t) => {
  const { far, k, knee, ankle } = leg, pouch: readonly Section[] = [[0, 30, 29], [0.1, 32, 26], [0.18, 29, 22.5], [0.255, 20.5, 19]], calf = formOf(knee, ankle, pouch, k, 0.09, 0.255, 0, 3);
  shadow(p, leg, 0.24, 0.38);
  const form = joined(thigh(leg, 0.93, 5.5), calf), q = along(form.path, form.widths), deep = dark(t, 0.46), pale = light(t, 0.28);
  p.shape(outline(form, [20 * k, 0]), t, [
    ...lit(form, t, 0.03, 0.62),
    // Folds run up from the band, out of the hollow of the knee, and down from the hip
    [fold(q(0.985, -0.6), q(0.76, -0.55), 9, 0.1) + fold(q(0.985, 0), q(0.8, -0.05), 8, -0.08) + fold(q(0.985, 0.55), q(0.84, 0.5), 6, -0.1), deep],
    [fold(q(0.6, -1), q(0.5, 0.15), 13, -0.12) + fold(q(0.68, -1), q(0.66, 0.2), 10, 0.1) + fold(q(0, 0.5), q(0.3, 0.72), 12, -0.14) + fold(q(0.02, -0.35), q(0.4, -0.05), 11, -0.1) + fold(q(0.16, 1), q(0.34, 0.25), 8, 0.14), deep, 0.9],
    // The kneecap under the cloth
    [fold(q(0.5, 0.82), q(0.68, 0.7), 14, -0.22), pale, 0.75], [fold(q(0.54, 0.25), q(0.67, 0.42), 5, 0.3), deep, 0.8],
  ], 3.4);
  strapOn(p, formOf(knee, ankle, SHIN, k, 0.16, 0.46, 0.5), 0.27, far ? dark(f.main, 0.25) : f.main, 6, 0.24);
};
/** Close to the leg, bound twice below the knee. */
const slim: Lower["leg"] = (p, f, leg, t) => {
  const { far, k, knee, ankle } = leg;
  shadow(p, leg, 0.36, 0.48);
  const calf = formOf(knee, ankle, SHIN, k, 0.08, 0.38, 2.4, 4), form = joined(thigh(leg, 0.94, 2.8), calf), q = along(form.path, form.widths), deep = dark(t, 0.48);
  p.shape(outline(form, [20 * k, 0]), t, [
    ...lit(form, t),
    [fold(q(0.02, 0.4), q(0.3, 0.75), 10, -0.14) + fold(q(0.56, -1), q(0.48, 0.1), 9, -0.14) + fold(q(0.62, -1), q(0.64, 0), 8, 0.14) + fold(q(0.1, 1), q(0.3, 0.2), 8, 0.16), deep, 0.9],
  ], 3.4);
  // The kneecap, and the long muscle above it
  p.line(`M${at(q(0.535, 0.1))}Q${at(q(0.515, 0.62))} ${at(q(0.545, 0.95))}M${at(q(0.63, 0.2))}Q${at(q(0.66, 0.6))} ${at(q(0.62, 0.95))}M${at(q(0.24, 0.5))}Q${at(q(0.36, 0.62))} ${at(q(0.47, 0.4))}`, 2, deep);
  for (const t of [0.42, 0.94]) strapOn(p, calf, t, far ? dark(f.main, 0.25) : f.main, 4.2, 0.12);
};
const at = ([x, y]: Point) => `${x.toFixed(1)} ${y.toFixed(1)}`;
/** Pleated and open, down to the ankle. */
const pleated: Lower["leg"] = (p, f, leg, t) => {
  const { far, k, knee, ankle } = leg, wide: readonly Section[] = [[0, 33, 33], [0.3, 38, 36], [0.6, 44, 41], [0.84, 50, 46]], form = joined(thigh(leg, 0.9, 7), formOf(knee, ankle, wide, k, 0.12, 0.84, 0, 4)), q = along(form.path, form.widths), last = form.widths.at(-1)!, hem = opening(form.path, last, last * 0.1);
  p.shape(hem.inside, dark(t, 0.62), [], 3);
  p.shape(outline(form, [20 * k, -last * 0.1]), t, [...lit(form, t), [fold(q(0.02, 0.4), q(0.36, 0.6), 11, -0.1) + fold(q(0.55, -1), q(0.48, 0.1), 11, -0.14) + fold(q(0.99, -0.5), q(0.6, -0.36), 12, 0.04) + fold(q(0.99, 0.1), q(0.58, 0.14), 12, -0.04) + fold(q(0.99, 0.62), q(0.64, 0.5), 9, -0.04), dark(t, 0.48), 0.9]], 3.4);
  border(p, form.path, last, far ? dark(f.main, 0.25) : f.main);
};
/** Rolled up above the knee. */
const rolled: Lower["leg"] = (p, f, leg, t) => {
  const { k, hip, knee } = leg, form = thigh(leg, 0.78, 7.5), q = along(form.path, form.widths), last = form.widths.at(-1)! + 3, hem = opening(form.path, last, last * 0.14);
  p.add(`<path d="${outline(formOf(hip, knee, THIGH, k, 0.76, 0.95, 0.5, 3))}" fill="${dark(SKIN[f.look.skin], 0.6)}" opacity=".45"/>`);
  p.shape(outline(form, [20 * k, -last * 0.12]), t, [...lit(form, t, 0.04, 0.84), [fold(q(0.02, 0.4), q(0.5, 0.66), 11, -0.12) + fold(q(0.97, -0.5), q(0.4, -0.3), 10, 0.1) + fold(q(0.97, 0.2), q(0.5, 0.1), 9, -0.1) + fold(q(0.16, 1), q(0.5, 0.2), 9, 0.14), dark(t, 0.48), 0.9]], 3.4);
  p.line(hem.edge, 12.5, INK).line(hem.edge, 8.8, light(t, 0.14));
};
/** The bare leg under short trousers, from the thigh to the calf. */
export function drawBareLeg(p: Pen, look: Fit["look"], { far, k, hip, knee, ankle }: Leg, shade: (skin: string) => string): void {
  const skin = far ? dark(SKIN[look.skin], 0.22) : SKIN[look.skin], form = joined(formOf(hip, knee, THIGH, k, 0.6, 0.94, 0, 4), formOf(knee, ankle, SHIN, k, 0.07, 0.74, 0, 5)), q = along(form.path, form.widths);
  p.shape(outline(form, [0, 0]), skin, [
    [stripe(form, -0.68, 0.44), shade(skin), 0.9], [stripe(form, 0.56, 0.16, 0.05, 0.95), light(skin, 0.45), 0.6],
    // Kneecap, the hollow behind it, and the two heads of the calf
    [fold(q(0.3, -1), q(0.37, 0), 11, 0.12) + fold(q(0.5, 0.95), q(0.43, -0.05), 7, 0.18) + fold(q(0.9, -0.3), q(0.6, -0.1), 9, -0.14), shade(skin)],
  ], 3.2);
  p.line(`M${at(q(0.31, 0.1))}Q${at(q(0.28, 0.6))} ${at(q(0.33, 0.95))}M${at(q(0.45, 0.15))}Q${at(q(0.49, 0.55))} ${at(q(0.44, 0.92))}`, 1.9, dark(skin, 0.5));
}

// ───────────── What hangs from the belt ─────────────

/** The end of the jacket, below the belt. Trousers need no more. */
const hem: Lower["hang"] = (p, { c, h, cloth, deep, main }) => {
  p.shape(`M${c - h - 3} 398C${c - h - 6} 418 ${c - h - 11} 434 ${c - h - 16} 450Q${c - 34} 464 ${c - 9} 459L${c + 3} 430L${c + 16} 456Q${c + 36} 457 ${c + h + 14} 443C${c + h + 9} 428 ${c + h + 5} 414 ${c + h + 3} 398Z`, cloth, [
    [`M${c - h - 24} 392H${c - 22}C${c - 24} 420 ${c - 28} 444 ${c - 30} 470H${c - h - 24}Z`, deep], [`M${c + 3} 430L${c + 16} 456L${c + 27} 455L${c + 9} 424Z`, deep],
    [`M${c - h - 16} 450Q${c - 34} 464 ${c - 9} 459L${c - 6} 450Q${c - 34} 454 ${c - h - 13} 441ZM${c + 16} 456Q${c + 36} 457 ${c + h + 14} 443L${c + h + 11} 434Q${c + 34} 448 ${c + 12} 447Z`, main],
  ], 3.4);
};
/** The front of the wide trousers, tied over the jacket. */
const front: Lower["hang"] = (p, _, f) => {
  const { c, h } = f, t = toneOf(f);
  p.shape(`M${c - h - 5} 394C${c - h - 14} 424 ${c - h - 26} 456 ${c - h - 34} 490Q${c - h + 4} 504 ${c - 9} 497L${c + 4} 456L${c + 19} 492Q${c + h - 2} 495 ${c + h + 25} 477C${c + h + 17} 448 ${c + h + 9} 420 ${c + h + 4} 394Z`, t, [
    [`M${c - h - 44} 388H${c - h + 13}C${c - h + 6} 430 ${c - h - 4} 470 ${c - h - 8} 510H${c - h - 44}Z`, dark(t, 0.42), 0.8], [`M${c + 4} 456L${c + 19} 492L${c + 31} 493L${c + 12} 446Z`, dark(t, 0.42), 0.8], [`M${c + h - 8} 394C${c + h + 2} 424 ${c + h + 10} 452 ${c + h + 14} 484H${c + h + 34}V394Z`, light(t, 0.3), 0.6],
  ], 3.4).line(`M${c - h + 14} 400C${c - h + 7} 436 ${c - h - 2} 468 ${c - h - 5} 496M${c - 12} 404C${c - 18} 436 ${c - 24} 468 ${c - 27} 498M${c + h - 12} 400C${c + h - 4} 432 ${c + h + 2} 460 ${c + h + 5} 486M${c + 4} 456V416`, 2.4, dark(t, 0.6));
};
/** One cloth, wound around the hips and open on the right. */
const wound: Lower["hang"] = (p, _, { c, h, cloth, deep, pale, main }) => {
  const inner = dark(cloth, 0.3);
  p.shape(`M${c - 14} 404L${c + h + 4} 396C${c + h + 12} 436 ${c + h + 24} 482 ${c + h + 32} 520Q${c + 40} 542 ${c + 2} 536Z`, inner, [[`M${c - 14} 404L${c + h + 6} 440L${c + 6} 540H${c - 20}Z`, dark(inner, 0.36)], [`M${c + 2} 536Q${c + 40} 542 ${c + h + 32} 520L${c + h + 29} 509Q${c + 38} 530 ${c + 2} 525Z`, main, 0.8]], 3.2);
  p.shape(`M${c - h - 4} 394C${c - h - 12} 452 ${c - h - 32} 524 ${c - h - 46} 586Q${c - h - 8} 606 ${c - 20} 594C${c - 4} 548 ${c + 30} 502 ${c + h + 11} 464C${c + h + 9} 438 ${c + h + 5} 414 ${c + h + 3} 394Z`, cloth, [
    [`M${c - h - 70} 388H${c - h + 16}C${c - h + 6} 470 ${c - h - 8} 540 ${c - h - 18} 620H${c - h - 70}Z`, deep], [`M${c - 10} 400C${c - 20} 460 ${c - 40} 530 ${c - 54} 596H${c - 40}C${c - 22} 530 ${c + 8} 470 ${c + 26} 404Z`, pale, 0.4],
    [`M${c - h - 46} 586Q${c - h - 8} 606 ${c - 20} 594C${c - 4} 548 ${c + 30} 502 ${c + h + 11} 464L${c + h + 9} 447C${c + 22} 488 ${c - 16} 536 ${c - 32} 578Q${c - h - 8} 589 ${c - h - 42} 570Z`, main],
  ], 3.6).line(`M${c + h - 18} 408C${c + 10} 444 ${c - 20} 500 ${c - 34} 560M${c + h - 30} 404C${c - 8} 430 ${c - 40} 492 ${c - h - 12} 562`, 2.4, dark(cloth, 0.55));
};
/** A long cloth in front and one behind, open over both thighs. */
const parted: Lower["hang"] = (p, _, { c, h, cloth, main }) => {
  const back = dark(cloth, 0.28), pale = light(cloth, 0.36);
  p.shape(`M${c - h - 4} 396C${c - h - 18} 450 ${c - h - 36} 506 ${c - h - 48} 556L${c - h - 10} 570L${c - 24} 420Z`, back, [[`M${c - h - 60} 390H${c - h - 8}L${c - h - 30} 580H${c - h - 60}Z`, dark(back, 0.36)], [`M${c - h - 48} 556L${c - h - 10} 570L${c - h - 9} 556L${c - h - 45} 543Z`, main]], 3.4);
  p.shape(`M${c + h + 3} 396C${c + h + 14} 446 ${c + h + 28} 494 ${c + h + 38} 538L${c + h + 4} 552L${c + 26} 420Z`, back, [[`M${c + 26} 412L${c + h + 4} 552L${c + h + 14} 548L${c + 44} 412Z`, dark(back, 0.36)], [`M${c + h + 38} 538L${c + h + 4} 552L${c + h + 3} 538L${c + h + 35} 525Z`, main]], 3.4);
  p.shape(`M${c - 29} 398C${c - 31} 470 ${c - 35} 540 ${c - 41} 606L${c + 2} 632L${c + 45} 602C${c + 38} 540 ${c + 34} 470 ${c + 33} 398Z`, main, [
    [`M${c - 22} 390C${c - 24} 470 ${c - 28} 540 ${c - 33} 601L${c + 2} 622L${c + 37} 598C${c + 31} 540 ${c + 27} 470 ${c + 26} 390Z`, cloth], [`M${c - 50} 390H${c - 8}C${c - 10} 470 ${c - 14} 560 ${c - 16} 640H${c - 50}Z`, "#1a0f33", 0.34],
    // Hills, one behind the other
    [`M${c - 40} 590L${c - 17} 556L${c + 2} 582L${c + 21} 552L${c + 44} 588V640H${c - 40}Z`, pale, 0.85], [`M${c - 40} 606L${c - 6} 576L${c + 14} 600L${c + 30} 580L${c + 46} 600V640H${c - 40}Z`, main],
  ], 3.6).line(`M${c + 6} 412C${c + 7} 460 ${c + 8} 500 ${c + 7} 540M${c - 12} 420C${c - 13} 460 ${c - 16} 500 ${c - 18} 534`, 2.2, dark(cloth, 0.55));
};
/** Four strips of small plates, laced over a short skirt. */
const laced: Lower["hang"] = (p, _, { c, h, cloth, main }) => {
  const under = dark(cloth, 0.34);
  p.shape(`M${c - h - 5} 394C${c - h - 14} 438 ${c - h - 28} 480 ${c - h - 38} 518Q${c - 20} 548 ${c + 10} 538Q${c + 50} 536 ${c + h + 32} 506C${c + h + 22} 466 ${c + h + 11} 430 ${c + h + 4} 394Z`, under, [[`M${c - h - 60} 388H${c - 34}L${c - 56} 560H${c - h - 60}Z`, dark(under, 0.4)], [`M${c - h - 38} 518Q${c - 20} 548 ${c + 10} 538Q${c + 50} 536 ${c + h + 32} 506L${c + h + 29} 495Q${c + 48} 524 ${c + 10} 527Q${c - 20} 536 ${c - h - 35} 507Z`, main, 0.9]], 3.4);
  for (const [x, y, turn, far] of [[c + 40, 396, -14, true], [c + 14, 401, -5, false], [c - 16, 402, 6, false], [c - 46, 397, 16, false]] as const) p.group(`translate(${x} ${y}) rotate(${turn})`, () => {
    const steel = mix("#97a2bf", cloth, 0.4), k = far ? dark(steel, 0.26) : steel;
    for (let i = 3; i >= 0; i--) p.shape(`M${-14 - i} ${i * 23}H${14 + i}L${15 + i} ${i * 23 + 20}Q${8 + i} ${i * 23 + 29} 0 ${i * 23 + 29}Q${-8 - i} ${i * 23 + 29} ${-15 - i} ${i * 23 + 20}Z`, k, [[`M-24 ${i * 23 - 4}H-5V${i * 23 + 34}H-24Z`, dark(k, 0.42)], [`M8 ${i * 23 - 4}H12V${i * 23 + 26}H8Z`, "#f2f6ff", 0.6]], 2.6).line(`M-6 ${i * 23 + 4}l4 9l4 -9`, 2.4, far ? dark(main, 0.2) : main);
    p.line("M-15 1H15", 4, GOLD);
  });
};

/** `own` is what the upper clothing brings along. */
const own: Draw = (p, f) => OUTFITS[f.look.outfit].skirt?.(p, f);
export const LOWER: Record<Appearance["lower"], Lower> = {
  own: { hang: (p, _, f) => own(p, f), leg: gathered }, close: { hang: hem, leg: slim }, wide: { hang: front, leg: pleated }, short: { hang: hem, leg: rolled, bare: true },
  wrap: { hang: wound, leg: slim }, split: { hang: parted, leg: slim }, plated: { hang: laced, leg: gathered },
};
