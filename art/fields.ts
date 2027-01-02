import { H, W } from "./brush.ts";
import type { Mood } from "./brush.ts";
import { floor, layers, rings, slabs, vines } from "./floor.ts";
import type { Layers } from "./floor.ts";

// The battlefields of the story, each in three layers (see floor.ts).

const DAY: Mood = { haze: "#cfe9ea", sun: "#fff0bd", shadow: "#4b2f72" };
const INSIDE: Mood = { haze: "#e8c79a", sun: "#ffe6ae", shadow: "#3d2150", lamp: "#ffd27a" };

/** A street of Kagaribi, in front of the guard's training hall. */
function street(): Layers {
  const [far, s, front] = layers(211, DAY), PAVE = "#d3c4a8";
  far.sky([0, "#46a8d3"], [0.3, "#c9ebea"]).rect(0, 250, W, H - 250, "#e2cc9f").cumulus(640, 92, 330, 74, "#ffffff", "#a9cfe4").cumulus(1500, 80, 260, 60, "#ffffff", "#a9cfe4");
  // The village climbs the hill behind the hall
  far.at(0.42).mountain(790, 270, 620, 220, "#7d7fa8", 0.3).at(0.3).smoke(786, 34, 20, "#fff6ea", 4, 0.75).at(0.26).woods(196, 20, "#6fa55c").at(0.2);
  far.house(600, 214, 130, { roof: "#c9512f", wall: "#f7e2bd", bays: 3 }).house(816, 210, 110, { roof: "#566089", wall: "#f7e2bd", bays: 3 }).at(0.14).tower(716, 236, 62, 190).house(890, 236, 130, { roof: "#3a8492", wall: "#fbe9c6", bays: 3 }).house(556, 240, 120, { roof: "#566089", wall: "#fbe9c6", bays: 3 }).chimney(846, 190, 18, 90).house(1530, 226, 190, { roof: "#c9512f", wall: "#f7e2bd", bays: 4 });
  far.at(0.08).foliage(648, 262, 74, 40, "#e2622c").foliage(1470, 258, 70, 40, "#7fae4a").foliage(1590, 262, 60, 36, "#f0a030").at(0);
  s.rampart([[520, 238], [980, 238]], 56, "#cdbb9c", "#3a8492").rampart([[1360, 246], [1640, 246]], 60, "#cdbb9c", "#3a8492");
  s.house(230, 262, 620, { roof: "#c9512f", wall: "#f7e2bd", noren: "#2f6f9a", bays: 5, tall: 0.42, lit: 0.3 }).house(1160, 270, 560, { roof: "#3a8492", wall: "#fbe9c6", noren: "#c4392b", bays: 5, tall: 0.44, lit: 0.5, round: true });
  s.lantern(80, 150, 24, "#f0602f").lantern(384, 150, 24, "#f0602f").lantern(1010, 156, 24, "#ffb14a").lantern(1312, 156, 24, "#ffb14a");
  // The pavement, with a kerb that swings round the corner
  const kerb = "M-20 268Q300 262 470 306Q640 352 900 356Q1260 360 1640 392";
  s.path(`M-20 236H1640V392Q1260 360 900 356Q640 352 470 306Q300 262 -20 268Z`, PAVE).nobori(800, 268, 210, "#d8452c").nobori(872, 268, 210, "#4b4a9c");
  let joints = "";
  for (let i = 0; i < 26; i++) { const x = 470 + i * 47, y = 262 + i * 0.6; joints += `M${x} ${y}l${10 + i} ${40 + i * 3}M${x - 20} ${y + 28}l${8 + i} ${24 + i * 2}`; }
  s.line(`${joints}M430 268Q900 280 1640 296M452 288Q900 316 1640 336`, 2.4, s.shade(PAVE, 0.4), 0.7);
  floor(s, kerb, "#d3a466", "#e0b878", { stones: "#a8927c" });
  s.path(`${kerb}v13Q1260 374 900 370Q640 366 470 320Q300 275 -20 281Z`, "#8d7a68").line(kerb, 6, "#f3e8d0").path(`${kerb}v44Q1260 400 900 390Q640 384 470 340Q300 290 -20 294Z`, s.mood.shadow, 0.16);
  // What people left in front of their doors
  s.crate(500, 292, 74).crate(560, 304, 50, "#a56c46").barrel(1450, 330, 66).barrel(1512, 340, 54).crate(1392, 326, 58).pot(930, 300, 34).pot(716, 296, 30, "#c4713c").stoneLantern(640, 318, 34).dummy(1580, 372, 104);
  s.path("M-20 300Q220 318 300 372Q180 420 -20 424Z", s.mood.shadow, 0.13).path("M1640 420Q1420 430 1330 470Q1440 540 1640 548Z", s.mood.shadow, 0.13).scatter(34, [0, 300, W, 880], ["#e2622c", "#f0a030", "#f7c95a"], 6).rays(1660, -80, 4, 0.13).frame(0.2);
  // The corner of a tea house, and a maple that leans over the wall
  front.box(28, -40, 46, H + 80, front.close("#a5482f", 0.6), 4).box(-60, 214, 230, 30, front.close("#8a5230", 0.6), 4).obj("M-60 244H22V470Q0 458 -60 470Z", front.close("#2f6f9a", 0.5)).lantern(128, 322, 34, front.close("#f0602f", 0.34), 0.4).line("M128 244V282", 4);
  front.branch(1660, 60, -1, 340, front.close("#d8552a", 0.4)).barrel(1546, 912, 150, front.close("#a86a3c", 0.6)).crate(1430, 920, 96, front.close("#b9824e", 0.62));
  return [far, s, front];
}

