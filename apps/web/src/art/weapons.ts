import { STEELS, drawSword } from "./blades.ts";
import type { Sword } from "./blades.ts";
import { CLOTH } from "./palette.ts";
import { GOLD, INK, PAPER, dark, light, mix } from "./pen.ts";
import type { Pen, Point } from "./pen.ts";
import { poseOf } from "./rig.ts";
import type { PersonLook } from "./rig.ts";

// What people hold. The hand of the pose is the point of attachment: every tool is drawn around (0, 0) and moved there.
// Players and foes share this list. The three tiers show how far the weapon in the gear slot has come.

const METAL = ["#dfe5f0", "#a9b9d6", "#6a4b60"] as const;
const metalOf = (look: PersonLook) => METAL[look.tier - 1] ?? METAL[0];

/** The swords, each with a build of its own. How long they are is also written in motion/blade.ts, for the line they draw in the air. */
export function swordOf(look: Pick<PersonLook, "tier" | "tool" | "colors">): Sword | null {
  const { tier, tool, colors: [main, second] } = look, steel = STEELS[tier - 1] ?? STEELS[0], plain = tier === 1, trim = plain ? "#b98d52" : GOLD;
  // What everybody learns with, what the forge of Kagaribi makes of it, and what comes out of the kiln: broad, heavy and with teeth in its back
  if (tool === "edge") {
    const grip = { from: [-52, 10] as const, wide: 13.500, wrap: plain ? "#8a5a3c" : main, diamonds: 4 };
    if (tier === 1) return { steel, from: 22, long: 182, wide: 20, slim: 19, bend: 0.15, tip: 0.17, handle: grip, guard: "bar", guardSize: 17, trim: "#8e93a6" };
    if (tier === 2) return { steel, from: 22, long: 188, wide: 19.500, slim: 16, bend: 0.25, tip: 0.15, handle: grip, guard: "disc", guardSize: 20, trim, tassels: [main, second], groove: second };
    return { steel, from: 22, long: 184, wide: 24, slim: 30, bend: 0.2, tip: 0.2, handle: grip, guard: "wings", guardSize: 23, trim, tassels: [main, second], groove: "#ffb45a", notches: [0.14, 0.25] };
  }
  if (tool === "katana") return { steel, from: 24, long: 226, wide: 18.500, slim: 14, bend: 0.3, tip: 0.13, handle: { from: [-64, 13], wide: 13, wrap: main, diamonds: 5 }, guard: "disc", guardSize: 20, trim, tassels: [main, second], ...(!plain && { groove: second }) };
  if (tool === "short-sword") return { steel, from: 20, long: 126, wide: 17, slim: 16, bend: 0.03, tip: 0.17, handle: { from: [-42, 7], wide: 13, wrap: plain ? "#4b5a86" : main, diamonds: 3 }, guard: "bar", guardSize: 15, trim };
  if (tool === "twin-blades") return { steel, from: 17, long: 122, wide: 19, slim: 15, bend: 0.46, tip: 0.26, handle: { from: [-36, 6], wide: 12, wrap: main, diamonds: 3 }, guard: "bar", guardSize: 13, trim: GOLD };
  if (tool === "dagger") return { steel, from: 12, long: 98, wide: 16, slim: 17, bend: 0.02, tip: 0.3, handle: { from: [-28, 3], wide: 12, wrap: "#8a5a3c", diamonds: 2 }, guard: "bar", guardSize: 12, trim: "#6d6478", notches: [0.14, 0.24] };
  return null;
}
/** How each is held. */
const HOLD: Partial<Record<PersonLook["tool"], readonly [turn: number, size: number]>> = { edge: [-34, 1.12], katana: [-32, 1.1], "short-sword": [-28, 1.12], "twin-blades": [-30, 1.08], dagger: [-14, 1] };

