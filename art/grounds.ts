import { H, Scene, W } from "./brush.ts";
import type { Mood } from "./brush.ts";
import { floor, layers, rings, slabs, vines } from "./floor.ts";
import type { Layers } from "./floor.ts";

// Older than the village, or beyond its borders: the ruin of the first kilns, and one ground for each element that Kagaribi
// does not teach. Fire has the old dojo. Every place has a battlefield in three layers, and a poster for lists and signs.

const RUIN: Mood = { haze: "#e6e8c6", sun: "#fff2c0", shadow: "#3d2f5e" }, BRICK = "#b5694c", FERN = "#5f9a52";
const FALLS: Mood = { haze: "#cfeeee", sun: "#fffbe0", shadow: "#23386e" }, CLIFF = "#74909c", REED = "#6fa55c";
const STORM: Mood = { haze: "#8f86c8", sun: "#e9e4ff", shadow: "#1d1640", lamp: "#cfc4ff" }, SLATE = "#6f6690", BRASS = "#d9a441";
const QUARRY: Mood = { haze: "#f4dcb4", sun: "#fff2c4", shadow: "#4a2f5c" }, STONE = "#cda474", TIMBER = "#8a5a3a";
const PASS: Mood = { haze: "#dff0f4", sun: "#fff6d0", shadow: "#3f4a86" }, MEADOW = "#8fb070", STRIPS = ["#e2542f", "#f2b33d", "#3a8492", "#fff3d8", "#7a5aa8"];

/** Loose bricks, lying as they fell. */
function rubble(s: Scene, x: number, y: number, count: number, size: number, color: string): Scene {
  for (let i = 0; i < count; i++) { const px = x + s.random(-1, 1) * size * 3, py = y + s.random(-0.4, 0.4) * size, a = Math.round(s.random(-28, 28)); s.group(`translate(${Math.round(px)} ${Math.round(py)}) rotate(${a})`, () => s.box(-size / 2, -size * 0.36, size, size * 0.42, i % 3 ? color : s.shade(color, 0.24), 2)); }
  return s;
}
/** Courses of bricks for a wall that is given as an outline. */
function courses(x1: number, x2: number, y1: number, y2: number, tall: number): string {
  let d = "";
  for (let y = y1, r = 0; y < y2; y += tall, r++) { d += `M${x1} ${y}H${x2}v${tall * 0.13}H${x1}Z`; for (let x = x1 + (r % 2) * tall; x < x2; x += tall * 2) d += `M${x} ${y}h${tall * 0.13}v${tall}h${-tall * 0.13}Z`; }
  return d;
}
/** A flash that has just come down. */
const bolt = (s: Scene, d: string, width: number): Scene => { for (const [k, o, c] of [[5, 0.16, "#cfc4ff"], [2.4, 0.4, "#e4dcff"], [1, 1, "#ffffff"]] as const) s.line(d, width * k, c, o); return s; };
/** A tree of timber that lifts blocks. `reach` says how far its arm goes, and to which side. */
function crane(s: Scene, x: number, base: number, h: number, reach: number, load: number): Scene {
  const w = h * 0.035, tip = x + reach, top = base - h;
  s.cast(x, base, h * 0.4).line(`M${x - h * 0.16} ${base}L${x} ${base - h * 0.34}L${x + h * 0.16} ${base}`, w * 1.5, TIMBER).box(x - w, top, w * 2, h, TIMBER, 2.6).line(`M${x - reach * 0.3} ${top + h * 0.1}L${tip} ${top - h * 0.04}`, w * 1.7, TIMBER).line(`M${x} ${base - h * 0.62}L${x + reach * 0.6} ${top + h * 0.03}`, w, s.shade(TIMBER, 0.2)).line(`M${tip} ${top - h * 0.04}V${top + load - h * 0.02}`, 3, "#5c3524");
  const b = h * 0.2;
  return s.box(tip - b * 0.6, top + load, b * 1.2, b, STONE, 3).line(`M${tip - b * 0.6} ${top + load + b * 0.5}h${b * 1.2}M${tip} ${top + load - 8}v${b + 8}`, 3, "#5c3524");
}
/** A bell that was never finished: the mason has cut it out of the block down to its waist. */
function stoneBell(s: Scene, x: number, base: number, h: number): Scene {
  const w = h * 0.42;
  s.cast(x, base, w * 2.6).box(x - w * 1.15, base - h * 0.36, w * 2.3, h * 0.36, STONE, 3.4);
  s.obj(`M${x - w} ${base - h * 0.34}Q${x - w * 0.86} ${base - h * 0.46} ${x - w * 0.8} ${base - h * 0.66}Q${x - w * 0.74} ${base - h} ${x} ${base - h}Q${x + w * 0.74} ${base - h} ${x + w * 0.8} ${base - h * 0.66}Q${x + w * 0.86} ${base - h * 0.46} ${x + w} ${base - h * 0.34}Z`, s.lit(STONE, 0.24), [[`M${x - w * 1.2} ${base}V${base - h}H${x - w * 0.24}Q${x - w * 0.5} ${base - h * 0.6} ${x - w * 0.36} ${base}Z`, s.shade(STONE, 0.3)], [`M${x + w * 0.4} ${base - h}Q${x + w * 0.7} ${base - h * 0.6} ${x + w * 0.62} ${base}H${x + w * 0.78}Q${x + w * 0.8} ${base - h * 0.6} ${x + w * 0.54} ${base - h}Z`, "#fff3d8", 0.6]], 3.4);
  return s.line(`M${x - w * 0.78} ${base - h * 0.62}q${w * 0.78} ${h * 0.06} ${w * 1.56} 0M${x - w * 0.86} ${base - h * 0.48}q${w * 0.86} ${h * 0.06} ${w * 1.72} 0`, h * 0.018, s.shade(STONE, 0.5)).line(`M${x - w * 1.02} ${base - h * 0.2}l${w * 0.3} ${h * 0.05}M${x + w * 0.5} ${base - h * 0.24}l${w * 0.34} ${h * 0.08}`, 3, s.shade(STONE, 0.5));
}
/** The steps that generations of masons have cut into a mountain. */
function terraces(s: Scene, x: number, base: number, w: number, h: number, steps: number, dir: 1 | -1, color: string): Scene {
  for (let i = steps - 1; i >= 0; i--) {
    const t = i / steps, y = base - h * ((i + 1) / steps), l = w * (1 - t * 0.78), edge = x + dir * l, slope = dir * (h / steps) * 0.16;
    s.obj(`M${x} ${y}H${edge}L${edge + slope} ${base}H${x}Z`, color, [[`M${x} ${y}H${edge}l${slope * 0.2} ${(h / steps) * 0.2}H${x}Z`, s.lit(color, 0.55)], [dir > 0 ? `M${edge - w * 0.07} ${y}H${edge + w}V${base}H${edge - w * 0.05}Z` : `M${edge} ${y}H${edge + w * 0.07}L${edge + w * 0.05} ${base}H${edge - w}Z`, dir > 0 ? s.lit(color, 0.24) : s.shade(color, 0.36)], [Array.from({ length: Math.floor(l / 46) }, (_, j) => `M${x + dir * (j * 46 + 20 + (i % 2) * 20)} ${y + 12}h3v${(h / steps) * 0.7}h-3Z`).join(""), s.shade(color, 0.36), 0.6]], 3);
  }
  return s;
}