/** The road along the caldera, with a rail against the drop. */
function road(): Layers {
  const [far, s, front] = layers(223, { haze: "#ffe0c0", sun: "#fff0c0", shadow: "#4f3270" });
  far.sky([0, "#6fb0cf"], [0.22, "#cfe0d4"], [0.36, "#ffdcae"]).glow(1400, 60, 560, "#fff3c4", 0.8).cumulus(250, 170, 420, 110, "#fff8ec", "#c9b9c8").cumulus(1190, 130, 300, 80, "#fff8ec", "#c9b9c8");
  far.at(0.5).mountain(420, 330, 620, 230, "#8c7496", 0.24).mountain(1330, 330, 560, 190, "#8c7496", 0.2).at(0.26).mountain(860, 340, 640, 290, "#8a6478", 0.16).at(0.12).smoke(856, 40, 30, "#e9d4cf", 5, 0.8).at(0).mist(260, 90, "#ffe6c8", 0.8).at(0.2).woods(316, 22, "#8f9a62").at(0).rect(0, 340, W, H - 340, "#d9b98c");
  s.obj("M-20 60L70 86L120 150L210 176L250 240L330 262L380 330H-20Z", "#a5785e", [["M-20 60L70 86L92 170L160 200L176 262L250 290L270 340H-20Z", s.shade("#a5785e", 0.34)], ["M70 86L120 150L210 176L176 186L104 160Z", s.lit("#a5785e", 0.5)]], 4).pine(150, 160, 150, "#3f7f5a").foliage(40, 78, 70, 30, "#8f9a52");
  s.obj("M1620 40L1530 84L1500 150L1430 176L1400 240L1320 270L1290 336H1620Z", "#b9876a", [["M1500 150L1430 176L1400 240L1320 270L1290 336L1360 330L1376 280L1440 246L1460 196Z", s.shade("#b9876a", 0.36)]], 4).pine(1452, 176, 150, "#3f7f5a", -1);
  floor(s, "M-20 322Q400 300 820 312T1640 326", "#d6a476", "#ecc596", { stones: "#a5806c", tufts: "#a9a552" });
  s.path(`M590 312Q820 304 1060 314Q1260 480 1640 760V${H + 20}H-20V800Q420 520 590 312Z`, "#f0cf9e", 0.42);
  s.fence(330, 46, "#8a5230", 372, 596, 40).fence(330, 46, "#8a5230", 1052, 1300, 40).torii(824, 330, 250, 220).line("M500 344V236", 10, "#7a4a30").box(446, 238, 112, 34, "#c98d55").box(456, 278, 84, 28, "#c98d55").stoneLantern(1150, 346, 36).stoneLantern(640, 344, 34);
  for (const [x, y, r] of [[60, 372, 44], [118, 384, 24], [1556, 378, 48], [1488, 384, 24]] as const) s.cast(x, y, r * 2).rock(x, y, r, "#a5806c");
  s.scatter(26, [0, 200, W, 880], ["#f4d8c4", "#c9a9a4"], 5).rays(1600, -60, 4, 0.13).frame(0.22);
  // A ledge above the road, with a pine that has grown out of it sideways
  const ROCK = front.close("#a5785e", 0.6), NEEDLES = front.close("#3f7f5a", 0.5);
  front.obj("M-60 200L52 236L70 330L128 392L112 500L146 590L100 690L120 800L84 940H-60Z", ROCK, [["M52 236L70 330L128 392L112 500L146 590L100 690L120 800L84 940H60L82 800L70 690L92 590L70 480L40 380Z", front.lit(ROCK, 0.12)], ["M-60 420L60 470L40 640L-60 700Z", front.shade(ROCK, 0.3)]], 4).foliage(40, 214, 84, 34, NEEDLES).foliage(-6, 184, 70, 34, NEEDLES).grass(104, 396, 34, NEEDLES);
  front.branch(1664, 76, -1, 320, NEEDLES).rock(1540, 930, 130, ROCK).rock(1408, 936, 70, ROCK).blades(1590, 812, 90, 16, front.close("#a9a552", 0.4), -0.3).blades(1440, 880, 70, 12, front.close("#a9a552", 0.4), 0.3);
  return [far, s, front];
}