/** In the near hand, and drawn under it. */
export function drawTool(p: Pen, look: PersonLook): void {
  const [x, y] = poseOf(look).near[1], turn = look.pose?.turn;
  if (turn) { p.group(`rotate(${turn} ${x} ${y})`, () => drawTool(p, { ...look, pose: { ...look.pose!, turn: 0 } })); return; }
  const { tier, tool, colors: [main] } = look, metal = metalOf(look), hot = tier === 3, sword = look.pose?.sword ?? swordOf(look), [tilt, size] = HOLD[tool] ?? [0, 1];
  if (sword) p.group(`translate(${x} ${y}) rotate(${tilt}) scale(${size})`, () => drawSword(p, sword));
  if (tool === "veil") p.group(`translate(${x + 4} ${y}) rotate(-4) scale(1.12)`, () => {
    const silk = tier === 1 ? "#f0d9a8" : tier === 2 ? "#7d63a8" : "#c23a2c", at = (a: number, r: number): Point => [Math.cos(a) * r, Math.sin(a) * r], n = 9, from = -1.75, step = 0.235;
    const rim = Array.from({ length: n + 1 }, (_, i) => at(from + i * step, 122 + (i % 2 ? 4 : 0)).map((v) => v.toFixed(1)).join(" "));
    const low = Array.from({ length: n + 1 }, (_, i) => at(from + (n - i) * step, 44).map((v) => v.toFixed(1)).join(" "));
    p.shape(`M${rim.join("L")}L${low.join("L")}Z`, silk, [...Array.from({ length: Math.ceil(n / 2) }, (_, i) => { const a = from + i * 2 * step; return [`M0 0L${at(a, 144).join(" ")}L${at(a + step, 144).join(" ")}Z`, dark(silk, 0.24), 0.8] as const; })], 3.2);
    p.line(`M${Array.from({ length: n + 1 }, (_, i) => at(from + i * step, 106).map((v) => v.toFixed(1)).join(" ")).join("L")}`, 7, hot ? "#ffc46b" : main, 0.95).line(`M${Array.from({ length: n + 1 }, (_, i) => at(from + i * step, 90).map((v) => v.toFixed(1)).join(" ")).join("L")}`, 2.4, hot ? "#ffc46b" : main, 0.8);
    // A crescent moon painted across the folds
    p.add(`<path d="M${at(-0.95, 84).join(" ")}A20 20 0 1 1 ${at(-0.45, 66).join(" ")}A15 15 0 1 0 ${at(-0.95, 84).join(" ")}Z" fill="${hot ? "#ffe3a3" : dark(main, 0.25)}" opacity=".85"/>`);
    for (let i = 0; i <= n; i++) p.line(`M0 0L${at(from + i * step, 122).map((v) => v.toFixed(1)).join(" ")}`, 2.8, tier === 1 ? "#8a5a3c" : INK);
    p.dot(0, 0, 7, GOLD, 7, 2.6);
  });
  if (tool === "hammer") p.group(`translate(${x} ${y}) rotate(-26) scale(1.1)`, () => { p.line("M-64 6L132 0", 19, INK).line("M-64 6L132 0", 12, "#96623a").line("M-50 5L-20 4M20 2L50 1", 12, "#c9b48c").shape("M100 -48L164 -52L174 -34L172 38L160 52L102 48Z", "#8f99b4", [["M94 4H180V58H94Z", "#535b76"], ["M106 -41L158 -45L161 -36L106 -31Z", "#dfe6f4"]], 4).line("M117 -46V46M148 -48V48", 3.8); });
  if (tool === "mute-bell") p.group(`translate(${x + 6} ${y})`, () => { p.line("M-8 6L10 -86", 15, INK).line("M-8 6L10 -86", 8, "#5d4a72").shape("M-34 -92C-32 -154 52 -158 54 -96L68 -62H-46Z", "#8577a4", [["M-54 -170H-10L-18 -54H-54Z", "#54467a"], ["M28 -146C40 -136 44 -116 46 -92L36 -92C34 -114 32 -132 28 -146Z", "#c5b6e4"]], 3.8).line("M-40 -76L62 -78", 4, "#c69cff").line("M10 -142L18 -120L8 -104L16 -82", 3, INK).shape("M-16 -63C-11 -46 30 -46 34 -64Z", PAPER, [], 2.8); });
  if (tool === "cane") p.group(`translate(${x} ${y})`, () => { p.line("M0 -64C-4 40 2 180 4 318", 16, INK).line("M0 -64C-4 40 2 180 4 318", 9, "#96623a").line("M0 -64C0 -104 50 -104 46 -70", 14, INK).line("M0 -64C0 -104 50 -104 46 -70", 8, "#96623a").shape("M34 -62C34 -78 60 -78 60 -62L66 -36H28Z", GOLD, [["M24 -80H44V-32H24Z", dark(GOLD, 0.35)]], 2.8).dot(47, -33, 4, INK); });
  if (tool === "kunai") p.group(`translate(${x} ${y}) rotate(-12) scale(1.12)`, () => {
    p.add(`<circle cx="-39" cy="4" r="9" fill="none" stroke="${INK}" stroke-width="8"/><circle cx="-39" cy="4" r="9" fill="none" stroke="${metal}" stroke-width="4.200"/>`);
    p.line("M-30 3L14 0", 13, INK).line("M-30 3L14 0", 8, tier === 1 ? "#c9b48c" : main).line("M-22 -2L-16 7M-11 -2L-5 6M0 -3L6 5", 2.2, INK);
    p.shape("M12 -6L34 -17L104 -2L36 15L13 6Z", metal, [["M12 0L104 -2L36 15L13 6Z", hot ? "#ff8a3d" : mix(metal, "#5b6690", 0.5)], ["M34 -17L104 -2L36 -9L16 -5Z", hot ? "#ffe0a0" : "#ffffff", 0.9]], 3);
    if (tier > 1) p.line("M-44 12C-58 22 -54 38 -68 48", 4, main);
  });
  if (tool === "staff") p.group(`translate(${x} ${y}) rotate(-50.200)`, () => {
    const wood = tier === 3 ? "#4a2f3e" : tier === 2 ? "#7b4f63" : "#9a653c", cap = tier === 1 ? GOLD : metal;
    p.line("M-198 0L236 0", 15, INK).line("M-198 0L236 0", 9.500, wood).line("M-196 -2.500L232 -2.500", 2, light(wood, 0.45)).line("M-24 0H24M96 0H124", 12, INK).line("M-24 0H24M96 0H124", 8.500, main);
    p.shape("M-206 -9H-178V9H-206Z", cap, [], 2.8).shape("M222 -10H242V10H222Z", cap, [], 2.8);
    // A ring with two small bells, which is why nobody is ever surprised by a pilgrim
    p.add(`<circle cx="264" cy="0" r="22" fill="none" stroke="${INK}" stroke-width="11"/><circle cx="264" cy="0" r="22" fill="none" stroke="${cap}" stroke-width="6"/>`);
    for (const [bx, by] of [[262, 26], [262, -26]] as const) p.group(`translate(${bx} ${by}) rotate(50.200)`, () => p.shape("M-9 14C-4 8 -6 0 -5 -4C-4 -11 5 -11 6 -4C7 0 5 8 10 14Z", hot ? "#ff9a4a" : GOLD, [], 2.2));
  });
}