// ───────────── Battlefields ─────────────

/** Kilns that were cold before Kagaribi had a name. Ferns grow where the fires were. */
function firstKilns(): Layers {
  const [far, s, front] = layers(263, RUIN), EARTH = "#a08c5c";
  far.sky([0, "#6fb2bc"], [0.2, "#cfe4c8"], [0.36, "#fbe6b0"]).glow(1320, 50, 560, "#fff3c4", 0.7).cumulus(320, 130, 420, 96, "#fffaf0", "#bfd2c4").at(0.5).mountain(1060, 320, 720, 240, "#7d8f8c", 0.16).at(0.42).hill(300, 70, "#8fa564", 2);
  far.at(0.36).dome(610, 296, 150, 118, BRICK, 0.24, -0.3).dome(1010, 300, 130, 100, BRICK, 0, 0).chimney(1130, 296, 26, 150, "#b5623f", 0).foliage(520, 286, 60, 32, "#6f9a52").foliage(1190, 290, 74, 36, "#6f9a52").foliage(940, 300, 40, 20, "#8faa52").foliage(60, 262, 110, 60, "#6f9a52").foliage(1540, 266, 110, 60, "#6f9a52").at(0).mist(250, 90, "#f4eccc", 0.7).rect(0, 330, W, H - 330, "#bfae74");
  floor(s, "M-20 322Q360 304 800 318T1640 314", EARTH, "#c4b47c", { streak: "#6b6048", shine: "#e4dca0", tufts: "#6fa552" });
  // What is left of the floor between the kilns
  for (const [x, y, w, h] of [[560, 430, 300, 64], [1010, 520, 340, 84], [330, 690, 420, 110], [1130, 760, 380, 100]] as const) {
    const rows = 6, tall = h / rows, right: string[] = [], left: string[] = [];
    for (let r = 0; r < rows; r++) { const k = Math.sin((Math.PI * (r + 0.6)) / rows) * w * 0.12, a = Math.round(x - k + s.random(-1, 1) * tall * 2), b = Math.round(x + w + k + s.random(-1, 1) * tall * 2), t = Math.round(y + r * tall), u = Math.round(t + tall); right.push(`L${b} ${t}V${u}`); left.unshift(`L${a} ${u}V${t}`); }
    s.obj(`M${left.at(-1)!.split("V")[0]!.slice(1).split(" ")[0]} ${y}${right.join("")}${left.join("")}Z`, s.mix("#b98a64", EARTH, 0.4), [[courses(x - w * 0.3, x + w * 1.3, y, y + h, tall), "#6b5040", 0.34]], 1.2);
  }
  s.dome(300, 348, 360, 292, BRICK, 0.2, -0.5).dome(836, 332, 260, 206, BRICK, 0.56, 0.3).dome(1300, 350, 390, 300, BRICK);
  // The great kiln still wears its iron band. Everything else belongs to the ferns
  s.path("M1150 200Q1300 230 1450 200L1456 214Q1300 246 1144 214Z", "#4a4458", 0.8).foliage(1230, 62, 90, 30, FERN).foliage(1370, 84, 66, 24, FERN).foliage(196, 134, 80, 30, FERN).foliage(420, 160, 50, 22, FERN);
  vines(s, 150, 250, 150, 130, 5, FERN); vines(s, 1390, 1470, 100, 150, 4, FERN);
  s.group("translate(1052 338) rotate(24)", () => s.bell(0, 0, 44, "#7f9a7c")).path("M990 372Q1050 352 1112 372Z", "#8a7a50");
  rubble(s, 560, 356, 9, 26, BRICK); rubble(s, 940, 350, 7, 24, BRICK); rubble(s, 90, 384, 6, 28, BRICK); rubble(s, 1530, 384, 7, 28, BRICK); rubble(s, 640, 612, 3, 22, BRICK); rubble(s, 1470, 660, 3, 26, BRICK); rubble(s, 240, 800, 3, 30, BRICK);
  for (const [x, y, r] of [[110, 366, 70], [496, 358, 58], [700, 346, 44], [1110, 358, 56], [1520, 372, 76]] as const) s.fern(x, y, r, FERN, 7);
  s.scatter(26, [0, 300, W, 880], ["#d8e08a", "#f4eab0", "#8fb85a"], 6).rays(1420, -80, 5, 0.17).frame(0.26);
  const DARK = front.close(BRICK, 0.6), LEAF = front.close(FERN, 0.44);
  front.obj("M-60 236L14 246L40 224L84 262L78 330L112 352L104 470L128 500L118 940H-60Z", DARK, [["M70 224H140V940H70Z", front.lit(DARK, 0.2)], [courses(-60, 140, 210, 940, 30), front.shade(DARK, 0.6), 0.7]], 4).foliage(20, 240, 66, 26, LEAF);
  vines(front, -20, 80, 250, 220, 5, LEAF).fern(96, 516, 90, LEAF, 5, -1.7, -0.2);
  front.branch(1664, 40, -1, 300, LEAF); vines(front, 1400, 1650, 60, 170, 8, LEAF);
  rubble(front, 1500, 912, 5, 60, DARK).fern(1590, 926, 190, LEAF, 7, -2.8, -0.8).fern(1450, 936, 110, LEAF, 6, -2.7, -0.7);
  return [far, s, front];
}