function wood(): Layers {
  const [far, s, front] = layers(227, { haze: "#d9c4a4", sun: "#ffeebc", shadow: "#3d2550" }), BARK = "#6b4a3c";
  far.sky([0, "#8fa9b4"], [0.36, "#f0d9ac"]).glow(1180, 90, 520, "#fff3c4", 0.75).at(0.7).hill(320, 60, "#a8754e", 2).at(0.62);
  for (let i = 0; i < 7; i++) far.deadTree(70 + i * 244 + far.random(-20, 20), 306, far.random(260, 340), BARK, far.random(-0.06, 0.06));
  far.at(0).mist(200, 120, "#ead7b4", 0.8).rect(0, 330, W, H - 330, "#c99a68");
  s.at(0.26);
  for (const [x, h, l] of [[210, 420, 0.05], [560, 400, -0.05], [1010, 420, 0.04], [1390, 430, -0.05]] as const) s.deadTree(x, 326, h, BARK, l);
  s.at(0);
  floor(s, "M-20 312Q300 298 700 314T1640 306", "#a8754e", "#c99a68", { stones: "#8f7a74", tufts: "#b9a25c" });
  s.at(0.06).ruin(330, 78, "#8a6248", -20, 420).ruin(326, 74, "#8a6248", 1120, 1620).at(0).deadTree(196, 372, 480, BARK, 0.08).deadTree(1480, 368, 500, BARK, -0.09);
  for (const [x, y1, y2, k] of [[316, 120, 176, 15], [400, 170, 210, 11], [1360, 116, 178, 15], [1280, 176, 220, 11]] as const) s.line(`M${x} ${y1}V${y2}`, 2.6).bell(x, y2 - k * 0.3, k, "#b98a3c");
  s.cast(820, 366, 230, 18).obj("M706 352Q700 330 720 324L922 338Q936 350 924 366L720 370Z", BARK, [["M700 352H940V376H700Z", s.shade(BARK, 0.45)], ["M718 324L922 338V344L718 332Z", s.lit(BARK, 0.4)]]).obj("M720 324Q738 330 736 348Q734 366 720 370Q702 366 704 346Q706 328 720 324Z", "#c99a6c", [["@5,5", "#b98558"]]);
  s.stoneLantern(560, 364, 38).stoneLantern(1100, 360, 38);
  s.scatter(60, [0, 320, W, 890], ["#c9803c", "#a85a34", "#d9a75c"], 8).rays(1360, -80, 4, 0.13).frame(0.28);
  // The nearest tree is only a trunk. The next one reaches in from the right with a bell on its lowest twig
  const DARK = front.close(BARK, 0.6);
  front.obj(`M-60 -40H78Q66 240 84 430Q92 600 128 700Q150 760 196 800L118 786L96 ${H + 40}H-60Z`, DARK, [["M54 -60H90V340L70 420Q80 600 128 700L196 800L118 786Q60 640 52 430Z", front.lit(DARK, 0.2)], ["M-60 -40H20Q8 300 30 520L10 900H-60Z", front.shade(DARK, 0.4)]], 4).line("M60 60Q56 200 66 330M36 400Q44 520 70 640M24 140Q18 240 28 340", 4, front.shade(DARK, 0.5)).line("M80 236Q124 214 146 158M112 212Q142 214 164 196", 11, DARK).line("M146 158l12 -40M146 158l-14 -34", 5, DARK);
  front.line("M1660 96Q1540 70 1470 120Q1420 152 1372 146M1540 86Q1500 40 1450 30M1470 120Q1440 180 1448 226", 15, DARK).line("M1372 146l-40 -22M1372 146l-34 22M1450 30l-34 -18M1448 226l-20 30M1448 226l18 34M1420 142l-8 -40", 6, DARK).line("M1520 92V196", 3).bell(1520, 214, 24, front.close("#c98f35", 0.36));
  front.obj(`M1660 742Q1560 770 1500 838Q1440 872 1360 ${H + 10}H1660Z`, DARK, [["M1660 742Q1560 770 1500 838Q1440 872 1360 910Q1480 880 1540 830Q1590 790 1660 780Z", front.lit(DARK, 0.2)]], 4).blades(1430, 900, 90, 14, front.close("#b9a25c", 0.44), -0.3);
  return [far, s, front];
}