/** In the far hand, or at the far hip. */
export function drawFarTool(p: Pen, look: PersonLook): void {
  const sheath = mix(CLOTH[look.cloth], "#1d1230", 0.55), [x, y] = poseOf(look).far[1];
  if (look.tool === "edge") p.group("translate(306 404) rotate(156) scale(1.1)", () => p.shape("M-16 -9L158 -24L165 -8L-16 11Z", sheath, [["M-16 2L170 -14V18H-16Z", "#170e26"]], 3.2).line("M20 -11L22 8M118 -20L120 -4", 5, GOLD));
  if (look.tool === "katana") p.group("translate(306 402) rotate(158) scale(1.1)", () => p.shape("M-18 -9C60 -12 130 -28 188 -58L196 -44C136 -10 60 10 -18 10Z", sheath, [["M-18 2C64 2 136 -18 200 -50V20H-18Z", "#170e26"], ["M-10 -5C60 -8 126 -22 180 -48L182 -44C126 -17 60 -3 -10 0Z", light(sheath, 0.4), 0.8]], 3).line("M16 -11L18 9M96 -21L100 -3", 4.500, look.colors[0]).line("M20 8C30 26 24 40 38 52", 3.4, look.colors[1]));
  if (look.tool === "twin-blades") p.group(`translate(${x} ${y}) rotate(-58) scale(1.08)`, () => drawSword(p, swordOf(look)!));
}

/** What floats beside a weaver: paper seals that wait to be used. */
export function drawSeals(p: Pen, look: PersonLook): void {
  const ink = look.tier === 3 ? "#d2432f" : look.colors[0], paper = look.tier === 2 ? "#f0d5a4" : "#fff6e2";
  for (const [x, y, r, s] of [[372, 196, 14, 1.15], [422, 304, -10, 1.25], [366, 412, 18, 1.05], [92, 208, -18, 0.95]] as const) p.group(`translate(${x} ${y}) rotate(${r}) scale(${s})`, () => {
    p.add(`<ellipse rx="42" ry="54" fill="${ink}" opacity=".16"/>`).shape("M-18 -38H18V38H-18Z", paper, [["M-18 -38H-7V38H-18Z", dark(paper, 0.18)]], 3).line("M0 -27V25M-10 -16H10M-8 -2L8 -4M-10 13C-2 6 4 6 10 13", 4, ink);
    if (look.tier > 1) p.line("M-13 -33H13V33H-13Z", 1.8, ink);
  });
}