/** Ankle-deep water on flat stone, under the falls. Shinobi of the tide learn to stand here first, and then to fight. */
function stillfootFalls(): Layers {
  const [far, s, front] = layers(269, FALLS), WATER = "#55a9ba";
  far.sky([0, "#5fb8dc"], [0.3, "#d8f2ee"]).glow(1240, 40, 480, "#fffbe0", 0.8).at(0.4).mountain(800, 260, 900, 250, "#7f9fb4", 0.2).at(0.22);
  far.obj("M-20 -20H250L300 40L420 58L470 20L640 44L700 96L760 70H850L900 100L960 60L1120 40L1180 74L1300 20L1360 -20H1620V350H-20Z", CLIFF, [["M-20 -20H200L260 80L230 200L290 350H-20Z", far.shade(CLIFF, 0.3)], ["M470 20L640 44L700 96L690 200L650 350H560L540 180Z", far.shade(CLIFF, 0.26)], ["M960 60L1120 40L1180 74L1160 210L1200 350H1080L1060 200Z", far.lit(CLIFF, 0.3)], ["M1300 20L1360 -20H1620V350H1440L1400 180Z", far.lit(CLIFF, 0.2)], ["M300 40L420 58L470 20L480 34L430 76L300 56ZM700 96L760 70H850L900 100L890 112L850 84H764L706 112Z", "#7fb06a"]], 4);
  far.at(0.06).falls(396, 58, 334, 84).falls(806, 72, 336, 170).falls(1222, 50, 334, 92).at(0.1).foliage(150, 20, 130, 40, "#5f9a6a").foliage(560, 32, 84, 24, "#6fa55c").foliage(1060, 40, 90, 24, "#6fa55c").foliage(1470, 10, 130, 40, "#5f9a6a").at(0);
  for (const [x, w] of [[396, 150], [806, 260], [1222, 160]] as const) far.glow(x, 322, w, "#ffffff", 0.7, 0.42);
  far.mist(250, 110, "#eefcfa", 0.7).rect(0, 330, W, H - 330, "#8fd0d4");
  floor(s, "M-20 318Q400 310 800 316T1640 316", WATER, "#b4e6e4", { streak: "#2f7f9a", shine: "#effffb" });
  // The falls look at themselves
  for (const [x, w] of [[396, 60], [806, 130], [1222, 70]] as const) for (let i = 0; i < 9; i++) { const y = 326 + i * 26, k = 1 - i / 10; s.oval(x + s.random(-10, 10), y, w * (0.5 + i * 0.06), 5 + i * 0.8, "#ffffff", 0.5 * k); }
  // The stone lies just under the surface. Where people stand, it shines through
  s.group("translate(800 640) scale(1 .3)", () => s.oval(0, 0, 620, 620, "#2f7f9a", 0.2).oval(0, -10, 600, 600, "#a4dcd4", 0.26));
  rings(s, 640, 0.3, [[610, 8], [420, 5], [220, 5]], "#effffb", 0.5);
  for (const [x, y, r] of [[118, 470, 46], [1500, 480, 50], [560, 420, 30], [1060, 408, 28], [330, 800, 60], [1240, 820, 66], [900, 860, 40]] as const) s.oval(x, y + r * 0.16, r * 1.4, r * 0.36, "#effffb", 0.6).oval(x, y + r * 0.1, r * 1.16, r * 0.3, "#3f7f94").oval(x + r * 0.06, y, r, r * 0.24, "#a8b8b4").oval(x + r * 0.2, y - r * 0.03, r * 0.6, r * 0.12, "#d4e0d4");
  for (const [x, y, r] of [[250, 350, 44], [320, 362, 24], [620, 338, 30], [990, 340, 34], [1040, 350, 20], [1400, 354, 48], [40, 378, 60], [1570, 382, 62]] as const) s.oval(x, y + 2, r * 1.3, r * 0.2, "#effffb", 0.8).rock(x, y, r, "#7f98a0");
  s.stoneLantern(560, 352, 46, "#a8b8b4", 0.7).stoneLantern(1120, 352, 46, "#a8b8b4", 0.7).reeds(150, 380, 150, 12, REED, 0.05).reeds(1480, 382, 150, 12, REED, -0.05).reeds(700, 340, 70, 7, REED, 0.05).reeds(1310, 350, 90, 8, REED, 0.05);
  for (const [x, y, r] of [[70, 610, 40], [130, 640, 28], [1540, 700, 44], [1470, 730, 30], [700, 830, 36]] as const) s.oval(x, y + 4, r * 1.1, r * 0.3, "#2f7f9a", 0.5).obj(`M${x} ${y}L${x + r} ${y - r * 0.1}A${r} ${r * 0.28} 0 1 1 ${x + r * 0.8} ${y - r * 0.18}Z`, "#6fb06a", [["@-6,5", s.shade("#6fb06a", 0.2)]], 2);
  s.rays(1300, -80, 5, 0.2, "#fffbe0").mist(296, 70, "#eefcfa", 0.5).frame(0.24, "#1f3f7a");
  const LEAF = front.close(REED, 0.5), ROCK = front.close(CLIFF, 0.6), HEAD = front.close("#8a5238", 0.44);
  front.reeds(48, 950, 600, 5, LEAF, -0.02, HEAD).rock(20, 950, 110, ROCK);
  front.foliage(1590, -4, 130, 50, LEAF).foliage(1450, -20, 100, 34, LEAF); vines(front, 1360, 1655, 0, 280, 13, LEAF);
  front.rock(1590, 946, 120, ROCK).reeds(1500, 950, 210, 9, LEAF, -0.12, HEAD);
  for (const [x, y, r] of [[1420, 880, 60], [1500, 906, 44]] as const) front.obj(`M${x} ${y}L${x + r} ${y - r * 0.1}A${r} ${r * 0.28} 0 1 1 ${x + r * 0.8} ${y - r * 0.18}Z`, LEAF, [["@-8,7", front.shade(LEAF, 0.3)]], 3);
  return [far, s, front];
}