/** The floor of the old hall, polished by generations of bare feet. Two of its doors stand open. */
function hall(): Layers {
  const [far, s, front] = layers(229, INSIDE), WOOD = "#8a5230", BOARD = "#c08a4e";
  // The garden behind the hall
  far.sky([0, "#8fd0de"], [0.3, "#e4f2dc"]).rect(0, 250, W, H - 250, "#a9bf6c").at(0.4).mountain(560, 240, 380, 130, "#7d8fa8", 0.2).mountain(1040, 240, 420, 150, "#7d8fa8", 0.2).at(0.24).woods(196, 20, "#7fae4a").at(0.1).rampart([[380, 236], [1220, 236]], 26, "#d9c9a8", "#566089").at(0);
  far.tree(512, 262, 180, "#e2622c").foliage(640, 250, 46, 26, "#5f9a5a").stoneLantern(592, 262, 26, "#b9ad9c", 0).tree(1100, 262, 190, "#f0a030").foliage(970, 254, 50, 28, "#5f9a5a").rock(1030, 266, 20, "#a8a090").rect(0, 262, W, 60, "#8fb060");
  // The wall, with an opening on either side of the scroll
  const paper = s.linear([[0, "#c99a62"], [1, "#e8c48c"]]);
  s.path("M0 0H1600V320H0ZM450 44V250H670V44ZM930 44V250H1150V44Z", paper).shoji(110, 40, 300, 206, true, 5, 3).shoji(1190, 40, 300, 206, true, 5, 3).shoji(420, 40, 84, 206, true, 2, 3).shoji(1096, 40, 84, 206, true, 2, 3);
  for (const x of [440, 920]) s.box(x, 30, 240, 14, "#7a4528", 2.6).box(x, 246, 240, 10, "#7a4528", 2.6).box(x === 440 ? x + 230 : x, 40, 10, 210, "#7a4528", 2.6);
  s.box(-9, 252, W + 18, 50, "#b07a48").line(Array.from({ length: 28 }, (_, i) => `M${i * 60} 256v44`).join(""), 2.4, s.shade("#b07a48", 0.45));
  s.box(706, -10, 188, 312, "#6b3d28", 4).box(736, 14, 128, 240, "#fff3d8", 2.6).line("M826 104A40 40 0 1 0 838 142", 10, "#3a2230").bellMark(800, 134, 18, "#c4392b").box(722, 4, 156, 13, "#4a2a22", 2.2).box(722, 248, 156, 13, "#4a2a22", 2.2);
  for (const x of [70, 430, 690, 910, 1170, 1530]) s.box(x - 15, -10, 30, 322, "#7a4528");
  s.box(-9, -8, W + 18, 26, WOOD).rect(0, 0, W, 100, s.linear([[0, s.mood.shadow, 0.55], [1, s.mood.shadow, 0]]));
  floor(s, "M-20 304H1640", BOARD, "#d9a868", { streak: s.shade(BOARD, 0.16), shine: s.lit(BOARD, 0.7) });
  // Boards run towards the viewer
  let seams = "", ends = "";
  for (let i = -20; i <= 20; i++) { seams += `M${800 + i * 52} 304L${800 + i * 128} ${H}`; const y = 340 + ((i * 67 + 2000) % 540), k = 52 + ((y - 304) / (H - 304)) * 76; ends += `M${Math.round(800 + i * k)} ${y}h${Math.round(k)}`; }
  s.line(seams, 2.6, s.shade(BOARD, 0.6), 0.5).line(ends, 2.6, s.shade(BOARD, 0.6), 0.5).box(-9, 296, W + 18, 14, WOOD);
  // The ring in which the guard has always settled its quarrels
  rings(s, 640, 0.34, [[640, 16], [590, 5]], "#fff0cf", 0.4).bellMark(800, 640, 44, "#a86a34");
  s.box(200, 214, 190, 11, "#5c3426", 2.2).box(200, 288, 190, 11, "#5c3426", 2.2).box(204, 206, 11, 120, "#5c3426", 2.2).box(376, 206, 11, 120, "#5c3426", 2.2);
  for (const [x, c] of [[238, "#c4492d"], [272, "#3a8492"], [306, "#4b4a9c"], [340, "#e2a740"]] as const) s.blade(x, 320, 128, -90, c);
  s.armour(1320, 338, 176, "#3a4a7c").armour(1440, 342, 176, "#8f2f3a").pot(620, 318, 40).pot(980, 318, 40, "#c4713c").lantern(250, 60, 24, "#ffb14a").lantern(1350, 60, 24, "#ffb14a").lantern(566, 54, 20, "#f0602f").lantern(1036, 54, 20, "#f0602f");
  s.sunbeam(1010, 60, 200, 380, 0.2).sunbeam(520, 60, 180, 380, 0.16).frame(0.32);
  // A post of the gallery, a drum beside it, and the hall's own bell on its rope
  const POST = front.close(WOOD, 0.62);
  front.box(18, -40, 62, H + 80, POST, 4).box(-60, 150, 200, 36, POST, 4).box(6, 838, 88, 90, front.close("#4a2a22", 0.6), 4).banner(120, 186, 50, 190, front.close("#c4392b", 0.46), front.close("#ffcf5e", 0.3));
  front.box(1300, 26, 360, 34, POST, 4).line("M1500 60V120", 7).bell(1500, 172, 54, front.close("#c98f35", 0.4)).line("M1500 226q10 40 -4 74", 6, front.close("#d8452c", 0.3));
  front.obj(`M1410 ${H + 40}V836Q1520 806 1660 832V${H + 40}Z`, front.close("#a5482f", 0.56), [[`M1410 836Q1520 806 1660 832V866Q1520 842 1410 868Z`, front.close("#fff0cf", 0.42)]], 4).line(Array.from({ length: 6 }, (_, i) => `M${1430 + i * 40} ${850 - (i > 1 && i < 5 ? 6 : 0)}v22`).join(""), 6, front.close("#4a2a22", 0.5));
  return [far, s, front];
}

