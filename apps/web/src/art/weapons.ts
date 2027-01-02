import { STEELS, drawSword, stone } from "./blades.ts";
import type { Sword } from "./blades.ts";
import { CLOTH } from "./palette.ts";
import { GOLD, INK, PAPER, dark, light, mix } from "./pen.ts";
import type { Pen } from "./pen.ts";
import { poseOf } from "./rig.ts";
import type { PersonLook } from "./rig.ts";

// What people hold. The hand of the pose is the point of attachment: every tool is drawn around (0, 0) and moved there.
// Players and foes share this list. The three tiers show how far the weapon in the gear slot has come: simple and honest
// from the academy, engraved and set with a stone from the forge, and wild and glowing out of the kiln. The signs and the
// stone have the colours of the elements that somebody commands.

type Held = Pick<PersonLook, "tier" | "tool" | "colors">;
const METAL = ["#dfe5f0", "#a9b9d6", "#6a4b60"] as const, HOT = { glow: "#ff6a1e", flame: "#ffd27a", edge: "#fff3c4" } as const;
const metalOf = (look: Held) => METAL[look.tier - 1] ?? METAL[0];

/** The swords, each with a build of its own. How long they are is also written in motion/blade.ts, for the line they draw in the air. */
export function swordOf(look: Held): Sword | null {
  const { tier, tool, colors: [main, second] } = look, steel = STEELS[tier - 1] ?? STEELS[0], plain = tier === 1, hot = tier === 3, trim = plain ? "#b98d52" : hot ? "#d9913a" : GOLD, sign = hot ? mix(main, "#fff0c0", 0.45) : mix(main, "#ffffff", 0.35);
  // What everybody learns with, what the forge of Kagaribi makes of it, and what comes out of the kiln: broad, heavy and with a crest of spikes
  if (tool === "edge") {
    const grip = { from: [-54, 10] as const, wide: 14, wrap: plain ? "#8a5a3c" : main, diamonds: 4 };
    if (plain) return { steel, from: 22, long: 196, wide: 24, slim: 21, bend: 0.14, tip: 0.19, handle: grip, guard: "bar", guardSize: 19, trim: "#98a0b6", pommel: "ring", groove: "#ffffff" };
    if (!hot) return { steel, from: 22, long: 204, wide: 24, slim: 19, bend: 0.24, tip: 0.16, handle: grip, guard: "ring", guardSize: 24, trim, tassels: [main, second], runes: sign, gem: second };
    return { steel, from: 22, long: 202, wide: 27, slim: 24, swell: 9, bend: 0.2, tip: 0.24, handle: grip, guard: "horns", guardSize: 26, trim, tassels: [main, second], pommel: "claw", runes: sign, gem: main, fins: [[0.1, 17], [0.235, 24], [0.395, 17]] };
  }
  if (tool === "katana") {
    const grip = { from: [-66, 13] as const, wide: 13.500, wrap: main, diamonds: 5 };
    if (plain) return { steel, from: 24, long: 238, wide: 21, slim: 16, bend: 0.3, tip: 0.13, handle: grip, guard: "disc", guardSize: 21, trim, tassels: [main, second], groove: "#ffffff" };
    if (!hot) return { steel, from: 24, long: 240, wide: 21.500, slim: 16, bend: 0.3, tip: 0.13, handle: grip, guard: "ring", guardSize: 24, trim, tassels: [main, second], runes: sign, gem: second };
    return { steel, from: 24, long: 240, wide: 23, slim: 18, swell: 4, bend: 0.3, tip: 0.17, handle: grip, guard: "horns", guardSize: 23, trim, tassels: [main, second], pommel: "claw", runes: sign, gem: main, fins: [[0.08, 15], [0.18, 21], [0.3, 13]] };
  }
  if (tool === "short-sword") {
    const grip = { from: [-43, 7] as const, wide: 13.500, wrap: plain ? "#4b5a86" : main, diamonds: 3 };
    if (plain) return { steel, from: 20, long: 138, wide: 20, slim: 18, bend: 0.03, tip: 0.2, handle: grip, guard: "bar", guardSize: 16, trim, pommel: "ring", groove: "#ffffff" };
    if (!hot) return { steel, from: 20, long: 142, wide: 20, slim: 18, swell: 4, bend: 0.03, tip: 0.24, handle: grip, guard: "ring", guardSize: 20, trim, runes: sign, gem: second, tassels: [main, second] };
    return { steel, from: 20, long: 142, wide: 20, slim: 17, swell: 12, bend: 0.03, tip: 0.34, handle: grip, guard: "horns", guardSize: 20, trim, pommel: "claw", runes: sign, gem: main, fins: [[0.1, 15], [0.26, 12]] };
  }
  // Two that belong together, bent like the claws of something
  if (tool === "twin-blades") return { steel, from: 17, long: 132, wide: plain ? 21 : 22, slim: 16, bend: 0.46, tip: 0.3, handle: { from: [-37, 6], wide: 12.500, wrap: main, diamonds: 3 }, guard: plain ? "bar" : hot ? "horns" : "ring", guardSize: plain ? 14 : 17, trim: GOLD, ...(plain ? { groove: "#ffffff" } : { runes: sign, gem: hot ? main : second, pommel: "claw" as const }), ...(hot && { swell: 5, fins: [[0.14, 16], [0.34, 13]] as const }) };
  if (tool === "dagger") return { steel, from: 12, long: 106, wide: 19, slim: 19, swell: 3, bend: 0.02, tip: 0.34, handle: { from: [-30, 3], wide: 12.500, wrap: "#8a5a3c", diamonds: 2 }, guard: "bar", guardSize: 13, trim: "#6d6478", notches: [0.12, 0.22, 0.32], pommel: "ring" };
  return null;
}
/** How each is held. */
const HOLD: Partial<Record<PersonLook["tool"], readonly [turn: number, size: number]>> = { edge: [-34, 1.12], katana: [-32, 1.1], "short-sword": [-28, 1.12], "twin-blades": [-30, 1.08], dagger: [-14, 1] };