/** A bare summit with brass rods, put up to ask the sky for lightning. It answers. */
function stormRods(): Layers {
  const [far, s, front] = layers(271, STORM), DARK = "#3d3468";
  far.sky([0, "#221b46"], [0.18, "#4c4184"], [0.36, "#b0a0d8"]).at(0.44).mountain(260, 330, 560, 230, SLATE, 0.24).mountain(1390, 330, 640, 250, SLATE, 0.24).at(0.24).mountain(860, 340, 560, 200, SLATE, 0.2).at(0);
  far.glow(1010, 130, 300, "#cfc4ff", 0.5);
  for (const [x, y, w, h] of [[210, 110, 640, 130], [760, 70, 560, 110], [1290, 104, 700, 140], [1560, 60, 380, 100], [20, 50, 420, 90]] as const) far.cumulus(x, y, w, h, "#7a6cae", DARK);
  far.mist(250, 100, "#b8aae0", 0.7).rect(0, 330, W, H - 330, SLATE);
  floor(s, "M-20 330L120 316L300 322L520 310L800 316L1060 308L1290 320L1470 314L1640 328", SLATE, "#a096c0", { streak: "#3a3162", shine: "#d4ccf4", stones: "#5f5784" });
  // Brass runs in the rock from every rod to the middle
  slabs(s, 316, [356, 412, 486, 580, 696, 830], 200, 80, 3, "#332a5a", 0.34);
  s.line("M250 356L620 560M540 336L720 520M1060 336L880 520M1350 356L980 560M800 330V500", 8, s.shade(BRASS, 0.4), 0.8).line("M250 354L620 558M540 334L720 518M1060 334L880 518M1350 354L980 558M800 330V498", 3.4, s.lit(BRASS, 0.5), 0.9);
  rings(s, 640, 0.32, [[590, 18], [500, 7], [210, 10]], BRASS, 0.7); rings(s, 636, 0.32, [[590, 5]], "#fff0c4", 0.6);
  s.rod(250, 358, 330, BRASS, 0.6).rod(540, 336, 250, BRASS, 0.5).rod(1060, 336, 250, BRASS, 0.9).rod(1350, 358, 330, BRASS, 0.6);
  // The bell that is only ever rung by the weather
  s.box(712, 150, 14, 186, "#5c4a6a").box(874, 150, 14, 186, "#5c4a6a").box(690, 140, 220, 20, "#5c4a6a").box(704, 120, 192, 12, "#6f5c80").line("M800 160v30", 5).bell(800, 232, 50, "#9a8ab8").cast(800, 340, 260, 16);
  s.line("M250 62Q400 150 540 100M1060 100Q1200 150 1350 62", 3, "#2b2250");
  for (const [x, y] of [[320, 98], [390, 116], [460, 118], [1140, 118], [1210, 116], [1280, 98]] as const) s.obj(`M${x - 8} ${y}h16l3 34h-22Z`, BRASS, [[`M${x - 8} ${y}h6v34h-9Z`, s.shade(BRASS, 0.4)]], 2);
  for (const [x, y, r] of [[60, 380, 50], [128, 390, 28], [1546, 384, 54], [1470, 392, 26], [660, 340, 20]] as const) s.cast(x, y, r * 2).rock(x, y, r, "#5f5784");
  s.frame(0.4, "#120c30");
  const METAL = front.close(BRASS, 0.52), ROCK = front.close(SLATE, 0.56);
  front.box(28, -40, 44, 900, METAL, 4);
  for (const y of [250, 330, 410, 700]) front.obj(`M8 ${y}q42 18 84 0v30q-42 18 -84 0Z`, METAL, [[`M8 ${y}h26v50H8Z`, front.shade(METAL, 0.4)], [`M70 ${y}h12v50H70Z`, front.lit(METAL, 0.5)]], 4);
  front.obj("M-60 812H40L140 850L156 940H-60Z", ROCK, [["M40 812L140 850L156 940H110L90 860Z", front.lit(ROCK, 0.2)]], 4).line("M92 262Q130 330 148 460M92 340Q120 400 130 500", 4, METAL);
  front.line("M1660 50Q1500 170 1320 60", 5, METAL);
  for (const [x, y, k] of [[1384, 96, 0.9], [1450, 116, 1.15], [1520, 116, 1], [1590, 92, 1.2]] as const) front.obj(`M${x - 13 * k} ${y}h${26 * k}l${5 * k} ${64 * k}h${-36 * k}Z`, METAL, [[`M${x - 13 * k} ${y}h${9 * k}v${70 * k}h${-16 * k}Z`, front.shade(METAL, 0.4)], [`M${x + 6 * k} ${y}h${4 * k}l${3 * k} ${64 * k}h${-5 * k}Z`, front.lit(METAL, 0.5)]], 4);
  front.obj("M1360 940L1392 862L1470 846L1520 776L1590 796L1660 740V940Z", ROCK, [["M1392 862L1470 846L1520 776L1590 796L1660 740V766L1594 826L1528 804L1480 872L1400 884Z", front.lit(ROCK, 0.24)]], 4);
  return [far, s, front];
}