function camp(): Layers {
  const [far, s, front] = layers(233, { haze: "#f08a66", sun: "#ffc27a", shadow: "#381a4e" }), POST = "#7a4a3c";
  far.sky([0, "#6e3a72"], [0.2, "#d8606a"], [0.36, "#ffc873"]).sun(560, 170, 62, "#fff0c0").wisp(160, 60, 460, "#ff9a7a", 0.6).wisp(960, 90, 460, "#ffb07a", 0.6).at(0.44).mountain(1160, 320, 860, 250, "#5a3566").mountain(120, 320, 660, 210, "#5a3566").at(0.26).woods(262, 26, "#5a3a5c").at(0).rect(0, 320, W, H - 320, "#a8604c");
  // Stolen timber. In two places somebody has already stolen it back
  s.at(0.08);
  for (let x = -20; x < W + 20; x += 34) { if ((x > 640 && x < 700) || (x > 900 && x < 950)) continue; const h = s.random(86, 118); s.obj(`M${x} 320V${Math.round(320 - h)}l15 -26l15 26V320Z`, POST, [[`M${x} 320V${Math.round(290 - h)}h12V320Z`, s.shade(POST, 0.42)]], 2.4); }
  s.box(-10, 262, 650, 13, "#5c3530").box(700, 262, 200, 13, "#5c3530").box(950, 262, 670, 13, "#5c3530").at(0);
  floor(s, "M-20 312Q500 300 900 312T1640 308", "#a8604c", "#cf8058", { streak: "#5a2f4a", shine: "#ffb070", stones: "#7a4f58" });
  s.tower(1430, 330, 120, 330, "#6b3f34", "#7a3038").tent(250, 344, 300, 210, "#a5503c").tent(1170, 340, 270, 190, "#5f4a72").tent(560, 332, 190, 140, "#8a6a4a").nobori(420, 346, 240, "#3d2340", "#ff9a6a").nobori(1010, 340, 230, "#3d2340", "#ff9a6a");
  s.crate(60, 372, 66).crate(116, 382, 46, "#a56c46").barrel(1546, 380, 62).barrel(1490, 386, 46).line("M770 344l84 -34M770 310l84 34", 11, "#5c3530").fire(812, 340, 58, 0.8);
  s.glow(812, 380, 420, "#ffb04a", 0.3, 0.4).scatter(30, [400, 200, 1300, 700], ["#ffd27a", "#ff9a3c"], 4).frame(0.4, "#2a1240");
  // The nearest tent, and a rope with what the thieves took: bells, every one stuffed with wax
  const CLOTH = front.close("#a5503c", 0.6), WOOD = front.close(POST, 0.6);
  front.obj(`M-60 330L36 300Q58 520 150 760L176 ${H + 40}H-60Z`, CLOTH, [["M36 300Q58 520 150 760L176 920H120Q40 620 14 312Z", front.lit(CLOTH, 0.26)], ["M-60 560Q60 580 104 640L120 690Q60 630 -60 610Z", front.shade(CLOTH, 0.3)]], 4).line("M26 330L66 240M40 330L4 236", 10, WOOD).line("M40 306Q90 330 150 520", 5, front.lit(CLOTH, 0.4));
  front.line("M1660 60Q1500 150 1310 76", 6, WOOD);
  for (const [x, y, r] of [[1380, 128, 20], [1440, 144, 26], [1508, 138, 22], [1572, 124, 28]] as const) front.line(`M${x} ${y - r - 22}v20`, 3.4).bell(x, y + r * 0.2, r, front.close("#c98f35", 0.4));
  front.crate(1562, 914, 130, front.close("#b9824e", 0.62)).crate(1450, 920, 84, front.close("#a56c46", 0.62)).blade(1486, 838, 160, -70, front.close("#c4492d", 0.5));
  return [far, s, front];
}

/** The forge has had no roof since the smith walked out. */
function forge(): Layers {
  const [far, s, front] = layers(239, { haze: "#ffcf96", sun: "#ffe9b0", shadow: "#35204a" }), WALL = "#a56a4c", SLAB = "#8f6458";
  far.sky([0, "#4f5f94"], [0.14, "#c9869a"], [0.34, "#ffd08c"]).glow(320, 200, 420, "#ffe6ae", 0.6).cumulus(230, 130, 380, 90, "#ffe4d0", "#c98f9a").cumulus(1310, 120, 420, 90, "#ffe4d0", "#c98f9a").at(0.4).mountain(300, 300, 520, 190, "#6b4f78", 0.2).mountain(1330, 300, 620, 210, "#6b4f78", 0.2).at(0.2).chimney(1190, 270, 34, 150, "#8a5a5c", 0.5).chimney(420, 270, 28, 120, "#8a5a5c", 0.4).at(0).rect(0, 300, W, H - 300, SLAB);
  // What still stands of the wall. The gaps are where the beams came down
  const wall = "M-20 330V-20H150L176 34L236 58L262 118L330 142L352 196L436 184L470 112L520 96L540 -20H1060L1082 70L1140 92L1166 160L1232 176L1268 214L1330 200L1372 128L1424 112L1452 40L1510 -20H1620V330Z";
  let bricks = "";
  for (let y = 8, r = 0; y < 330; y += 30, r++) { bricks += `M-20 ${y}H${W + 20}v2.4H-20Z`; for (let x = (r % 2) * 40; x < W; x += 80) bricks += `M${x} ${y}h2.4v30h-2.4Z`; }
  s.obj(wall, s.linear([[0, s.shade(WALL, 0.42)], [1, WALL]]), [[bricks, "#5c3440", 0.55], ["@-10,12", WALL, 0.25]], 5);
  s.box(540, -10, 520, 330, "#8a4a3c", 5).box(512, 40, 576, 36, "#a5604a", 4).obj("M640 324V210Q640 110 800 110Q960 110 960 210V324Z", "#3a1a26", [["M640 330V240Q800 180 960 240V330Z", "#b53a20"]], 5).fire(800, 322, 90, 0.9).fire(722, 322, 56, 0).fire(880, 322, 60, 0);
  s.box(1290, 236, 200, 12, "#6b3f34").box(120, 226, 210, 12, "#6b3f34");
  for (let i = 0; i < 3; i++) s.blade(1322 + i * 58, 250, 60, 90, ["#c4492d", "#3a8492", "#d89a3c"][i]!).blade(150 + i * 58, 240, 66, 90, ["#3a8492", "#d89a3c", "#c4492d"][i]!);
  floor(s, "M-20 312H1640", SLAB, "#b9826a", { streak: s.shade(SLAB, 0.3), shine: "#ffbe86", stones: "#6d4a50" });
  slabs(s, 312, [344, 388, 448, 526, 628, 756], 184, 74, 3, "#4a2c3c", 0.38).glow(800, 350, 560, "#ff9a4a", 0.42, 0.5).box(-9, 304, W + 18, 12, "#5c3440");
  // Beams and tiles of the roof, swept to the sides
  s.group("translate(330 344) rotate(-14)", () => s.box(-150, -13, 300, 24, "#6b3f34")).group("translate(1270 340) rotate(11)", () => s.box(-150, -13, 290, 24, "#6b3f34"));
  for (const [x, y, r] of [[250, 352, 18], [212, 360, 12], [1372, 354, 20], [1410, 362, 12]] as const) s.rock(x, y, r, "#8a4a4c");
  s.anvil(1120, 356, 78).anvil(480, 352, 70).barrel(80, 366, 84).barrel(158, 372, 62).crate(1490, 372, 80).crate(1562, 380, 58, "#a56c46");
  s.scatter(44, [480, 60, 1120, 600], ["#ffd27a", "#ff9a3c"], 4).frame(0.4);
  // Tongs and hammers on their post, a hook on its chain, and coal that is still warm
  const WOOD = front.close("#7a4a30", 0.62), IRON = front.close("#7a7f94", 0.56);
  front.box(-60, -40, 114, H + 80, front.close(WALL, 0.66), 4).box(30, 262, 120, 18, WOOD, 4).line("M76 280V430M112 280V400", 9, WOOD).obj("M50 428h54v44h-54Z", IRON, [["M50 428h54v12h-54Z", front.lit(IRON, 0.3)]], 4).line("M104 400q-14 40 6 70M120 400q18 40 -2 70", 8, IRON);
  front.chain(1540, -44, 130, 17, IRON).line("M1540 140v24q0 34 -30 34t-28 -30", 14, IRON).group("translate(1420 40) rotate(-9)", () => front.box(-120, -22, 400, 40, WOOD, 4));
  front.glow(1560, 880, 150, "#ff8a3c", 0.4);
  for (const [x, y, r] of [[1440, 916, 44], [1520, 910, 66], [1602, 900, 84]] as const) front.rock(x, y, r, front.close("#4a3a50", 0.5));
  front.line("M1494 872l22 18l-8 20M1580 846l26 22l-6 26", 5, "#ff8a3c", 0.9);
  return [far, s, front];
}