/** A glow in flat steps around an outline, as around everything that comes out of the kiln. */
const glowing = (p: Pen, d: string, width = 12) => p.add(`<g fill="none" stroke-linejoin="round"><path d="${d}" stroke="${HOT.glow}" stroke-width="${width}"/><path d="${d}" stroke="${HOT.flame}" stroke-width="${width * 0.6}"/></g>`);
/** Two ends of cloth that hang from something. */
const ribbons = (p: Pen, x: number, y: number, [one, two]: readonly string[], long = 1) => { for (const [c, k] of [[two!, -1], [one!, 1]] as const) { const d = `M${x} ${y}C${x - 14 * long} ${y + 10 * k} ${x - 20 * long} ${y + 24 + 6 * k} ${x - 36 * long} ${y + 20 + 12 * k}`; p.line(d, 8.500, INK).line(d, 5, c).line(d, 1.500, light(c, 0.6), 0.8); } };

/** A fan, open. The hand holds it where the ribs meet. */
export function drawFan(p: Pen, { tier, colors: [main, second] }: Omit<Held, "tool">, ink = 1): void {
  const hot = tier === 3, silk = tier === 1 ? "#f4e0b4" : tier === 2 ? "#54408c" : "#a52222", n = 9, from = -1.8, step = 0.245, R = 128, mark = hot ? HOT.flame : tier === 1 ? main : mix(main, "#ffffff", 0.2);
  const at = (a: number, r: number): string => `${(Math.cos(a) * r).toFixed(1)} ${(Math.sin(a) * r).toFixed(1)}`, all = Array.from({ length: n + 1 }, (_, i) => from + i * step), row = (r: number, wave = 0) => all.map((a, i) => at(a, r + (i % 2 ? wave : 0))).join("L");
  const cloth = `M${row(R, 5)}L${[...all].reverse().map((a) => at(a, 42)).join("L")}Z`;
  // Blades between the folds, from the forge on
  const tips = tier === 1 ? [] : all.filter((_, i) => hot || i % 3 === 0).map((a) => `M${at(a - 0.06, R - 8)}L${at(a + (hot ? 0.03 : 0), R + (hot ? 27 : 21))}L${at(a + 0.06, R - 8)}Z`);
  if (hot) glowing(p, `${cloth}${tips.join("")}`, 13);
  for (const d of tips) p.shape(d, hot ? HOT.edge : "#dfe8fb", [], 2.6 * ink);
  p.shape(cloth, silk, [
    // Every second fold lies in the shade
    ...Array.from({ length: Math.ceil(n / 2) }, (_, i) => [`M0 0L${at(all[i * 2]!, 160)}L${at(all[i * 2]! + step, 160)}Z`, dark(silk, 0.3), 0.75] as const),
    ...(tier === 1 ? [[`M${all.map((a, i) => at(a, i % 2 ? 76 : 92)).join("L")}L${[...all].reverse().map((a) => at(a, 42)).join("L")}Z`, main, 0.85] as const, [`M${all.map((a, i) => at(a, i % 2 ? 62 : 76)).join("L")}L${[...all].reverse().map((a) => at(a, 42)).join("L")}Z`, dark(main, 0.3), 0.85] as const] : []),
    // Flames that lick from the handle to the rim, or the night with its clouds
    ...(hot ? all.slice(0, -1).flatMap((a, i) => [[`M${at(a, 42)}Q${at(a - 0.02, 84)} ${at(a + step * 0.7, i % 2 ? 122 : 106)}Q${at(a + step * 0.62, 78)} ${at(a + step, 42)}Z`, "#ff7a26", 1] as const, [`M${at(a + 0.04, 42)}Q${at(a + 0.05, 66)} ${at(a + step * 0.66, i % 2 ? 94 : 82)}Q${at(a + step * 0.6, 62)} ${at(a + step - 0.03, 42)}Z`, HOT.flame, 1] as const]) : []),
  ], 3.3 * ink);
  if (tier === 1) { const [x, y] = [Math.cos(-0.66) * 104, Math.sin(-0.66) * 104]; p.dot(x, y, 12, "#d8402a", 12, 0); }
  if (tier === 2) { const [x, y] = [Math.cos(-0.74) * 86, Math.sin(-0.74) * 86]; p.add(`<path d="M${(x + 9).toFixed(1)} ${(y - 21).toFixed(1)}A23 23 0 1 0 ${(x + 9).toFixed(1)} ${(y + 21).toFixed(1)}A24 24 0 0 1 ${(x + 9).toFixed(1)} ${(y - 21).toFixed(1)}Z" fill="#fff1bf" stroke="#1d0f22" stroke-width="2"/>`); for (const [a, r, l] of [[-1.5, 78, 0.22], [-0.05, 92, 0.24], [0.2, 70, 0.18]] as const) p.line(`M${at(a - l / 2, r)}L${at(a + l / 2, r)}M${at(a - l / 4, r + 9)}L${at(a + l * 0.8, r + 9)}`, 5, mix(silk, "#ffffff", 0.45), 0.9); }
  p.line(`M${row(R - 9, 5)}`, 8, dark(mark, 0.35)).line(`M${row(R - 9, 5)}`, 4.600, mark);
  for (const [i, a] of all.entries()) { const edge = i === 0 || i === n; p.line(`M0 0L${at(a, edge ? R + 3 : R - 2)}`, (edge ? 10 : 4) * ink, INK).line(`M0 0L${at(a, edge ? R + 1 : 48)}`, (edge ? 5.500 : 1.800) * ink, tier === 1 ? "#a9713f" : hot ? "#ff9a4a" : "#d8e2f8"); }
  ribbons(p, -4, 6, [main, second]); stone(p, 0, 0, 9, tier === 1 ? GOLD : hot ? main : second, ink);
}