/** Every bell tower between the mountains and the sea was cut out of this one. */
function bellQuarry(): Layers {
  const [far, s, front] = layers(277, QUARRY), SAND = "#cc9e68";
  far.sky([0, "#5fa9cc"], [0.22, "#d4e4d4"], [0.36, "#ffe4b4"]).glow(1300, 40, 480, "#fff3c4", 0.8).cumulus(760, 120, 420, 90, "#fffaf0", "#d8c4b8").at(0.4).mountain(800, 320, 700, 210, "#a58474", 0.12).at(0.2);
  terraces(far, -20, 340, 660, 330, 6, 1, STONE); terraces(far, 1620, 340, 640, 340, 6, -1, STONE);
  far.at(0.3); crane(far, 640, 316, 120, 74, 34); far.at(0.24); crane(far, 1000, 318, 140, -84, 40); far.at(0).mist(270, 80, "#fbe8c8", 0.7).rect(0, 330, W, H - 330, "#e4c08c");
  floor(s, "M-20 322Q420 306 800 316T1640 320", SAND, "#e8c692", { streak: "#8a6250", shine: "#fff0c4", stones: "#b58a64" });
  // Ruts of the sledges that carried the blocks away
  for (const [a, b] of [[760, 420], [800, 500], [880, 1090], [920, 1180]] as const) s.path(`M${a} 318L${a + 7} 318L${b + 30} 940H${b - 10}Z`, "#8a6250", 0.2);
  crane(s, 1130, 344, 290, 150, 84); stoneBell(s, 430, 350, 210);
  s.line("M318 352V150M542 352V150", 9, TIMBER).box(300, 176, 262, 13, TIMBER).box(304, 250, 40, 11, TIMBER).box(520, 250, 40, 11, TIMBER).line("M318 340L360 190M542 340L500 190", 5, s.shade(TIMBER, 0.2));
  s.stonework(60, 262, 170, 100, STONE, 46).box(96, 216, 92, 46, STONE).stonework(1400, 268, 190, 98, STONE, 46).box(1440, 222, 84, 46, STONE).box(1530, 244, 46, 26, STONE);
  s.cast(780, 356, 230, 16).box(700, 296, 150, 50, STONE).box(676, 344, 204, 12, TIMBER);
  for (const x of [702, 746, 790, 834]) s.oval(x, 362, 10, 8, "#7a4a30").oval(x, 361, 5, 4, "#c98d55");
  s.crate(1010, 344, 44).barrel(960, 344, 46).box(628, 342, 34, 22, STONE).box(1300, 350, 40, 26, STONE);
  s.group("translate(610 352) rotate(-52)", () => s.box(0, -4, 84, 7, TIMBER, 2).obj("M78 -26Q92 0 78 26L88 24Q104 0 88 -24Z", "#7a7f94", [], 2.4));
  rings(s, 640, 0.32, [[620, 14], [560, 5]], s.shade(SAND, 0.36), 0.42).scatter(26, [200, 340, 1400, 860], ["#fff0c4", "#b58a64"], 5).rays(1500, -80, 4, 0.14).frame(0.24);
  const BLOCK = front.close(STONE, 0.6), WOOD = front.close(TIMBER, 0.6);
  front.box(-60, 640, 196, 300, BLOCK, 4).box(-60, 440, 168, 200, BLOCK, 4).box(-60, 292, 128, 148, BLOCK, 4).line("M-20 372l40 12M10 540l60 -14M40 730l54 20M-10 820l40 -10", 5, front.shade(BLOCK, 0.4)).line("M34 292V440M34 440V640", 5, front.shade(BLOCK, 0.5));
  front.line("M1668 22L1330 70", 30, WOOD).line("M1392 62V170", 6, front.close("#e4c08c", 0.4)).line("M1392 170q0 40 -24 40t-22 -22", 13, front.close("#7a7f94", 0.5)).line("M1500 46V130M1560 38V104", 5, front.close("#e4c08c", 0.4)).box(1490, 104, 90, 74, BLOCK, 4);
  front.box(1500, 806, 170, 140, BLOCK, 4).box(1382, 862, 118, 80, BLOCK, 4).box(1560, 742, 110, 64, BLOCK, 4).line("M1530 850l60 16M1410 890l40 -8", 5, front.shade(BLOCK, 0.4));
  return [far, s, front];
}

/** The highest way out of the country. Travellers tie a strip of cloth to the ropes, and the wind reads it. */
function windPass(): Layers {
  const [far, s, front] = layers(281, PASS), ROCK = "#9a92a0";
  far.sky([0, "#3f92cc"], [0.24, "#b4e0ea"], [0.36, "#fdf0cc"]).glow(1340, 60, 460, "#fff6d0", 0.8).wisp(120, 60, 420).wisp(860, 44, 360, "#ffffff", 0.5).at(0.46).mountain(220, 330, 640, 280, "#7f8cb4", 0.36).mountain(1420, 330, 700, 300, "#7f8cb4", 0.36).at(0.26).mountain(1040, 336, 460, 230, "#8a86a8", 0.3).at(0.12);
  // The other end of the bridge
  far.obj("M700 340L716 262L744 244L752 214L800 206L842 220L856 250L884 268L900 340Z", ROCK, [["M700 340L716 262L744 244L752 214L780 210L770 340Z", far.shade(ROCK, 0.3)]], 3).gate(800, 214, 70, 74, "#3a8492", "#c4492d").pine(728, 256, 60, "#4f8a5a", -1).at(0);
  for (const [x, y, w, h] of [[120, 336, 520, 74], [560, 346, 460, 60], [1020, 344, 520, 66], [1480, 338, 560, 84]] as const) far.cumulus(x, y, w, h, "#ffffff", "#bcd6ea");
  far.rect(0, 340, W, H - 340, "#dcecf2");
  // Rope and planks, over a sea of clouds
  s.path("M768 248H832L872 330H728Z", "#a5764a");
  let planks = "";
  for (let i = 0; i < 9; i++) { const y = 250 + 80 * (i / 9) ** 1.3, w = 32 + 40 * (i / 9) ** 1.3; planks += `M${800 - w} ${y.toFixed(1)}h${(w * 2).toFixed(1)}`; }
  s.line(planks, 3, s.shade("#a5764a", 0.5)).line("M766 214Q740 262 700 238M834 214Q860 262 900 238M768 248L728 330M832 248L872 330", 4, "#6b4a3c").line("M752 246v14M738 252v22M722 250v38M848 246v14M862 252v22M878 250v38", 2.4, "#6b4a3c");
  floor(s, "M-20 320L140 328L300 312L470 322L640 314L728 330H872L980 316L1150 324L1310 312L1480 326L1640 318", MEADOW, "#c4d890", { streak: "#4f7f5e", shine: "#eef4b8", stones: "#a8a0a8", tufts: "#6fa05c" });
  s.path(`M728 330H872Q1080 520 1500 ${H + 20}H-20Q560 520 728 330Z`, "#dccb9c", 0.5);
  for (const x of [700, 900]) s.cast(x, 340, 60).box(x - 10, 196, 20, 146, "#c4492d").box(x - 15, 186, 30, 12, "#3d2838");
  // Poles, and everything that people have asked the wind for
  for (const [x, y, h] of [[330, 350, 300], [1270, 350, 300], [90, 372, 340], [1520, 372, 340]] as const) s.cast(x, y, 70).line(`M${x} ${y}V${y - h}`, 11, "#8a5a3a").oval(x, y - h, 9, 9, "#f2b33d");
  s.streamers(90, 44, 330, 60, 6, 64, STRIPS).streamers(330, 60, 700, 196, 9, 54, STRIPS).streamers(900, 196, 1270, 60, 9, 54, STRIPS).streamers(1270, 60, 1520, 44, 6, 64, STRIPS);
  for (const [x, y, r] of [[200, 356, 44], [262, 366, 24], [1390, 358, 46], [1440, 370, 24], [560, 340, 22], [1060, 342, 24]] as const) s.cast(x, y, r * 2).rock(x, y, r, ROCK);
  for (const [x, y, h, c] of [[40, 384, 60, 22], [440, 352, 40, 18], [1180, 352, 40, 18], [1590, 384, 60, 22], [80, 560, 44, 12], [1500, 590, 48, 12], [300, 850, 60, 14], [1180, 870, 60, 14]] as const) s.blades(x, y, h, c, "#7faa5c", 0.7);
  s.rays(1520, -80, 4, 0.14).frame(0.2, "#33407c");
  const WOOD = front.close(TIMBER, 0.6), dim = STRIPS.map((c) => front.close(c, 0.4));
  front.line("M34 -40V940", 30, WOOD).box(4, 640, 60, 26, front.close("#c4492d", 0.5), 4);
  for (const [y, l, i] of [[214, 104, 0], [282, 118, 1], [356, 96, 2], [430, 110, 4]] as const) front.obj(`M46 ${y}q${l * 0.36} ${-l * 0.2} ${l * 0.7} ${l * 0.06}t${l * 0.42} ${l * 0.02}l${-l * 0.08} ${l * 0.24}q${-l * 0.3} ${l * 0.06} ${-l * 0.5} ${-l * 0.06}t${-l * 0.54} ${l * 0.04}Z`, dim[i]!, [["@0,14", front.shade(dim[i]!, 0.3)]], 3);
  front.streamers(1290, 20, 1680, 60, 6, 110, dim).blades(1560, 940, 230, 26, front.close("#7faa5c", 0.46), 0.5).blades(1420, 940, 130, 20, front.close("#7faa5c", 0.5), 0.6);
  return [far, s, front];
}

