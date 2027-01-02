import type { Appearance } from "@bell/content";
import { SHIN, formOf, outline, strapOn, stripe } from "./limbs.ts";
import type { Form } from "./limbs.ts";
import { SKIN } from "./palette.ts";
import { GOLD, INK, along, dark, light, mix } from "./pen.ts";
import type { Pen } from "./pen.ts";
import { between } from "./rig.ts";
import type { Fit, Leg } from "./rig.ts";

// Footwear. The sole lies 50 below the ankle, whatever is worn, so that everybody stands on the same ground.

export interface Shoe {
  /** Below the ankle. It turns with the foot. */
  foot: (p: Pen, f: Fit, leg: Leg, shade: (skin: string) => string) => void;
  /** Around the calf, over the linen. */
  shaft?: (p: Pen, f: Fit, leg: Leg) => void;
}
const skinOf = (f: Fit, far: boolean) => (far ? dark(SKIN[f.look.skin], 0.22) : SKIN[f.look.skin]), far = (leg: Leg, c: string, t = 0.28) => (leg.far ? dark(c, t) : c);
/** What is worn around the calf: it follows the muscle, `more` wider than the leg. */
const shaftOf = ({ knee, ankle, k }: Leg, from: number, to: number, more: number): Form => formOf(knee, ankle, SHIN, k, from, to, more * k, 5);
const shaft = (p: Pen, c: string, f: Form) => p.shape(outline(f), c, [[stripe(f, -0.64, 0.5), dark(c, 0.42), 0.9], [stripe(f, 0.5, 0.16), light(c, 0.42), 0.8]], 3.2);

const n = (v: number) => +v.toFixed(1);
/**
 * A foot from the side: a slim ankle, a heel that stands out behind it, the instep, and toes. `more` is the thickness of
 * what covers it, and `ground` how far under the ankle it stands.
 */
function last(ax: number, ay: number, more = 0, ground = 43): string {
  const g = more, y = (v: number) => n(ay + (v > 0 ? (v * ground) / 43 : v)), x = (v: number) => n(ax + v);
  return `M${x(-13 - g)} ${y(-17)}H${x(13 + g)}C${x(13.5 + g)} ${y(-4)} ${x(21 + g)} ${y(7 - g)} ${x(35 + g)} ${y(15 - g)}C${x(48 + g)} ${y(21 - g)} ${x(63 + g)} ${y(24 - g)} ${x(70 + g)} ${y(33)}Q${x(75 + g)} ${y(40)} ${x(69 + g)} ${y(43)}H${x(-19 - g)}C${x(-28 - g)} ${y(43)} ${x(-28.5 - g)} ${y(29)} ${x(-22.5 - g)} ${y(20)}C${x(-16 - g)} ${y(10)} ${x(-13 - g)} ${y(0)} ${x(-13 - g)} ${y(-17)}Z`;
}
/** The shadow at the heel and under the foot, and the light along the instep. */
const heel = (ax: number, ay: number) => `M${n(ax - 40)} ${n(ay - 22)}H${n(ax - 4)}C${n(ax - 6)} ${n(ay + 8)} ${n(ax - 6)} ${n(ay + 26)} ${n(ax + 16)} ${n(ay + 34)}L${n(ax + 90)} ${n(ay + 37)}V${n(ay + 54)}H${n(ax - 40)}Z`;
const instep = (ax: number, ay: number) => `M${n(ax + 16)} ${n(ay + 1)}C${n(ax + 28)} ${n(ay + 12)} ${n(ax + 48)} ${n(ay + 17)} ${n(ax + 62)} ${n(ay + 25)}L${n(ax + 58)} ${n(ay + 29)}C${n(ax + 44)} ${n(ay + 23)} ${n(ax + 26)} ${n(ay + 19)} ${n(ax + 13)} ${n(ay + 9)}Z`;
/** Toes with their nails, and the bone at the ankle. */
function toes(p: Pen, ax: number, ay: number, bare: string, ground = 43): void {
  const y = (v: number) => n(ay + (v * ground) / 43), line = dark(bare, 0.55);
  p.line(`M${n(ax + 57)} ${y(42)}Q${n(ax + 54)} ${y(34)} ${n(ax + 57)} ${y(28)}M${n(ax + 47.5)} ${y(42)}Q${n(ax + 45)} ${y(35)} ${n(ax + 47.5)} ${y(29)}`, 1.9, line).line(`M${n(ax + 63)} ${y(31.5)}Q${n(ax + 68)} ${y(32)} ${n(ax + 70)} ${y(37)}`, 2.6, light(bare, 0.7)).line(`M${n(ax - 4)} ${y(6)}Q${n(ax + 1)} ${y(2)} ${n(ax + 5)} ${y(7)}`, 1.8, line);
}
const sole = (ax: number, ay: number, top = 40, out = 4) => `M${n(ax - 20 - out)} ${n(ay + top)}H${n(ax + 72 + out)}Q${n(ax + 79 + out)} ${n(ay + top + 2)} ${n(ax + 75 + out)} ${n(ay + 50)}H${n(ax - 20 - out)}Q${n(ax - 29 - out)} ${n(ay + top + 5)} ${n(ax - 20 - out)} ${n(ay + top)}Z`;