/** A paper seal. What is written on it glows in the colour of the element. */
export function drawTalisman(p: Pen, { tier, colors: [main, second] }: Omit<Held, "tool">, ink = 1): void {
  const hot = tier === 3, paper = tier === 1 ? "#fff6e2" : tier === 2 ? "#f6dca6" : "#3a1626", sign = hot ? HOT.flame : tier === 2 ? dark(main, 0.15) : main, d = tier === 1 ? "M-19 -39H19V39H-19Z" : "M-19 -36L0 -44L19 -36V34L10 42L0 35L-10 42L-19 34Z";
  if (hot) glowing(p, d, 11);
  p.shape(d, paper, [["M-22 -46H-8V46H-22Z", dark(paper, hot ? 0.5 : 0.2)], ["M9 -46H22V46H13Z", "#ffffff", hot ? 0.1 : 0.55]], 3.2 * ink);
  if (tier > 1) p.line(hot ? "M-13 -31L0 -37L13 -31V30M-13 -31V30" : "M-13 -31L0 -37L13 -31V30H-13Z", 2.200, hot ? "#ff8a3a" : GOLD);
  // The sign itself: a roof, a stem with two arms, and a bowl under it
  p.line("M-11 -17L0 -27L11 -17M0 -25V-7M-10 -7H10M-8 2H8V15H-8ZM0 15V28", 7, hot ? "#7a1f1a" : mix(sign, "#ffffff", 0.55), 0.8).line("M-11 -17L0 -27L11 -17M0 -25V-7M-10 -7H10M-8 2H8V15H-8ZM0 15V28", 3.800, sign).dot(0, 8.500, 3.400, hot ? main : second);
}