/** A clearing among old cedars, on the night when the lanterns are lit. */
function valley(): Layers {
  const [far, s, front] = layers(241, { haze: "#6fb0b4", sun: "#ffe0a0", shadow: "#1f1d4e", lamp: "#ffcf73" }), GRASS = "#5f9a62";
  far.sky([0, "#33508a"], [0.2, "#5f97ae"], [0.36, "#d9dca4"]).stars(40, 130).moon(1120, 90, 46).at(0.6).mountain(420, 320, 700, 170, "#4a6a8c").at(0.55).woods(300, 40, "#3f7a6a").at(0.36);
  for (let i = 0; i < 9; i++) far.cedar(100 + i * 180 + far.random(-26, 26), 322, far.random(230, 300), "#3f8a6a");
  // Lanterns that have already been carried up the far slope
  for (let i = 0; i < 12; i++) far.glow(520 + i * 46 + far.random(-14, 14), 286 - Math.sin(i * 0.5) * 26, 13, "#ffcf73", 0.9);
  far.at(0).mist(250, 90, "#bfe0cc", 0.5).rect(0, 330, W, H - 330, "#7fae6a");
  floor(s, "M-20 318Q400 300 800 318T1640 312", GRASS, "#93bf72", { streak: "#2c5f58", shine: "#c4e48c", stones: "#7a8f90", tufts: "#8fcf6a" });
  s.path(`M600 318Q800 310 1000 318Q1240 470 1640 640V${H + 20}H-20V700Q420 480 600 318Z`, "#c9c98c", 0.3);
  s.at(0.08).cedar(60, 372, 480, "#2f7a5e").cedar(210, 350, 420, "#347f60").cedar(1400, 350, 430, "#347f60").cedar(1550, 374, 490, "#2f7a5e").at(0);
  s.lanterns(230, 110, 760, 90, 56, 5, 22, ["#ffb14a", "#f0602f"], 0.8).lanterns(850, 90, 1390, 116, 56, 5, 22, ["#ffb14a", "#f0602f"], 0.8).stoneLantern(430, 362, 46, "#9aa89c", 0.9).stoneLantern(1190, 360, 46, "#9aa89c", 0.9).torii(800, 336, 190, 160);
  for (let i = 0; i < 26; i++) s.glow(s.random(60, 1540), s.random(200, 860), s.random(7, 16), "#fff0a0", 0.9);
  s.mist(290, 90, "#bfe0cc", 0.35).frame(0.34, "#141440");
  // A cedar as old as the valley, and one more lantern
  const BARK = front.close("#6b4232", 0.6), NEEDLES = front.close("#2f7a5e", 0.56);
  front.obj(`M-60 -40H62Q58 300 76 560Q84 700 150 812L104 804L88 ${H + 40}H-60Z`, BARK, [["M40 -60H70V420Q84 700 150 812L104 804Q56 640 44 400Z", front.lit(BARK, 0.2)]], 4).line("M26 40Q22 240 34 420M8 200Q6 420 22 640M50 480Q56 600 78 700", 4, front.shade(BARK, 0.5));
  for (const [y, l] of [[196, 150], [270, 120], [352, 88]] as const) front.obj(`M-60 ${y - 40}Q${l * 0.6} ${y - 34} ${l} ${y + 26}Q${l * 0.7} ${y + 14} ${l * 0.56} ${y + 34}Q${l * 0.4} ${y + 12} ${l * 0.24} ${y + 30}Q8 ${y + 8} -60 ${y + 24}Z`, NEEDLES, [[`M-60 ${y - 40}Q${l * 0.6} ${y - 34} ${l} ${y + 26}Q${l * 0.5} ${y - 14} -60 ${y - 20}Z`, front.lit(NEEDLES, 0.2)]], 3);
  for (const [y, l] of [[30, 260], [104, 200], [186, 130]] as const) front.obj(`M1660 ${y - 50}Q${1640 - l * 0.6} ${y - 40} ${1640 - l} ${y + 30}Q${1640 - l * 0.76} ${y + 14} ${1640 - l * 0.62} ${y + 40}Q${1640 - l * 0.46} ${y + 14} ${1640 - l * 0.3} ${y + 38}Q1612 ${y + 14} 1660 ${y + 30}Z`, NEEDLES, [[`M1660 ${y - 50}Q${1640 - l * 0.6} ${y - 40} ${1640 - l} ${y + 30}Q${1640 - l * 0.5} ${y - 16} 1660 ${y - 24}Z`, front.lit(NEEDLES, 0.2)]], 3);
  front.line("M1452 70V150", 4).lantern(1452, 196, 34, front.close("#f0602f", 0.22), 0.6);
  front.fern(1560, 916, 190, front.close("#4f9a5e", 0.5), 7, -2.8, -0.9).fern(1450, 930, 120, front.close("#4f9a5e", 0.42), 6, -2.6, -0.6);
  return [far, s, front];
}