/** Sandals of soft leather: open at the toes and at the arch, and tied around the ankle. */
const sandals: Shoe["foot"] = (p, f, { far, ankle: [ax, ay] }, shade) => {
  const bare = skinOf(f, far), straw = "#a98a5e", hide = far ? "#2c1c26" : "#43303a", strap = far ? "#5a3c36" : "#8a5a44";
  p.shape(sole(ax, ay), straw, [[`M${ax - 40} ${ay + 45}H${ax + 92}V${ay + 54}H${ax - 40}Z`, dark(straw, 0.45)]], 2.8);
  p.shape(last(ax, ay), bare, [[heel(ax, ay), shade(bare)], [instep(ax, ay), light(bare, 0.5), 0.8]], 2.8);
  toes(p, ax, ay, bare);
  // One piece around the heel, one over the ball of the foot, and a tongue between them
  p.shape(`M${ax - 14.5} ${ay - 16}H${ax + 14.5}C${ax + 16} ${ay - 5} ${ax + 24} ${ay + 5} ${ax + 37} ${ay + 12}C${ax + 42} ${ay + 14.5} ${ax + 47} ${ay + 16.5} ${ax + 51} ${ay + 18}Q${ax + 43} ${ay + 29} ${ax + 45} ${ay + 43}H${ax + 24}Q${ax + 25} ${ay + 33} ${ax + 17} ${ay + 27}C${ax + 8} ${ay + 20} ${ax - 1} ${ay + 27} ${ax} ${ay + 43}H${ax - 20}C${ax - 31} ${ay + 43} ${ax - 31.5} ${ay + 29} ${ax - 25} ${ay + 20}C${ax - 18} ${ay + 10} ${ax - 15} ${ay} ${ax - 14.5} ${ay - 16}Z`, hide, [
    [`M${ax - 40} ${ay - 24}H${ax - 5}C${ax - 7} ${ay + 6} ${ax - 12} ${ay + 20} ${ax - 12} ${ay + 46}H${ax - 40}Z`, dark(hide, 0.42)], [`M${ax + 9} ${ay - 20}H${ax + 15.5}C${ax + 16} ${ay - 5} ${ax + 24} ${ay + 5} ${ax + 37} ${ay + 12}L${ax + 51} ${ay + 18}L${ax + 47} ${ay + 24}C${ax + 30} ${ay + 17} ${ax + 11} ${ay + 8} ${ax + 9} ${ay - 20}Z`, light(hide, 0.32)],
  ], 2.8);
  for (const [y, w, d] of [[-9, 14.5, 8], [4, 18, 9]] as const) { const line = `M${ax - w} ${ay + y}Q${ax} ${ay + y + d} ${ax + w} ${ay + y - 2}`; p.line(line, 8, INK).line(line, 4.8, strap); }
  p.line(`M${ax + 47} ${ay + 21}Q${ax + 40} ${ay + 31} ${ax + 41.5} ${ay + 41}`, 2.4, strap).shape(`M${ax + 4} ${ay - 12}h8.500l1 9.500h-8.500Z`, GOLD, [], 1.8);
};
/** Soft shoes with the big toe apart, hooked together at the heel. */
const tabiColour = (leg: Leg) => far(leg, "#3a3f6b", 0.34);
const tabi: Shoe = {
  foot: (p, _, leg) => {
    const [ax, ay] = leg.ankle, c = tabiColour(leg), straw = "#d8c08c";
    p.shape(sole(ax, ay, 41), straw, [[`M${ax - 40} ${ay + 46}H${ax + 92}V${ay + 54}H${ax - 40}Z`, dark(straw, 0.45)]], 2.8);
    p.shape(last(ax, ay, 2), c, [[heel(ax, ay), dark(c, 0.42)], [instep(ax, ay), light(c, 0.42)]], 3);
    p.line(`M${ax + 54} ${ay + 42}C${ax + 48} ${ay + 34} ${ax + 50} ${ay + 27} ${ax + 57} ${ay + 22}`, 2.8, INK);
    for (const i of [0, 1, 2]) { const x = [-14, -16, -22][i]!, y = [-8, 4, 16][i]!; p.line(`M${ax + x} ${ay + y}h9`, 5.4, INK).line(`M${ax + x} ${ay + y}h9`, 2.8, GOLD); }
  },
  shaft: (p, { main }, leg) => { const f = shaftOf(leg, 0.52, 1, 2.4); shaft(p, tabiColour(leg), f); strapOn(p, f, 0.06, far(leg, main, 0.25), 4); },
};
/** A board on two teeth, held by one cord between the toes. */
const clogs: Shoe["foot"] = (p, f, leg, shade) => {
  const [ax, ay] = leg.ankle, bare = skinOf(f, leg.far), wood = far(leg, "#a8703f"), cord = `M${ax + 52} ${ay + 18}C${ax + 36} ${ay + 9} ${ax + 14} ${ay + 11} ${ax - 6} ${ay + 27}`;
  for (const x of [-14, 36]) p.shape(`M${ax + x} ${ay + 34}h16l1 16h-18Z`, dark(wood, 0.18), [[`M${ax + x - 4} ${ay + 34}h8v18h-8Z`, dark(wood, 0.5)]], 2.6);
  p.shape(last(ax, ay, 0, 28), bare, [[heel(ax, ay - 9), shade(bare)], [`M${ax + 16} ${ay}C${ax + 28} ${ay + 8} ${ax + 48} ${ay + 11} ${ax + 62} ${ay + 17}L${ax + 58} ${ay + 20}C${ax + 44} ${ay + 15} ${ax + 26} ${ay + 13} ${ax + 13} ${ay + 6}Z`, light(bare, 0.5), 0.8]], 2.8);
  toes(p, ax, ay, bare, 28);
  p.line(cord, 8, INK).line(cord, 4.6, far(leg, f.main, 0.25));
  p.shape(`M${ax - 29} ${ay + 26}H${ax + 78}Q${ax + 82} ${ay + 32} ${ax + 76} ${ay + 37}H${ax - 27}Q${ax - 32} ${ay + 32} ${ax - 29} ${ay + 26}Z`, wood, [[`M${ax - 36} ${ay + 32}H${ax + 86}V${ay + 40}H${ax - 36}Z`, dark(wood, 0.42)]], 2.8);
};
/** Nothing but linen, wound down to the toes. */
const wraps: Shoe["foot"] = (p, f, { far, linen, ankle: [ax, ay] }, shade) => {
  const bare = skinOf(f, far);
  p.shape(last(ax, ay, 0, 50), bare, [[heel(ax, ay + 7), shade(bare)], [instep(ax, ay + 4), light(bare, 0.5), 0.8]], 2.8);
  toes(p, ax, ay, bare, 50);
  p.shape(`M${ax - 15.5} ${ay - 20}H${ax + 15.5}C${ax + 16} ${ay - 4} ${ax + 24} ${ay + 6} ${ax + 37} ${ay + 15}L${ax + 51} ${ay + 22}Q${ax + 44} ${ay + 35} ${ax + 46} ${ay + 50}H${ax - 20}C${ax - 31} ${ay + 50} ${ax - 31.5} ${ay + 33} ${ax - 25} ${ay + 22}C${ax - 18} ${ay + 11} ${ax - 15.5} ${ay} ${ax - 15.5} ${ay - 20}Z`, linen, [[heel(ax, ay + 7), dark(linen, 0.34), 0.9]], 2.8);
  p.line(`M${ax - 16} ${ay - 7}Q${ax} ${ay + 6} ${ax + 17} ${ay - 6}M${ax - 19} ${ay + 9}Q${ax} ${ay + 18} ${ax + 23} ${ay + 4}M${ax - 27} ${ay + 27}Q${ax + 4} ${ay + 27} ${ax + 33} ${ay + 13}M${ax - 8} ${ay + 49}Q${ax + 8} ${ay + 30} ${ax + 41} ${ay + 18}M${ax + 18} ${ay + 49}Q${ax + 27} ${ay + 33} ${ax + 48} ${ay + 23}`, 2, dark(linen, 0.55));
};
const HIDE = "#8a5c3a", FUR = "#efe2c8";
/** Boots for the snow in the high passes. */
const fur: Shoe = {
  foot: (p, _, leg) => {
    const [ax, ay] = leg.ankle, c = far(leg, HIDE);
    p.shape(last(ax, ay, 5), c, [[heel(ax, ay), dark(c, 0.42)], [instep(ax + 3, ay - 2), light(c, 0.42)]], 3);
    p.line(`M${ax + 42} ${ay + 13}Q${ax + 35} ${ay + 27} ${ax + 41} ${ay + 40}`, 2.4, dark(c, 0.6)).line(`M${ax + 35} ${ay + 19}l10 3M${ax + 33} ${ay + 28}l10 1`, 2, FUR);
    p.shape(`M${ax - 28} ${ay + 39}H${ax + 79}V${ay + 50}H${ax - 27}Z`, "#3a2420", [], 2.8);
  },
  shaft: (p, { main }, leg) => {
    const { k, knee, ankle } = leg, top = between(knee, ankle, 0.44), c = far(leg, HIDE), tuft = far(leg, FUR, 0.3), turn = (Math.atan2(ankle[1] - knee[1], ankle[0] - knee[0]) * 180) / Math.PI - 90, f = shaftOf(leg, 0.46, 1.03, 5), q = along(f.path, f.widths), at = (t: number, side: number) => q(t, side).map((v) => v.toFixed(1)).join(" ");
    shaft(p, c, f);
    p.line(`M${at(0.24, -0.9)}L${at(0.5, 0.9)}M${at(0.24, 0.9)}L${at(0.5, -0.9)}M${at(0.56, -0.9)}L${at(0.82, 0.9)}M${at(0.56, 0.9)}L${at(0.82, -0.9)}`, 3, far(leg, main, 0.25));
    p.group(`translate(${(top[0] - 4 * k).toFixed(1)} ${top[1].toFixed(1)}) rotate(${turn.toFixed(1)}) scale(${k.toFixed(2)})`, () => p.shape("M-29 -8L-23 -14L-15 -10L-7 -16L2 -11L10 -16L18 -11L27 -14L31 3L25 14L18 7L11 16L3 8L-5 16L-12 8L-20 15L-31 4Z", tuft, [["M-40 -20H-8L-14 20H-40Z", dark(tuft, 0.3)]], 3).line("M-14 -3l-3 6M0 -4l-1 7M13 -4l2 6", 2, dark(tuft, 0.4)));
  },
};
/** Plates that slide over each other, so that the foot still bends. */
const iron: Shoe = {
  foot: (p, { cloth }, leg) => {
    const [ax, ay] = leg.ankle, c = far(leg, mix("#97a2bf", cloth, 0.16));
    p.shape(`M${ax - 27} ${ay + 40}H${ax + 78}V${ay + 50}H${ax - 26}Z`, "#2a1c26", [], 2.8);
    p.shape(last(ax, ay, 3.5), c, [[heel(ax, ay), dark(c, 0.42)], [instep(ax + 2, ay - 2), "#f4f8ff", 0.9]], 3.2);
    p.line(`M${ax + 24} ${ay + 6}Q${ax + 14} ${ay + 22} ${ax + 19} ${ay + 42}M${ax + 40} ${ay + 13}Q${ax + 32} ${ay + 27} ${ax + 37} ${ay + 42}M${ax + 56} ${ay + 18}Q${ax + 50} ${ay + 30} ${ax + 55} ${ay + 42}`, 2.6, INK).dot(ax - 4, ay + 8, 4, GOLD, 4, 2);
  },
  shaft: (p, { cloth }, leg) => {
    const f = shaftOf(leg, 0.56, 1.03, 4);
    shaft(p, far(leg, mix("#97a2bf", cloth, 0.16)), f);
    strapOn(p, f, 0.06, far(leg, GOLD, 0.3), 3.6); strapOn(p, f, 0.82, far(leg, GOLD, 0.3), 3);
  },
};
/** Tall boots, close to the calf. */
const BOOT = "#523641";
const tall: Shoe = {
  foot: (p, _, leg) => {
    const [ax, ay] = leg.ankle, c = far(leg, BOOT, 0.34);
    p.shape(last(ax, ay, 3), c, [[heel(ax, ay), dark(c, 0.42)], [instep(ax + 2, ay - 1), light(c, 0.42)]], 3);
    p.line(`M${ax + 44} ${ay + 16}Q${ax + 37} ${ay + 28} ${ax + 42} ${ay + 40}`, 2.2, dark(c, 0.6)).shape(`M${ax - 27} ${ay + 39}H${ax + 77}V${ay + 50}H${ax + 20}V${ay + 46}H${ax + 2}V${ay + 50}H${ax - 26}Z`, "#2a1c26", [], 2.8);
  },
  shaft: (p, { main }, leg) => { const f = shaftOf(leg, 0.27, 1.03, 3); shaft(p, far(leg, BOOT, 0.34), f); for (const t of [0.24, 0.56]) strapOn(p, f, t, far(leg, main, 0.25), 4); },
};

export const SHOES: Record<Appearance["shoes"], Shoe> = {
  sandals: { foot: sandals }, boots: tall, tabi, clogs: { foot: clogs }, fur, iron,
  // Two more turns hide where the leg ends and the foot begins
  wraps: { foot: wraps, shaft: (p, _, leg) => { const f = shaftOf(leg, 0.9, 1.06, 1.5); for (const t of [0.3, 0.85]) strapOn(p, f, t, leg.linen, 7, 0.3); } },
};