/** In the near hand, and drawn under it. */
export function drawTool(p: Pen, look: PersonLook): void {
  const [x, y] = poseOf(look).near[1], turn = look.pose?.turn;
  if (turn) { p.group(`rotate(${turn} ${x} ${y})`, () => drawTool(p, { ...look, pose: { ...look.pose!, turn: 0 } })); return; }
  const { tier, tool, colors: [main, second] } = look, metal = metalOf(look), hot = tier === 3, sword = look.pose?.sword ?? swordOf(look), [tilt, size] = HOLD[tool] ?? [0, 1];
  if (sword) p.group(`translate(${x} ${y}) rotate(${tilt}) scale(${size})`, () => drawSword(p, sword));
  if (tool === "veil") p.group(`translate(${x + 4} ${y}) rotate(-4) scale(1.12)`, () => drawFan(p, look));
  // Between two fingers, ready to be thrown
  if (tool === "weaver") p.group(`translate(${x + 9} ${y - 84}) rotate(8) scale(.92)`, () => drawTalisman(p, look));
  if (tool === "hammer") p.group(`translate(${x} ${y}) rotate(-26) scale(1.1)`, () => {
    p.line("M-66 6L132 0", 20, INK).line("M-66 6L132 0", 13, "#96623a").line("M-62 2L90 -3", 2.500, "#d39a62").line("M-50 5L-20 4M20 2L50 1", 13, "#c9b48c").line("M-46 -1L-42 11M-36 -2L-32 10M-26 -2L-22 9M24 -5L28 7M34 -5L38 7M44 -5L48 6", 2.200, INK);
    // Iron that is still warm where it was struck last
    p.shape("M98 -50L166 -54L178 -36L176 40L163 55L100 51Z", "#7f8aa8", [["M92 4H184V62H92Z", "#454d69"], ["M104 -43L160 -47L164 -38L104 -33Z", "#e6edfa"]], 4).shape("M100 -30L86 -14V14L100 30Z", "#5a627e", [], 3.2);
    p.shape("M112 -53L126 -54V52L112 51Z", GOLD, [["M108 0H130V58H108Z", dark(GOLD, 0.4)]], 2.8).shape("M146 -54L158 -55V54L146 53Z", GOLD, [["M142 0H162V58H142Z", dark(GOLD, 0.4)]], 2.8);
    p.line("M170 -26L160 -10L171 2L162 20L170 32", 6, "#c2361a").line("M170 -26L160 -10L171 2L162 20L170 32", 2.800, "#ffc46b");
  });
  if (tool === "mute-bell") p.group(`translate(${x + 6} ${y})`, () => {
    p.line("M-8 6L10 -86", 15, INK).line("M-8 6L10 -86", 8, "#5d4a72").line("M-5 -6L3 -2M-3 -20L6 -16M0 -34L9 -30M2 -48L11 -44", 3, "#b9a2e0");
    p.shape("M-34 -92C-32 -154 52 -158 54 -96L68 -62H-46Z", "#8577a4", [["M-54 -170H-10L-18 -54H-54Z", "#4b3d70"], ["M28 -146C40 -136 44 -116 46 -92L36 -92C34 -114 32 -132 28 -146Z", "#d6c8f2"], ["M-60 -104H80V-94H-60Z", "#5a4a80"]], 3.8).line("M-40 -76L62 -78", 5, "#c69cff").line("M-22 -99L-14 -99M0 -99L8 -99M22 -99L30 -99", 4, "#d9b8ff").line("M10 -148L19 -124L7 -106L17 -82L10 -70", 6.500, INK).line("M10 -148L19 -124L7 -106L17 -82L10 -70", 2.600, "#c69cff").shape("M-16 -63C-11 -46 30 -46 34 -64Z", PAPER, [], 2.8);
  });
  if (tool === "cane") p.group(`translate(${x} ${y})`, () => { p.line("M0 -64C-4 40 2 180 4 318", 16, INK).line("M0 -64C-4 40 2 180 4 318", 9, "#96623a").line("M0 -64C0 -104 50 -104 46 -70", 14, INK).line("M0 -64C0 -104 50 -104 46 -70", 8, "#96623a").shape("M34 -62C34 -78 60 -78 60 -62L66 -36H28Z", GOLD, [["M24 -80H44V-32H24Z", dark(GOLD, 0.35)]], 2.8).dot(47, -33, 4, INK); });
  // Three edges that meet in one point, hooks from the forge on, and a ring with cloth in it, so that it flies straight
  if (tool === "kunai") p.group(`translate(${x} ${y}) rotate(-12) scale(1.12)`, () => {
    const blade = "M12 -7L26 -10L42 -22L126 -2L44 20L27 9L13 7Z", hooks = tier === 1 ? [] : [`M27 -9L${hot ? "16 -36L50 -24" : "20 -29L46 -20"}L42 -14Z`, `M28 8L${hot ? "18 34L52 23" : "22 27L48 19"}L44 13Z`], side = hot ? "#5d2338" : metal;
    ribbons(p, -46, 5, [main, second], 0.9);
    p.add(`<circle cx="-40" cy="4" r="10" fill="none" stroke="${INK}" stroke-width="9"/><circle cx="-40" cy="4" r="10" fill="none" stroke="${hot ? "#d9913a" : metal}" stroke-width="4.800"/>`);
    if (hot) glowing(p, `${blade}${hooks.join("")}`, 12);
    for (const d of hooks) p.shape(d, hot ? "#8a3040" : mix(metal, "#5b6690", 0.35), [], 2.7);
    p.line("M-30 3L15 0", 14.500, INK).line("M-30 3L15 0", 9, tier === 1 ? "#c9b48c" : main).line("M-24 -3L-18 8M-14 -3L-8 7M-4 -4L2 6", 2.400, INK);
    p.shape(blade, side, [["M12 0L126 -2L44 20L13 7Z", hot ? "#ff7a26" : mix(metal, "#46527f", 0.6)], ["M42 -22L126 -2L42 -12L24 -6Z", hot ? HOT.edge : "#ffffff", 0.95], ["M30 7L44 20L126 -2L44 13Z", hot ? HOT.flame : "#f2f7ff", 0.9]], 3.1).line("M22 -1L104 -2", 2.400, hot ? HOT.edge : "#4b5880");
    if (tier > 1) stone(p, 40, -1, 6.400, hot ? main : second);
  });
  if (tool === "staff") p.group(`translate(${x} ${y}) rotate(-50.200)`, () => {
    const wood = hot ? "#3c2030" : tier === 2 ? "#7b3f55" : "#9a653c", cap = tier === 1 ? GOLD : hot ? "#d9913a" : metal;
    p.line("M-198 0L236 0", 17, INK).line("M-198 0L236 0", 11, wood).line("M-196 -3L232 -3", 2.400, light(wood, 0.5));
    // Cloth around the shaft where the hands go, and bands between them
    for (const [a, z] of [[-34, 34], [90, 132], [-120, -92]] as const) { p.line(`M${a} 0H${z}`, 14.500, INK).line(`M${a} 0H${z}`, 10.500, main); for (let i = a; i < z; i += 9) p.line(`M${i} -5L${i + 6} 5`, 2, dark(main, 0.5)); }
    for (const at of [-150, 160, 196]) p.shape(`M${at - 5} -8.500H${at + 5}V8.500H${at - 5}Z`, cap, [[`M${at - 9} 1H${at + 9}V12H${at - 9}Z`, dark(cap, 0.4)]], 2.4);
    p.shape("M-210 -9L-196 -11H-178V11H-196L-210 9L-218 0Z", cap, [["M-222 1H-170V14H-222Z", dark(cap, 0.4)]], 2.8).shape("M218 -11H242V11H218Z", cap, [["M214 1H246V14H214Z", dark(cap, 0.4)]], 2.8);
    // A ring with two small bells, which is why nobody is ever surprised by a pilgrim. Better ones have a moon around it
    const moon = hot ? "M238 -13C220 -42 246 -76 292 -62C268 -58 254 -40 258 -20L258 20C254 40 268 58 292 62C246 76 220 42 238 13Z" : "M238 -12C226 -36 246 -62 282 -54C264 -48 254 -34 258 -18L258 18C254 34 264 48 282 54C246 62 226 36 238 12Z";
    if (hot) glowing(p, moon, 12);
    if (tier > 1) p.shape(moon, hot ? "#5d2338" : metal, [["M232 1H300V80H220Z", hot ? "#331322" : mix(metal, "#46527f", 0.6)], [hot ? "M236 -14C222 -40 246 -72 286 -62C256 -60 240 -38 246 -14Z" : "M237 -12C228 -34 246 -58 276 -53C252 -50 242 -32 246 -12Z", hot ? "#ff8a3a" : "#ffffff", 0.95]], 3.2);
    p.add(`<circle cx="266" cy="0" r="${tier === 1 ? 24 : 19}" fill="none" stroke="${INK}" stroke-width="12"/><circle cx="266" cy="0" r="${tier === 1 ? 24 : 19}" fill="none" stroke="${cap}" stroke-width="6.500"/>`);
    if (tier > 1) stone(p, 266, 0, hot ? 13 : 11, hot ? main : second); else p.dot(290, 0, 4.500, "#fff3cf", 4.500, 2);
    for (const [bx, by] of tier === 1 ? [[264, 28], [264, -28]] as const : [[278, 32], [278, -32]] as const) p.group(`translate(${bx} ${by}) rotate(50.200) scale(1.1)`, () => p.shape("M-9 14C-4 8 -6 0 -5 -4C-4 -11 5 -11 6 -4C7 0 5 8 10 14Z", hot ? "#ff9a4a" : GOLD, [["M-12 -12H-1V18H-12Z", dark(GOLD, 0.35)]], 2.2));
    p.group("translate(222 8) rotate(50.200)", () => ribbons(p, 0, 0, [main, second], 1.1));
  });
}