export const OTHER_FIELDS: Record<string, () => Layers> = { "first-kilns": firstKilns, "stillfoot-falls": stillfootFalls, "storm-rods": stormRods, "bell-quarry": bellQuarry, "wind-pass": windPass };

// ───────────── Posters ─────────────

function firstKilnsPoster(): Scene {
  const s = new Scene(311, RUIN);
  s.sky([0, "#5fa6b6"], [0.36, "#c4dfc8"], [0.62, "#fbe6b0"]).glow(1380, 120, 800, "#fff3c4", 0.8).cumulus(380, 300, 640, 170, "#fffaf0", "#bfd2c4").cumulus(1180, 220, 420, 110, "#fffaf0", "#bfd2c4").at(0.5).mountain(1080, 640, 900, 360, "#7d8f8c", 0.16).at(0.4).hill(600, 120, "#8fa564", 2);
  s.at(0.34).dome(700, 610, 250, 210, BRICK, 0.26, -0.3).dome(1000, 616, 220, 170, BRICK).chimney(1180, 610, 44, 260, "#b5623f", 0).foliage(560, 590, 110, 60, "#6f9a52").foliage(1290, 590, 130, 70, "#6f9a52").at(0).mist(540, 140, "#f4eccc", 0.7);
  s.path(`M0 660Q400 624 800 650T${W} 640V${H}H0Z`, s.linear([[0, "#c4b47c"], [1, "#7f7048"]])).dabs(-40, 660, W, 890, 90, "#5c5240", 0.3, 90).dabs(-40, 660, W, 860, 50, "#f0e8b0", 0.3, 70);
  s.dome(300, 760, 660, 560, BRICK, 0.24, -0.5).dome(1330, 740, 640, 520, BRICK).path("M1084 470Q1330 516 1576 470L1586 496Q1330 544 1074 496Z", "#4a4458", 0.8);
  s.foliage(100, 300, 150, 56, FERN).foliage(1230, 232, 150, 50, FERN).foliage(1450, 262, 110, 40, FERN); vines(s, 60, 180, 330, 210, 7, FERN); vines(s, 1470, 1580, 270, 230, 6, FERN);
  s.group("translate(830 742) rotate(22)", () => s.bell(0, 0, 92, "#7f9a7c")).path("M700 812Q830 764 960 812Z", "#8a7a50");
  rubble(s, 640, 790, 10, 52, BRICK); rubble(s, 1010, 800, 8, 46, BRICK); rubble(s, 180, 850, 7, 58, BRICK); rubble(s, 1420, 850, 8, 56, BRICK);
  for (const [x, y, r] of [[60, 800, 150], [620, 770, 110], [1040, 760, 100], [1560, 810, 160], [420, 880, 120], [1240, 890, 120]] as const) s.fern(x, y, r, FERN, 8);
  return s.scatter(40, [0, 340, W, 880], ["#d8e08a", "#f4eab0", "#8fb85a"], 8).rays(1500, -60, 6, 0.2).frame(0.34);
}