function temple(): Layers {
  const [far, s, front] = layers(251, { haze: "#5fa9a4", sun: "#f4ffd0", shadow: "#1c2250", lamp: "#c9a0ff" }), STONE = "#8fb3a4";
  far.sky([0, "#2f6472"], [0.36, "#a4d8b6"]).glow(1000, 60, 560, "#eaffd0", 0.6).at(0.5);
  for (const x of [250, 420, 560, 1040, 1180, 1350]) far.box(x - 20, -10, 40, 330, "#5f8a88").box(x - 32, 20, 64, 18, "#5f8a88");
  // The guardian of stone. Only its hands and the silent bell can be seen from here
  far.at(0.26).obj("M590 330Q580 130 700 60Q740 10 800 6Q860 10 900 60Q1020 130 1010 330Z", "#6a9a90", [["M580 330V0H740Q690 160 750 330Z", far.shade("#6a9a90", 0.36)], ["M890 50Q1000 130 960 330H1020V40Z", far.lit("#6a9a90", 0.4)]], 5).at(0.14).bell(800, 204, 78, "#7a8a6a").at(0).mist(210, 120, "#c4ecd4", 0.4).rect(0, 318, W, H - 318, "#7aa69a");
  s.at(0.06);
  for (const x of [170, 430, 1170, 1450]) s.box(x - 36, -10, 72, 330, "#7fa396", 4).box(x - 52, 296, 104, 32, "#7fa396").foliage(x - 14, 30, 60, 22, "#5f9a5a");
  s.at(0);
  floor(s, "M-20 318H1640", "#6f9a92", "#a4c9b4", { streak: "#33596a", shine: "#d4efc8", tufts: "#7fb86a" });
  slabs(s, 318, [352, 400, 464, 548, 656, 790], 206, 84, 3.4, "#2c4f5c", 0.4).steps(800, 288, 344, 330, 420, 3, STONE).stoneLantern(600, 356, 48, "#8faea2", 0.9).stoneLantern(1000, 356, 48, "#8faea2", 0.9);
  rings(s, 640, 0.3, [[560, 6], [500, 16], [170, 6]], "#c4a4ff", 0.5);
  s.rock(56, 376, 40, "#7fa396").rock(1550, 380, 46, "#7fa396").rock(1290, 360, 24, "#7fa396").foliage(20, 366, 70, 28, "#4f8a5a").foliage(1590, 366, 70, 28, "#4f8a5a");
  for (let i = 0; i < 20; i++) s.glow(s.random(200, 1400), s.random(180, 840), s.random(7, 16), "#e0c4ff", 0.9);
  s.rays(1130, -80, 5, 0.2, "#f4ffd0").frame(0.4, "#101638");
  // A broken pillar, and what has grown down through the roof
  const DARK = front.close(STONE, 0.66), LEAF = front.close("#4f8a5a", 0.5);
  front.obj(`M-60 268L22 250L48 276L84 244L104 262V${H + 40}H-60Z`, DARK, [["M76 240H110V940H76Z", front.lit(DARK, 0.18)], ["M-60 240H14V940H-60Z", front.shade(DARK, 0.36)], ["M36 290h12V940H36Z", front.shade(DARK, 0.24)]], 4).box(-60, 748, 190, 40, DARK, 4).foliage(52, 262, 74, 30, LEAF).foliage(-6, 252, 50, 34, LEAF);
  vines(front, -10, 100, 270, 260, 6, LEAF);
  vines(front, 1330, 1660, -40, 310, 13, LEAF).foliage(1600, 6, 110, 44, LEAF).foliage(1440, -8, 110, 36, LEAF);
  front.obj("M1400 920L1430 838L1540 812L1660 834V940Z", DARK, [["M1430 838L1540 812L1660 834V852L1540 834L1440 860Z", front.lit(DARK, 0.22)]], 4).fern(1452, 906, 120, LEAF, 6, -2.8, -1).foliage(1610, 830, 60, 22, LEAF);
  return [far, s, front];
}