/** In the far hand, or at the far hip. */
export function drawFarTool(p: Pen, look: PersonLook): void {
  const sheath = mix(CLOTH[look.cloth], "#1d1230", 0.55), [x, y] = poseOf(look).far[1], { tier, colors: [main, second] } = look, band = tier === 1 ? GOLD : mix(main, GOLD, 0.2);
  if (look.tool === "edge") p.group("translate(306 404) rotate(156) scale(1.1)", () => { p.shape("M-16 -12L166 -28L174 -9L-16 14Z", sheath, [["M-16 2L180 -15V20H-16Z", "#170e26"], ["M-12 -7L160 -22V-18L-12 -3Z", light(sheath, 0.45), 0.8]], 3.2); p.shape("M146 -27L166 -28L174 -9L150 -7Z", GOLD, [["M144 -16L180 -19V0H144Z", dark(GOLD, 0.4)]], 2.6).shape("M-18 -12L-4 -13L-2 12L-18 14Z", GOLD, [["M-20 1H2V18H-20Z", dark(GOLD, 0.4)]], 2.6); for (const at of [30, 42, 104, 116]) p.line(`M${at} ${(-15 - at * 0.088).toFixed(1)}L${at + 2} ${(11 - at * 0.13).toFixed(1)}`, 5, band); });
  if (look.tool === "katana") p.group("translate(306 402) rotate(158) scale(1.1)", () => p.shape("M-18 -11C60 -14 130 -30 192 -61L201 -45C138 -10 60 12 -18 12Z", sheath, [["M-18 2C64 2 136 -18 204 -50V20H-18Z", "#170e26"], ["M-10 -7C60 -10 126 -24 184 -51L186 -47C126 -19 60 -5 -10 -2Z", light(sheath, 0.45), 0.8]], 3.1).shape("M176 -53L192 -61L201 -45L184 -35Z", GOLD, [], 2.6).line("M14 -12L16 10M26 -13L28 9M96 -23L100 -4M108 -27L112 -7", 5, band).line("M20 9C30 27 24 41 38 53M26 9C40 20 38 34 54 40", 7, INK).line("M20 9C30 27 24 41 38 53", 3.800, main).line("M26 9C40 20 38 34 54 40", 3.800, second));
  if (look.tool === "twin-blades") p.group(`translate(${x} ${y}) rotate(-58) scale(1.08)`, () => drawSword(p, swordOf(look)!));
}

/** What floats beside a weaver: paper seals that wait to be used. */
export function drawSeals(p: Pen, look: PersonLook): void {
  const ring = look.tier === 3 ? HOT.glow : look.colors[0];
  for (const [x, y, r, s] of [[372, 196, 14, 1.15], [422, 304, -10, 1.25], [366, 412, 18, 1.05], [92, 208, -18, 0.95]] as const) p.group(`translate(${x} ${y}) rotate(${r}) scale(${s})`, () => {
    p.add(`<ellipse rx="44" ry="57" fill="${ring}" opacity=".16"/>${look.tier > 1 ? `<ellipse rx="40" ry="53" fill="none" stroke="${ring}" stroke-width="3" stroke-dasharray="14 7" opacity=".8"/>` : ""}`); drawTalisman(p, look);
  });
}