function stillfootFallsPoster(): Scene {
  const s = new Scene(313, FALLS);
  s.sky([0, "#3fa4d4"], [0.5, "#d8f2ee"]).glow(1300, 80, 700, "#fffbe0", 0.8).cumulus(640, 150, 420, 110, "#ffffff", "#a9cfe4").at(0.4).mountain(820, 480, 1000, 360, "#7f9fb4", 0.24).at(0.16);
  s.obj("M-20 -20H300L380 80L520 110L560 60L700 100L740 190L820 150H930L980 200L1040 130L1200 90L1260 140L1370 50L1420 -20H1620V680H-20Z", CLIFF, [["M-20 -20H240L330 130L290 380L370 680H-20Z", s.shade(CLIFF, 0.3)], ["M560 60L700 100L740 190L730 380L690 680H620L600 330Z", s.shade(CLIFF, 0.26)], ["M1040 130L1200 90L1260 140L1240 400L1290 680H1160L1140 380Z", s.lit(CLIFF, 0.3)], ["M1370 50L1420 -20H1620V680H1500L1460 340Z", s.lit(CLIFF, 0.2)], ["M380 80L520 110L560 60L572 84L526 140L380 108ZM740 190L820 150H930L980 200L966 222L930 178H826L748 218Z", "#7fb06a"]], 5);
  s.at(0.04).falls(460, 112, 660, 130).falls(874, 156, 664, 260).falls(1318, 100, 656, 140).at(0.06).foliage(170, 60, 200, 64, "#5f9a6a").foliage(1130, 90, 120, 36, "#6fa55c").foliage(1520, 40, 190, 64, "#5f9a6a").at(0);
  for (const [x, w] of [[460, 230], [874, 400], [1318, 240]] as const) s.glow(x, 640, w, "#ffffff", 0.75, 0.4);
  s.path(`M0 650Q800 630 ${W} 650V${H}H0Z`, s.linear([[0, "#b4e6e4"], [0.5, "#55a9ba"], [1, "#2f6f94"]])).dabs(-40, 660, W, 890, 90, "#2f7f9a", 0.34, 120).dabs(-40, 660, W, 890, 90, "#effffb", 0.5, 90);
  for (const [x, w] of [[460, 90], [874, 190], [1318, 100]] as const) for (let i = 0; i < 8; i++) s.oval(x + s.random(-14, 14), 670 + i * 26, w * (0.5 + i * 0.07), 7 + i, "#ffffff", 0.5 - i * 0.05);
  for (const [x, y, r] of [[330, 790, 80], [600, 830, 100], [900, 806, 90], [1190, 838, 110]] as const) s.oval(x, y + r * 0.14, r * 1.4, r * 0.34, "#effffb", 0.6).oval(x, y + r * 0.1, r * 1.14, r * 0.28, "#3f7f94").oval(x + r * 0.05, y, r, r * 0.23, "#a8b8b4").oval(x + r * 0.2, y - r * 0.03, r * 0.6, r * 0.12, "#d4e0d4");
  s.rock(80, 800, 130, "#7f98a0").rock(1530, 806, 140, "#7f98a0").rock(1390, 760, 50, "#7f98a0").rock(240, 740, 46, "#7f98a0").stoneLantern(690, 730, 74, "#a8b8b4", 0.8).stoneLantern(1090, 726, 74, "#a8b8b4", 0.8);
  s.reeds(190, 860, 330, 11, REED, 0.05).reeds(1440, 860, 330, 11, REED, -0.05);
  return s.mist(590, 120, "#eefcfa", 0.6).rays(1400, -80, 6, 0.2, "#fffbe0").frame(0.32, "#1f3f7a");
}

function stormRodsPoster(): Scene {
  const s = new Scene(317, STORM), DARK = "#3d3468";
  s.sky([0, "#1b1540"], [0.34, "#4c4184"], [0.62, "#b0a0d8"]).at(0.44).mountain(240, 660, 760, 330, SLATE, 0.24).mountain(1420, 660, 860, 360, SLATE, 0.24).at(0).glow(1050, 300, 560, "#cfc4ff", 0.8);
  bolt(s, "M1080 100L1030 230L1076 244L1000 380L1044 392L966 560M1030 230L950 300M1000 380L1090 460L1070 520", 6);
  for (const [x, y, w, h] of [[260, 230, 900, 210], [820, 130, 760, 170], [1360, 210, 900, 220], [60, 110, 560, 150], [1590, 100, 520, 150]] as const) s.cumulus(x, y, w, h, "#7a6cae", DARK);
  s.mist(520, 160, "#b8aae0", 0.7).obj(`M-20 700L160 668L380 682L640 650L900 662L1180 644L1420 672L1640 656V${H + 20}H-20Z`, SLATE, [["@0,34", s.shade(SLATE, 0.2)], ["@0,120", s.shade(SLATE, 0.4)]], 4).dabs(-40, 690, W, 890, 80, "#2b2250", 0.36, 110).dabs(-40, 690, W, 890, 40, "#d4ccf4", 0.4, 80);
  s.line("M300 760L800 850M520 690L780 830M1120 690L860 830M1340 760L840 850", 9, s.shade(BRASS, 0.4)).line("M300 757L800 847M520 687L780 827M1120 687L860 827M1340 757L840 847", 4, s.lit(BRASS, 0.5));
  s.rod(300, 770, 620, BRASS, 0.7).rod(540, 696, 430, BRASS, 0.6).rod(1110, 692, 430, BRASS, 0.9).rod(1350, 768, 620, BRASS, 0.7);
  s.box(690, 330, 24, 366, "#5c4a6a").box(930, 330, 24, 366, "#5c4a6a").box(654, 310, 336, 34, "#5c4a6a").box(676, 276, 292, 20, "#6f5c80").line("M822 344v44", 8).bell(822, 478, 96, "#9a8ab8");
  for (const [x, y, r] of [[110, 830, 100], [1500, 830, 110], [210, 870, 44], [1390, 880, 50], [660, 740, 34]] as const) s.cast(x, y, r * 2).rock(x, y, r, "#5f5784");
  return s.frame(0.46, "#120c30");
}

function bellQuarryPoster(): Scene {
  const s = new Scene(331, QUARRY);
  s.sky([0, "#4f9fc8"], [0.36, "#d4e4d4"], [0.62, "#ffe4b4"]).glow(1340, 90, 720, "#fff3c4", 0.8).cumulus(780, 300, 620, 160, "#fffaf0", "#d8c4b8").at(0.4).mountain(820, 650, 900, 340, "#a58474", 0.12).at(0.16);
  terraces(s, -20, 690, 720, 560, 6, 1, STONE); terraces(s, 1620, 690, 700, 580, 6, -1, STONE);
  s.at(0.24); crane(s, 660, 660, 230, 130, 70); s.at(0).mist(560, 120, "#fbe8c8", 0.7).path(`M0 680Q500 640 900 664T${W} 672V${H}H0Z`, s.linear([[0, "#e8c692"], [1, "#a5744e"]])).dabs(-40, 690, W, 890, 90, "#7a5648", 0.28, 110).dabs(-40, 690, W, 890, 50, "#fff0c4", 0.4, 90);
  crane(s, 1210, 770, 560, 230, 190); stoneBell(s, 560, 800, 470);
  s.line("M320 810V330M800 810V330", 17, TIMBER).box(286, 380, 548, 24, TIMBER).box(290, 560, 74, 20, TIMBER).box(752, 560, 78, 20, TIMBER).line("M320 780L420 400M800 780L700 400", 9, s.shade(TIMBER, 0.2));
  s.stonework(30, 640, 220, 170, STONE, 74).box(80, 560, 130, 80, STONE).box(1400, 660, 170, 150, STONE).box(1500, 590, 120, 80, STONE);
  s.cast(1030, 838, 330, 26).box(900, 736, 240, 80, STONE).box(864, 812, 320, 18, TIMBER);
  for (const x of [900, 970, 1040, 1110]) s.oval(x, 840, 18, 14, "#7a4a30").oval(x, 838, 9, 7, "#c98d55");
  s.rock(150, 870, 50, STONE).rock(1450, 868, 46, STONE).rock(720, 880, 26, STONE);
  return s.scatter(30, [100, 300, 1500, 880], ["#fff0c4", "#d8b080"], 6).rays(1560, -80, 5, 0.16).frame(0.32);
}