function kiln(): Layers {
  const [far, s, front] = layers(257, { haze: "#d8482a", sun: "#ffc46a", shadow: "#2c0f3a", lamp: "#ffb04a" }), BLACK = "#5f3c50";
  far.sky([0, "#5a1a38"], [0.2, "#b53a2c"], [0.38, "#ffb04a"]).glow(800, 220, 560, "#ffcf6a", 0.7).at(0.24);
  far.obj(`M-20 -20H${W + 20}V340H1500L1440 230L1300 150L1130 60H470L300 160L160 220L90 340H-20Z`, "#7a2f3c", [["@-20,-40", far.shade("#7a2f3c", 0.4)]], 5).at(0.06);
  far.obj("M520 340V190Q520 -10 800 -20Q1080 -10 1080 190V340Z", "#a5503c", [["M520 340V0H640Q580 130 610 340Z", far.shade("#a5503c", 0.4)], ["M1010 20Q1070 130 1040 340H1090V0Z", far.lit("#a5503c", 0.45)]], 6).at(0);
  far.obj("M610 340V200Q610 70 800 70Q990 70 990 200V340Z", "#ff8a3c", [["M610 340V214Q800 120 990 214V340Z", "#ffb64a"], ["M670 340V260Q800 190 930 260V340Z", "#ffe59a"]], 6).glow(800, 250, 420, "#fff0b0", 0.6);
  for (const [x, w] of [[220, 44], [1380, 50]] as const) far.stream([[x, -10], [x - 6, 160], [x + 6, 340]], w, w * 1.4, "#ff7a2d", "#ffe59a").glow(x, 320, 160, "#ffb04a", 0.6);
  far.rect(0, 316, W, H - 316, far.linear([[0, "#ffb04a"], [0.4, "#f2602a"], [1, "#a52a2a"]])).wisp(20, 350, 220, "#ffe59a", 0.8).wisp(1330, 352, 240, "#ffe59a", 0.8).wisp(-40, 620, 120, "#ffd27a", 0.8);
  // A great platform of black stone, afloat in the fire
  s.path(`M70 470Q130 366 460 340Q800 322 1140 340Q1470 366 1530 470L1600 ${H + 20}H0Z`, s.shade(BLACK, 0.5)).group("translate(0 -12)", () => floor(s, "M70 470Q130 366 460 340Q800 322 1140 340Q1470 366 1530 470L1590 920H10L70 470", BLACK, "#8a5a62", { streak: "#3a1c34", shine: "#ff9a5a" }));
  s.line("M70 458Q130 354 460 328Q800 310 1140 328Q1470 354 1530 458", 7, "#ff9a4a", 0.9);
  rings(s, 630, 0.32, [[600, 8], [540, 18], [200, 8]], "#ff9a4a", 0.75).line("M330 520l70 44l-34 60l96 66M1290 500l-60 60l48 46l-80 80M840 420l-22 46l46 34M600 780l60 -30l40 50M1130 800l-60 -34", 5, "#ff9a4a", 0.85);
  for (const [x, l, r] of [[400, 90, 40], [560, 30, 28], [1040, 34, 30], [1210, 96, 42]] as const) s.chain(x, -10, l, 11, "#8a7a90").bell(x, l + r, r, "#b5702f");
  for (const [x, y, r] of [[40, 420, 60], [1566, 426, 64], [150, 390, 30], [1450, 392, 32], [690, 408, 9], [968, 584, 13], [560, 690, 12], [1120, 812, 24], [420, 838, 26], [462, 850, 15]] as const) s.rock(x, y, r, r > 28 ? "#6a3a4c" : "#4a2c40");
  s.scatter(60, [80, 60, 1520, 860], ["#ffe59a", "#ffb04a", "#ff7a2d"], 5).frame(0.4, "#1f0a2c");
  // Black teeth of rock, lit from below, and the last bell of the ring
  const TOOTH = front.close("#6a3a4c", 0.62);
  front.glow(20, 780, 240, "#ff7a2d", 0.4).obj(`M-60 214L18 300L34 420L78 520L70 610L124 720L150 ${H + 40}H-60Z`, TOOTH, [[`M18 300L34 420L78 520L70 610L124 720L150 920H110L84 740L44 620L46 530L16 430Z`, front.mix("#ff8a3c", TOOTH, 0.62)]], 4).line("M30 640l24 40l-14 44l30 50", 5, "#ff8a3c", 0.9);
  front.chain(1500, -44, 96, 16, front.close("#8a7a90", 0.6)).bell(1500, 156, 58, front.close("#b5702f", 0.5)).obj("M1660 -60V210L1606 150L1590 60L1556 -60Z", TOOTH, [], 4);
  front.glow(1560, 900, 220, "#ff7a2d", 0.4).obj(`M1360 ${H + 40}L1400 846L1452 822L1490 764L1548 790L1590 736L1660 760V${H + 40}Z`, TOOTH, [[`M1400 846L1452 822L1490 764L1548 790L1590 736L1660 760V784L1594 764L1552 820L1494 796L1460 846L1404 868Z`, front.mix("#ff8a3c", TOOTH, 0.62)]], 4);
  return [far, s, front];
}

/** One for every place of the story where fights happen. The names are the ids of the places. */
export const STORY_FIELDS: Record<string, () => Layers> = {
  "training-yard": street, "ash-road": road, "withered-wood": wood, "old-dojo": hall, "bandit-camp": camp, forge, "lantern-valley": valley, "old-temple": temple, "kiln-heart": kiln,
};