function windPassPoster(): Scene {
  const s = new Scene(337, PASS), ROCK = "#9a92a0";
  s.sky([0, "#2f86c4"], [0.4, "#b4e0ea"], [0.62, "#fdf0cc"]).glow(1400, 110, 700, "#fff6d0", 0.8).wisp(160, 120, 560).wisp(900, 90, 460, "#ffffff", 0.5).at(0.44).mountain(200, 660, 860, 420, "#7f8cb4", 0.36).mountain(1440, 660, 900, 440, "#7f8cb4", 0.36).at(0.24).mountain(1060, 670, 620, 340, "#8a86a8", 0.3).at(0.08);
  s.obj("M660 700L684 500L734 470L748 400L820 384L900 410L926 470L974 500L1000 700Z", ROCK, [["M660 700L684 500L734 470L748 400L790 392L770 700Z", s.shade(ROCK, 0.3)]], 4).gate(822, 402, 130, 140, "#3a8492", "#c4492d").pine(710, 480, 110, "#4f8a5a", -1).at(0);
  for (const [x, y, w, h] of [[160, 700, 760, 130], [600, 720, 640, 100], [1080, 716, 700, 110], [1500, 700, 720, 150]] as const) s.cumulus(x, y, w, h, "#ffffff", "#bcd6ea");
  s.path("M780 470H864L960 740H690Z", "#a5764a");
  let planks = "";
  for (let i = 0; i < 12; i++) { const t = (i / 12) ** 1.4, y = 474 + 262 * t, w = 42 + 92 * t; planks += `M${Math.round(822 - w)} ${Math.round(y)}h${Math.round(w * 2)}`; }
  s.line(planks, 4.4, s.shade("#a5764a", 0.5)).line("M778 408Q730 560 640 520M866 408Q920 560 1010 520M780 470L690 740M864 470L960 740", 6, "#6b4a3c").line("M752 504v50M714 536v110M672 530v200M892 504v50M930 536v110M974 530v200", 3.6, "#6b4a3c");
  s.obj(`M-20 720L200 730L420 700L640 726L690 740H960L1010 724L1240 736L1440 704L1640 724V${H + 20}H-20Z`, MEADOW, [["@0,40", s.shade(MEADOW, 0.12)], ["@0,130", s.shade(MEADOW, 0.3)]], 4).path(`M690 740H960Q1020 820 1160 ${H}H480Q640 820 690 740Z`, "#dccb9c", 0.7).dabs(-40, 740, W, 890, 70, "#4f7f5e", 0.3, 100);
  for (const x of [630, 1020]) s.cast(x, 752, 120).box(x - 20, 440, 40, 316, "#c4492d").box(x - 30, 420, 60, 24, "#3d2838");
  for (const [x, y, h] of [[180, 790, 640], [1450, 790, 640]] as const) s.cast(x, y, 140).line(`M${x} ${y}V${y - h}`, 20, "#8a5a3a").oval(x, y - h, 17, 17, "#f2b33d");
  s.streamers(-60, 90, 180, 160, 3, 130, STRIPS).streamers(180, 160, 630, 440, 6, 120, STRIPS).streamers(1020, 440, 1450, 160, 6, 120, STRIPS).streamers(1450, 160, 1680, 90, 3, 130, STRIPS);
  s.rock(330, 800, 80, ROCK).rock(440, 826, 40, ROCK).rock(1290, 806, 84, ROCK);
  for (const [x, y, h, c] of [[60, 880, 150, 26], [300, 890, 110, 22], [1330, 890, 120, 22], [1560, 880, 160, 28]] as const) s.blades(x, y, h, c, "#7faa5c", 0.7);
  return s.rays(1560, -80, 5, 0.16).frame(0.28, "#33407c");
}

export const OTHER_POSTERS: Record<string, () => Scene> = { "first-kilns": firstKilnsPoster, "stillfoot-falls": stillfootFallsPoster, "storm-rods": stormRodsPoster, "bell-quarry": bellQuarryPoster, "wind-pass": windPassPoster };

// ───────────── Light that lives ─────────────

/** Light on a battlefield that is never quite still. The page makes it flicker, or flash. */
const fire = (seed: number, places: readonly (readonly [x: number, y: number, r: number, color: string, strength: number, squash?: number])[]) => (): Scene => { const s = new Scene(seed, STORM); for (const p of places) s.glow(...p); return s; };
export const LIGHTS: Record<string, () => Scene> = {
  "bandit-camp": fire(341, [[812, 310, 330, "#ffb04a", 0.55], [812, 440, 520, "#ffa04a", 0.3, 0.4]]),
  forge: fire(343, [[800, 270, 380, "#ffb04a", 0.6], [800, 420, 640, "#ff8a3c", 0.32, 0.4]]),
  "kiln-heart": fire(347, [[800, 240, 560, "#ffd27a", 0.5], [40, 330, 340, "#ff9a3c", 0.45], [1560, 330, 340, "#ff9a3c", 0.45]]),
  "storm-rods": () => { const s = new Scene(349, STORM).glow(1010, 130, 520, "#e4dcff", 0.8).glow(980, 300, 700, "#cfc4ff", 0.5, 0.3); return bolt(s, "M1004 40L980 104L1006 112L966 178L990 184L948 262M980 104L940 140M966 178L1010 220", 4); },
};
