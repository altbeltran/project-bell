import { H, Scene, W } from "./brush.ts";
import type { Mood } from "./brush.ts";
import { STORY_FIELDS } from "./fields.ts";
import { LIGHTS, OTHER_FIELDS, OTHER_POSTERS } from "./grounds.ts";
import { ARENA, BRIDGES, CANAL, KILNS, ROADS, SQUARES } from "../apps/web/src/art/kagaribi.ts";
import { Ground } from "./ground.ts";

// Every place in the game. One sunlit world: the sun stands at the upper right, shadows are violet and fall to the left.
// The village and the main menu are painted in layers, so that they can move against each other.

const DAY: Mood = { haze: "#cfe9ea", sun: "#fff0bd", shadow: "#4b2f72" };
const GOLDEN: Mood = { haze: "#ffdcae", sun: "#ffeab0", shadow: "#5a2d6a" };
const MAPLE = "#e2622c", AMBER = "#f0a030", LEAF = "#7fae4a", PINE = "#3f7f5a", TEAL = "#3a8492", RUST = "#c9512f", SLATE = "#566089", PATH = "#e4cfa6";

/** The country behind Kagaribi, seen from a hill in front of the gate. */
function villageSky(): Scene {
  const s = new Scene(11, DAY);
  s.sky([0, "#1f86c8"], [0.1, "#5fbfe4"], [0.19, "#c9ecea"], [0.26, "#ffe9b8"]).glow(1500, -20, 860, "#fff3c4", 0.8);
  s.at(0.55).mountain(330, 250, 620, 150, "#6f8fb4").mountain(1500, 250, 700, 170, "#6f8fb4").mountain(640, 256, 420, 96, "#7f9fc0").at(0.26).mountain(1250, 262, 620, 216, "#7d7fa8", 0.34).at(0.1).smoke(1244, 40, 24, "#fff6ea", 3, 0.75);
  s.at(0.3).woods(208, 22, "#5f9a72").at(0.16).woods(230, 28, "#6fa55c").at(0.05).woods(258, 32, "#7fae4a");
  return s.at(0).path(`M0 280H${W}V${H}H0Z`, "#a3bb5c");
}

/** Clouds that drift along on their own. */
const villageClouds = (): Scene => new Scene(12, DAY).cumulus(300, 150, 420, 92, "#ffffff", "#a9cfe4").cumulus(1420, 132, 380, 84, "#ffffff", "#a9cfe4").wisp(640, 52, 300).wisp(1130, 70, 220, "#ffffff", 0.5);

/** The wall in front, the way out for the water, and the gate. */
function frontWall(s: Ground): Ground {
  s.rampart([[-20, 880], [220, 852], [520, 836], [800, 832], [936, 836]], 46, "#cfc0a6", TEAL).rampart([[936, 836], [1010, 838]], 46, "#cfc0a6", TEAL).rampart([[1270, 838], [1440, 826], [1620, 806]], 46, "#cfc0a6", TEAL);
  s.path(`M-20 880L220 852L520 836L800 832L1012 838H1262L1440 826L1620 806V${H + 10}H-20Z`, s.linear([[0.9, "#a3b85a"], [1, "#7f924a"]])).path(`M1068 838H1222Q1258 870 1308 ${H + 10}H988Q1038 870 1068 838Z`, "#e0c48e");
  s.canal(CANAL.slice(-2)).culvert(972, 850, 56, 30);
  s.building(1030, 838, { turn: 0, wall: "#d8cbb4", wood: "#9a8f80", lit: 0, shut: true, storeys: [{ w: 62, d: 64, h: 78, roof: TEAL, rise: 20, eave: 9 }] }).building(1260, 838, { turn: 0, wall: "#d8cbb4", wood: "#9a8f80", lit: 0, shut: true, storeys: [{ w: 62, d: 64, h: 78, roof: TEAL, rise: 20, eave: 9 }] });
  s.gate(1145, 842, 150, 146, RUST);
  s.meadow(420, 884, 360, 30, "#8fb14c", ["#fff6e0", "#f7c95a"]).meadow(1430, 872, 260, 30, "#8fb14c", ["#fff6e0", "#f08aa0"]);
  return s;
}
/** The same wall once more, for laying it over people: whoever leaves the village goes behind the gate. Its shadows lie on the ground already. */
function villageWall(): Scene {
  const s = new Ground(31, DAY);
  s.shadowOf = s.cast = () => s;
  return frontWall(s);
}

/** Kagaribi, village of kilns, inside its walls. Where everything stands is written in kagaribi.ts. */
function village(): Scene {
  const s = new Ground(29, DAY), WALL = "#fbe9c6", GRASS = "#a9c25a", LAWN = "#8fb14c", STONE = "#dccdb2", CHERRY = "#f4a3b8";
  const things: [number, () => unknown][] = [], put = (y: number, draw: () => unknown) => things.push([y, draw]);
  /** From the back to the front, so that what is nearer hides what is further away. */
  const paint = () => { for (const [, draw] of things.splice(0).sort((a, b) => a[0] - b[0])) draw(); };

  // The hill behind the walls, and the falls that feed the canal
  s.at(0.2).cumulus(1040, 268, 620, 104, "#8fc06a", "#4c8f68").at(0.12).cumulus(900, 268, 300, 66, "#9cc765", "#4f8f5c").cumulus(1190, 268, 280, 60, "#9cc765", "#4f8f5c");
  s.at(0.1).cedar(950, 224, 74, PINE).cedar(984, 212, 60, PINE).cedar(1096, 214, 70, PINE).cedar(1134, 226, 58, PINE);
  s.at(0.08).obj("M986 268L998 196L1012 172L1026 164H1042L1056 176L1066 204L1078 268Z", "#a8a0ac", [["M986 268L998 196L1012 172L1020 200L1010 268Z", s.shade("#a8a0ac", 0.4)], ["M1050 164L1062 200L1060 268H1090V164Z", s.lit("#a8a0ac", 0.4)]]).falls(1033, 166, 256, 30);
  s.at(0.12).rampart([[-20, 356], [150, 306], [380, 272], [640, 254], [900, 250], [1170, 256], [1410, 278], [1620, 318]], 40, "#cfc0a6", TEAL);
  s.at(0).path(`M-20 356L150 306L380 272L640 254L900 250L1170 256L1410 278L1620 318V${H}H-20Z`, s.linear([[0.28, "#b9cf74"], [0.5, GRASS], [1, "#94a94a"]]));
  s.culvert(1030, 254, 34, 26);
  for (const [x, y, w, h, bloom] of [[120, 430, 300, 90, 0], [430, 400, 190, 60, 1], [760, 330, 200, 40, 0], [1290, 428, 220, 40, 0], [430, 560, 120, 70, 0], [1500, 560, 240, 80, 0], [90, 740, 260, 90, 1], [574, 780, 200, 40, 1], [1260, 740, 180, 50, 1], [1140, 560, 60, 130, 1], [1390, 712, 260, 40, 0], [826, 460, 380, 60, 1], [600, 560, 60, 80, 1], [1060, 470, 60, 60, 0]] as const) s.meadow(x, y, w, h, LAWN, bloom ? ["#fff6e0", "#f7c95a", "#f08aa0"] : []);

  // Roads and squares, then the water, then the bridges
  s.roads(ROADS, PATH);
  for (const q of SQUARES) s.plaza(q.x, q.y, q.rx, q.ry, STONE, "mark" in q ? q.mark : "");
  s.canal(CANAL).lotus(1062, 654, 9).lotus(1078, 470, 7, 3).lotus(1004, 786, 10);
  const [upper, lower] = BRIDGES;
  s.at(0.04).bridge(upper.x, upper.y, upper.w, upper.rise).at(0);

  // The upper town
  for (const [x, y, roof, turn, size, floors] of [[52, 386, TEAL, 12, 1, 1], [160, 352, RUST, -10, 0.96, 2], [282, 332, SLATE, 8, 0.96, 1], [396, 318, RUST, 14, 0.94, 2], [500, 334, AMBER, -8, 0.86, 1], [762, 296, TEAL, -8, 0.86, 1], [1352, 322, AMBER, -14, 0.86, 1], [1566, 362, RUST, -16, 1, 2]] as const) put(y, () => s.at(0.08).hut(x, y, roof, turn, size, floors).at(0));
  for (const [x, y, w, h, c] of [[106, 390, 30, 22, MAPLE], [222, 368, 32, 24, AMBER], [338, 350, 28, 20, LEAF], [448, 356, 30, 22, MAPLE], [716, 322, 28, 22, LEAF], [972, 312, 24, 18, LEAF], [1090, 318, 26, 18, AMBER], [1330, 344, 30, 22, MAPLE], [1592, 424, 40, 28, LEAF]] as const) put(y + 10, () => s.at(0.06).foliage(x, y, w, h, c).at(0));
  put(395, () => s.tree(462, 414, 88, CHERRY)); put(452, () => s.tree(528, 452, 104, AMBER)); put(430, () => s.lamp(566, 440, 44)); put(431, () => s.lamp(714, 410, 42));
  put(400, () => s.washing(96, 424, 168, 414, 34, ["#fff6e0", "#3f6f9a", "#f7c95a", "#fff6e0"]));
  // Jutsu Academy: a round tower of learning
  put(400, () => s.building(638, 364, { size: 1.12, wall: "#f7ecd6", lit: 0.7, noren: "#4b4a9c", footing: 10, storeys: [{ r: 82, h: 42, roof: TEAL, rise: 22 }, { r: 60, h: 30, roof: TEAL, rise: 19 }, { r: 40, h: 26, roof: TEAL, rise: 44, eave: 13 }] }));
  put(424, () => s.nobori(560, 424, 74, "#4b4a9c").nobori(702, 424, 74, "#4b4a9c"));
  // The market: a shop with its shutters down, stalls, and lanterns over the square
  put(380, () => s.building(878, 344, { size: 1.12, turn: -7, wall: "#f3dcae", noren: "#c4492d", lit: 0, shut: true, lanterns: 5, storeys: [{ w: 150, d: 84, h: 40, roof: AMBER, rise: 13 }, { w: 100, d: 56, h: 24, roof: AMBER, rise: 34 }] }).pot(878, 224, 44, "#3f8f97"));
  put(386, () => s.stall(772, 384, 60, "#3a8492", ["#d8452c", "#f2b33d", "#7fae4a"]).stall(986, 384, 60, "#d8452c", ["#f2b33d", "#fff1d2", "#c4492d"]));
  put(388, () => s.crate(816, 390, 17).barrel(1024, 388, 15).crate(938, 388, 15));
  // The elder's hall, on its terrace, with the great bell
  put(402, () => {
    s.rampart([[1086, 394], [1176, 404], [1336, 380]], 24, "#d8cbb4", "#b9ad9c").path("M1086 372L1176 383L1336 359L1282 310L1130 316Z", "#e3d3b6");
    s.building(1184, 360, { size: 1.06, turn: -9, wall: "#f9e3c0", wood: "#8a3a30", noren: "#d8452c", lit: 0.8, footing: 9, lanterns: 5, storeys: [{ w: 152, d: 92, h: 38, roof: SLATE, rise: 17 }, { w: 98, d: 58, h: 24, roof: SLATE, rise: 40 }] }).belfry(1304, 374, 54, RUST);
    s.steps(1160, 382, 408, 34, 42, 4, "#e3d3b6").pine(1098, 384, 66);
  });
  // The clan house is not finished
  put(440, () => s.building(1452, 398, { size: 1.06, turn: -14, wall: "#e6cfa4", lit: 0, shut: true, storeys: [{ w: 170, d: 100, h: 42, roof: PINE, rise: 17 }, { w: 112, d: 64, h: 26, roof: PINE, rise: 38 }] }).scaffold(1512, 418, 112, 138));
  put(448, () => s.crate(1372, 442, 24).crate(1396, 448, 18).firewood(1330, 442, 34, 3));

  // Mission Hall, the largest roof in the village
  put(500, () => s.hut(66, 476, SLATE, 10, 0.94).tree(140, 520, 110, LEAF)); put(560, () => s.tree(44, 590, 150, MAPLE));
  put(620, () => s.building(330, 556, { size: 1.12, turn: 11, wall: WALL, noren: "#d8452c", lit: 0.75, footing: 12, ridge: 0.62, lanterns: 8, storeys: [{ w: 268, d: 156, h: 54, roof: RUST, rise: 24, eave: 18, lift: 11 }, { w: 190, d: 108, h: 38, roof: RUST, rise: 21, eave: 17, lift: 10 }, { w: 120, d: 68, h: 28, roof: RUST, rise: 50, eave: 16, lift: 9 }] }).dormer(306, 544, 120, "#8f2f24"));
  put(660, () => s.nobori(178, 652, 118, "#d8452c").nobori(462, 652, 124, "#d8452c").stoneLantern(244, 650, 20).stoneLantern(404, 644, 20));
  put(640, () => s.torii(76, 660, 84, 76).stoneLantern(24, 668, 18).stoneLantern(130, 664, 18).foliage(20, 630, 34, 26, PINE));

  // The arena, with what one needs before a fight
  put(480, () => s.pine(592, 536, 66).foliage(610, 516, 20, 14, LEAF)); put(500, () => s.willow(1040, 508, 92).foliage(1010, 474, 24, 16, LEAF));
  put(690, () => s.arena(ARENA.x, ARENA.y, ARENA.r, RUST, "#d8452c", false));
  put(700, () => s.lamp(596, 634, 50).dummy(1006, 684, 40).dummy(1034, 668, 36).target(664, 690, 13).barrel(640, 676, 16));
  put(610, () => s.willow(1138, 616, 80)); put(486, () => s.lamp(1216, 494, 48)); put(692, () => s.lamp(1192, 700, 54)); put(500, () => s.well(1138, 500, 15, RUST));
  // The forge and its climbing kilns
  put(500, () => s.hut(1552, 512, TEAL, -12, 1).tree(1468, 512, 92, AMBER));
  put(640, () => s.building(1326, 580, { size: 1.12, turn: -13, wall: "#d9b48c", wood: "#5c3a30", noren: "#4b4a9c", lit: 0.9, lanterns: 5, storeys: [{ w: 168, d: 110, h: 46, roof: SLATE, rise: 58, eave: 16 }] }).chimney(1280, 520, 28, 86, "#b5623f", 0).anvil(1344, 474, 44));
  put(645, () => s.climbingKiln(KILNS.x, KILNS.y, KILNS.count, KILNS.dx, KILNS.dy, KILNS.size).chimney(1604, 512, 24, 74, "#b5623f", 0));
  put(670, () => s.potRack(1452, 660, 56, ["#3f8f97", "#c4492d", "#e2a740", "#7fae4a", "#3f8f97", "#c4492d"]).firewood(1530, 654, 52, 4).barrel(1246, 640, 24).cart(1366, 662, 24, ["#6d7492", "#8a8fa8", "#6d7492"]));

  // Hunting lodge: thatch, hides, and antlers over the door
  put(745, () => s.building(500, 736, { size: 1.1, turn: 13, wall: "#c98f5c", wood: "#4f3026", noren: "#5f8a4a", lit: 0.8, crest: "#fff1d2", storeys: [{ w: 150, d: 96, h: 40, roof: "#a87440", rise: 62, eave: 17, lift: 3 }] }).chimney(456, 676, 16, 34, "#9a8f80", 0).trophy(488, 686, 25));
  put(776, () => s.hide(606, 780, 40, "#d9a45c").hide(644, 786, 38, "#b9824e").firewood(398, 790, 44, 3));
  // Your own house, with a garden
  put(752, () => s.building(222, 748, { size: 1.12, turn: -10, wall: "#fff3dc", noren: "#3a8492", lit: 0.9, lanterns: 3, storeys: [{ w: 132, d: 86, h: 38, roof: TEAL, rise: 13 }, { w: 84, d: 54, h: 24, roof: TEAL, rise: 34 }] }));
  put(782, () => s.tree(330, 782, 112, CHERRY).pot(302, 792, 17).stoneLantern(140, 790, 18)); put(770, () => s.field(40, 778, 78, 34, 4, ["#7fae4a", "#e2622c", "#9cc765"]).railing([[34, 784], [128, 784]], 13));
  // The lower town
  for (const [x, y, roof, turn, size, floors] of [[34, 744, RUST, 14, 0.94, 1], [1540, 738, RUST, 10, 1.1, 2], [1412, 762, TEAL, -8, 1.08, 1], [1298, 756, SLATE, 9, 0.94, 1], [742, 806, SLATE, 6, 1, 1], [640, 826, TEAL, -10, 0.94, 1], [470, 826, RUST, -8, 0.9, 1], [874, 806, RUST, 8, 0.96, 1]] as const) put(y, () => s.hut(x, y, roof, turn, size, floors));
  put(800, () => s.tree(1604, 806, 150, AMBER).tree(806, 838, 84, MAPLE).foliage(1476, 786, 34, 24, LEAF).foliage(560, 822, 34, 24, AMBER)); put(724, () => s.washing(1452, 728, 1498, 722, 32, ["#d8452c", "#fff6e0", "#3a8492"]).lamp(1240, 716, 46));
  put(790, () => s.tree(890, 846, 90, CHERRY).stoneLantern(1072, 768, 20).stoneLantern(1210, 768, 20)); put(716, () => s.cart(700, 762, 22, ["#e2622c", "#7fae4a", "#f7c95a"]));
  paint();
  s.bridge(lower.x, lower.y, lower.w, lower.rise);
  return frontWall(s).scatter(40, [120, 420, 1500, 830], [MAPLE, AMBER, "#f7c95a"], 4.5);
}

/** What lies over everything: the light of the afternoon, and leaves close to the viewer. */
function villageFront(): Scene {
  const s = new Scene(5, DAY).rays(1640, -60, 4, 0.14);
  s.rect(0, H * 0.66, W, H * 0.34, s.linear([[0, DAY.shadow, 0], [1, DAY.shadow, 0.16]]));
  return s.foliage(-10, 905, 110, 60, MAPLE).foliage(96, 934, 90, 50, AMBER).foliage(1606, 910, 90, 60, MAPLE);
}

// ───────────── Main menu ─────────────

function rooftopsSky(): Scene {
  const s = new Scene(3, GOLDEN);
  s.sky([0, "#3b6fae"], [0.26, "#7fb3cc"], [0.46, "#ffd9a0"], [0.62, "#ff9d5c"]).sun(1130, 430, 150, "#fff4d2").rays(1130, 430, 8, 0.12, "#fff0c0");
  s.cumulus(260, 420, 760, 240, "#fff3dc", "#d99a9c").cumulus(1500, 470, 560, 230, "#ffe9cc", "#d98f90").wisp(520, 130, 420, "#fff0d8", 0.7).wisp(1100, 90, 360, "#fff0d8", 0.6);
  s.at(0.55).mountain(300, 640, 760, 260, "#8a6a9a").at(0.36).mountain(720, 660, 760, 390, "#8a6496", 0.26).at(0.5).mountain(1500, 650, 700, 200, "#9a6a92");
  return s.at(0).mist(560, 160, "#ffd7a8", 0.75);
}
function rooftops(): Scene {
  const s = new Scene(17, GOLDEN);
  s.at(0.44).woods(640, 30, "#8d8a5c").at(0.36);
  for (const [x, base, w, roof] of [[90, 690, 150, RUST], [260, 676, 140, TEAL], [440, 690, 150, SLATE], [620, 680, 130, RUST], [800, 690, 150, TEAL], [1340, 690, 150, RUST], [1520, 680, 160, SLATE]] as const) s.house(x, base, w, { roof, floors: 1 + (Math.round(x / 20) % 2), lit: 0.9 });
  s.chimney(350, 660, 36, 150, "#b5623f", 0).chimney(1440, 670, 38, 150, "#b5623f", 0).at(0.2).tower(940, 720, 130, 420);
  s.at(0.16);
  for (const [x, base, w, roof] of [[150, 800, 260, TEAL], [430, 810, 250, RUST], [690, 800, 220, SLATE]] as const) s.house(x, base, w, { roof, floors: 1, lit: 0.9 });
  s.foliage(290, 800, 80, 60, MAPLE).foliage(560, 806, 70, 54, AMBER).foliage(820, 800, 90, 66, MAPLE).foliage(20, 810, 90, 70, AMBER);
  // The roof everything is seen from
  s.at(0).obj(`M820 830Q1100 806 1640 812V${H + 20}H640Q760 880 820 830Z`, "#35707e", [[`M820 830Q900 812 980 820L900 ${H + 20}H640Z`, s.shade("#35707e", 0.4)], [`M1360 812H1640V${H + 20}H1430Z`, s.lit("#35707e", 0.24)]]);
  let seams = "", shine = "";
  for (let i = 0; i < 24; i++) { const x = 850 + i * 34, b = 690 + i * 44; seams += `M${x} 826Q${(x + b) / 2 - 6} 862 ${b} ${H + 10}`; shine += `M${x + 6} 826Q${(x + b) / 2} 862 ${b + 8} ${H + 10}`; }
  s.line(seams, 4, s.shade("#35707e", 0.7), 0.8).line(shine, 3, s.lit("#35707e", 0.7), 0.5);
  s.obj("M800 836Q770 786 822 794Q1100 776 1640 780V822Q1100 816 830 838Z", "#3f8290", [["M760 770H1640V796Q1100 790 800 810Z", s.lit("#3f8290", 0.45)], ["M760 850V824Q1100 806 1640 812V850Z", s.shade("#3f8290", 0.36)]]).obj("M812 836Q764 806 778 752Q800 790 836 786Q852 812 812 836Z", "#e2a740", [["M812 836Q764 806 778 752L800 800Z", s.shade("#e2a740", 0.4)]]);
  return s.frame(0.3, "#4a1f52");
}
function rooftopsFront(): Scene {
  const s = new Scene(23, GOLDEN);
  return s.branch(W + 40, 10, -1, 460, MAPLE).lanterns(1190, 0, 1640, 30, 34, 4, 24, ["#f0602f", "#ffd27a"], 0.5);
}

// ───────────── In the village ─────────────

const BLOSSOM = "#f6a8bd";
/** The ninja academy, where a new shinobi signs the register. */
function academy(): Scene {
  const s = new Scene(41, DAY);
  s.sky([0, "#46a8d3"], [0.36, "#a5dcea"], [0.62, "#fff0cc"]).glow(1500, 40, 800, "#fff3c4", 0.7).cumulus(1180, 340, 720, 220, "#ffffff", "#a9cfe4").cumulus(150, 300, 460, 150, "#ffffff", "#a9cfe4");
  s.at(0.5).mountain(1250, 560, 900, 260, "#7d7fa8", 0.2).at(0.36).woods(540, 34, "#7fae6a").at(0);
  s.path(`M0 610H${W}V${H}H0Z`, s.linear([[0, "#e9d9ac"], [1, "#c09a6c"]])).dabs(-40, 616, W, 890, 70, "#9a7a5c", 0.28, 80).dabs(-40, 616, W, 890, 40, "#fff6d8", 0.4, 70).road(560, 640, 100, 520, PATH, 7, 40);
  s.at(0.05).house(1240, 660, 420, { roof: SLATE, floors: 1, round: true, bays: 5, tall: 0.3, noren: "#4b4a9c" }).at(0);
  s.house(560, 670, 620, { roof: TEAL, floors: 2, gable: true, round: true, bays: 5, tall: 0.32, noren: "#d8452c", lit: 0.5 }).nobori(214, 700, 250, "#4b4a9c").nobori(860, 700, 250, "#4b4a9c");
  s.tree(90, 760, 420, BLOSSOM).tree(1010, 730, 300, BLOSSOM).tree(1500, 780, 440, BLOSSOM).stoneLantern(300, 752, 44).stoneLantern(826, 752, 44);
  s.dummy(1200, 830, 160).dummy(1330, 846, 170).target(1090, 780, 38).fence(772, 44, "#a5683f", 1160, 1610, 32);
  return s.dapple(300, 830, 600, 90, 9, 0.14).dapple(1400, 830, 400, 80, 6, 0.14).scatter(90, [0, 640, W, 890], [BLOSSOM, "#ffd3de", "#ffffff"], 6).scatter(40, [0, 200, W, 620], [BLOSSOM, "#ffd3de"], 6).rays(1640, -60, 5, 0.2).frame(0.24);
}

const INSIDE: Mood = { haze: "#ffe3b0", sun: "#ffefbe", shadow: "#3f2456" };
/** Mission headquarters. */
function hall(): Scene {
  const s = new Scene(7, INSIDE);
  s.room(560, "#e9c993", "#b8773f").shoji(170, 150, 340, 300, true, 5, 4).shoji(1092, 150, 340, 300, true, 5, 4);
  // The board that the whole village reads
  s.box(556, 130, 488, 330, "#7a4a30", 4).obj("M574 148H1026V442H574Z", "#c9955c", [["M574 148H1026V190H574Z", s.shade("#c9955c", 0.4)], ["M574 148H640V442H574Z", s.shade("#c9955c", 0.3)]]);
  for (const [x, y, r, w, h, c] of [[610, 196, -3, 86, 108, "#fff3d8"], [716, 184, 2, 92, 120, "#ffe9bd"], [828, 192, -2, 84, 104, "#fff3d8"], [930, 186, 3, 78, 112, "#ffd9a0"], [620, 326, 3, 96, 96, "#ffe9bd"], [736, 326, -2, 86, 94, "#fff3d8"], [842, 318, 2, 100, 104, "#ffe0ae"], [958, 322, -4, 56, 90, "#fff3d8"]] as const) s.group(`translate(${x} ${y}) rotate(${r})`, () => {
    s.obj(`M0 0H${w}V${h}H0Z`, c, [[`M0 0H${w * 0.22}V${h}H0Z`, s.shade(c, 0.16)]], 2.2).path(`M${w / 2 - 6} -5h12v12h-12Z`, "#d8452c");
    s.line([0.24, 0.38, 0.52].map((t) => `M${w * 0.16} ${h * t}h${w * 0.66}`).join(""), 3, "#9a7a5c").oval(w * 0.72, h * 0.78, w * 0.13, w * 0.13, "#d8452c", 0.85);
  });
  s.banner(456, 40, 74, 250, "#c4392b").banner(1144, 40, 74, 250, "#c4392b").lantern(300, 92, 30, "#ffb14a").lantern(1300, 92, 30, "#ffb14a").lantern(800, 84, 26, "#f0602f");
  s.scrolls(20, 250, 92, 290, 5, ["#d8452c", "#3a8492", "#e2a740"]).scrolls(1494, 250, 92, 290, 5, ["#d8452c", "#4b4a9c", "#e2a740"]);
  // The desk
  s.sunbeam(1120, 200, 300, 560, 0.26).cast(560, 800, 1100, 70, 0.3);
  s.obj("M60 600H1010L1040 640H30Z", "#c98d55", [["M60 600H1010L1014 612H50Z", s.lit("#c98d55", 0.5)]]).box(44, 640, 982, 150, "#9a5f38", 4);
  for (let x = 74; x < 990; x += 190) s.box(x, 662, 158, 106, "#b8763f", 2.4);
  s.pot(130, 604, 50, "#3f8f97").box(230, 584, 130, 14, "#d8452c", 2).box(238, 570, 114, 14, "#fff0cf", 2).box(226, 556, 126, 14, "#4b4a9c", 2).lantern(930, 566, 22, "#ffb14a", 0.5);
  return s.frame(0.4);
}
/** The jutsu academy: every technique the village has ever written down. */
function archive(): Scene {
  const s = new Scene(13, INSIDE);
  s.room(570, "#d9c0a0", "#a5683f", "#6b3f34", [470, 1130]);
  const c = ["#d8452c", "#3a8492", "#e2a740", "#7f62c0", "#6fa35a"];
  s.scrolls(30, 130, 410, 420, 7, c).scrolls(1160, 130, 410, 420, 7, c).glow(800, 300, 420, "#fff0c0", 0.8);
  // A window like the moon, with a maple behind it
  s.obj("M610 300a190 190 0 1 0 380 0a190 190 0 1 0 -380 0Z", "#8fd3e2", [["M600 330H1000V500H600Z", "#ffe9bd"], ["M560 420Q800 340 1040 420V520H560Z", "#7fae6a"]], 5).group("translate(0 0)", () => s.at(0.12).foliage(690, 210, 74, 44, MAPLE).foliage(640, 262, 50, 34, AMBER).foliage(770, 178, 50, 28, MAPLE).at(0));
  s.line("M610 300a190 190 0 1 0 380 0a190 190 0 1 0 -380 0Z", 20, "#6b3f34").line("M800 110V490M612 300H988", 9, "#6b3f34").line("M700 126V474M900 126V474", 5, "#6b3f34");
  s.path("M640 480L360 900H1240L960 480Z", s.linear([[0, "#ffefbe", 0.34], [1, "#ffefbe", 0.04]]));
  // The seal on the floor: five elements, one bell
  s.oval(800, 740, 420, 104, "#6b3f34", 0.5).group("translate(800 740) scale(1 .25)", () => { s.line("M-400 0a400 400 0 1 0 800 0a400 400 0 1 0 -800 0Z", 12, "#ffd27a").line("M-320 0a320 320 0 1 0 640 0a320 320 0 1 0 -640 0Z", 6, "#ffd27a"); const p = Array.from({ length: 5 }, (_, i) => [Math.cos(-1.57 + i * 1.2566) * 320, Math.sin(-1.57 + i * 1.2566) * 320] as const); s.line(`M${[0, 2, 4, 1, 3].map((i) => p[i]!.map(Math.round).join(" ")).join("L")}Z`, 6, "#ffd27a"); p.forEach(([x, y], i) => s.oval(x, y, 54, 54, ["#ff7a3d", "#8fd6a4", "#cdb595", "#b9a0ff", "#55c0df"][i]!)); });
  s.box(500, 560, 200, 16, "#8a5230").box(520, 576, 20, 60, "#8a5230").box(660, 576, 20, 60, "#8a5230").scrolls(1010, 520, 110, 90, 2, c).lantern(560, 520, 24, "#ffb14a", 0.5).lantern(470, 150, 26, "#ffb14a").lantern(1130, 150, 26, "#ffb14a");
  return s.frame(0.4);
}
/** The weapon shop. */
function armoury(): Scene {
  const s = new Scene(19, INSIDE);
  s.room(580, "#d8ad78", "#a5683f").shoji(1100, 150, 320, 270, true, 5, 4);
  s.box(170, 150, 340, 330, "#8a5230", 4).rect(186, 166, 308, 298, s.shade("#8a5230", 0.4));
  for (let i = 0; i < 5; i++) s.blade(236, 206 + i * 56, 230, 0, ["#c4492d", "#3a8492", "#4b4a9c", "#5c3524", "#d89a3c"][i]!);
  s.box(570, 150, 460, 250, "#8a5230", 4).rect(586, 166, 428, 218, s.shade("#8a5230", 0.4)).blade(640, 350, 260, -34).blade(960, 350, 260, 214, "#3a8492").bellMark(800, 260, 46, "#ffcf5e");
  for (const x of [600, 670, 740, 860, 930, 1000]) s.line(`M${x} 580L${x + 14} 430`, 9, "#8a5230").obj(`M${x + 6} 432L${x + 15} 384L${x + 24} 432Z`, "#cfd8e8", [[`M${x + 15} 380h12v60h-12Z`, "#ffffff"]], 2.4);
  s.box(580, 520, 440, 18, "#7a4a30").banner(540, 40, 60, 190, "#3a8492").banner(1060, 40, 60, 190, "#c4392b").lantern(340, 100, 28, "#ffb14a").lantern(1260, 100, 28, "#ffb14a");
  s.sunbeam(1130, 200, 280, 580, 0.26).anvil(1290, 760, 90).barrel(150, 770, 110);
  for (const [x, a] of [[122, -84], [150, -94], [178, -78]] as const) s.blade(x, 640, 150, a, "#4b4a9c");
  return s.crate(1500, 790, 110).pot(1420, 800, 60, "#c4492d").frame(0.42);
}
/** The equipment shop: armour, cloth and charms. */
function outfitter(): Scene {
  const s = new Scene(31, INSIDE);
  s.room(580, "#e3c092", "#ae7040").shoji(150, 150, 340, 280, true, 5, 4);
  s.box(570, 140, 460, 300, "#8a5230", 4).rect(584, 154, 432, 272, s.shade("#8a5230", 0.5));
  s.cloth(596, 236, 408, ["#c4392b", "#3a8492", "#e2a740", "#4b4a9c", "#6fa35a", "#a35a8a"]).box(580, 262, 440, 12, "#8a5230", 2).cloth(596, 380, 408, ["#4b4a9c", "#f0e2c4", "#c96a35", "#2f7f8a", "#8a2c48", "#e2a740"]).box(580, 406, 440, 12, "#8a5230", 2);
  s.box(1100, 150, 350, 290, "#8a5230", 4).rect(1114, 164, 322, 262, s.shade("#8a5230", 0.5));
  for (const [x, y, c] of [[1180, 270, "#d8b06a"], [1300, 270, "#c4392b"], [1390, 270, "#3a8492"], [1170, 400, "#3a8492"], [1280, 400, "#d8b06a"], [1390, 400, "#e2a740"]] as const) s.obj(`M${x - 50} ${y}Q${x - 14} ${y - 18} ${x} ${y - 56}Q${x + 14} ${y - 18} ${x + 50} ${y}Q${x} ${y + 14} ${x - 50} ${y}Z`, c, [[`M${x - 60} ${y - 60}h48v80h-48Z`, s.shade(c, 0.36)]], 2.4);
  s.box(1104, 282, 342, 12, "#8a5230", 2).lantern(320, 100, 28, "#ffb14a").lantern(800, 96, 24, "#f0602f").lantern(1270, 100, 28, "#ffb14a").banner(530, 40, 60, 200, "#c4392b").banner(1066, 40, 60, 200, "#4b4a9c");
  s.sunbeam(200, 200, 300, 580, 0.24).armour(640, 660, 230, "#4b4a9c").armour(960, 660, 230, "#c4392b").armour(1290, 780, 300, "#3a8492").crate(120, 800, 120).pot(1500, 790, 80);
  return s.frame(0.42);
}
function trainingYard(): Scene {
  const s = new Scene(53, DAY);
  s.sky([0, "#46a8d3"], [0.34, "#a5dcea"], [0.6, "#fff0cc"]).glow(1500, 40, 800, "#fff3c4", 0.7).cumulus(420, 320, 700, 220, "#ffffff", "#a9cfe4").cumulus(1330, 270, 460, 140, "#ffffff", "#a9cfe4");
  s.at(0.5).mountain(980, 560, 900, 280, "#7d7fa8", 0.24).at(0.34).woods(520, 40, "#7fae6a").at(0.2).woods(560, 44, LEAF, -30, 380).woods(556, 44, LEAF, 1210, 1650).at(0);
  s.path(`M0 610H${W}V${H}H0Z`, s.linear([[0, "#f0dfae"], [0.5, "#dcbf88"], [1, "#b58d60"]])).dabs(-40, 616, W, 890, 90, "#a07c56", 0.26, 90).dabs(-40, 616, W, 860, 50, "#fff8de", 0.45, 80);
  s.house(800, 650, 640, { roof: TEAL, wall: "#f7e6c4", floors: 1, gable: true, bays: 7, tall: 0.26, noren: "#d8452c", lit: 0.4, roofs: 0.22 }).fence(668, 66, "#a5683f", -10, 460, 36).fence(668, 66, "#a5683f", 1140, 1620, 36);
  s.tree(110, 720, 420, MAPLE).tree(1500, 720, 400, AMBER).nobori(430, 690, 250, "#d8452c").nobori(1130, 690, 250, "#4b4a9c");
  s.dummy(300, 716, 150).dummy(394, 706, 140).target(1240, 660, 40).target(1340, 666, 42).stoneLantern(500, 700, 40).stoneLantern(1100, 700, 40);
  // Raked sand, with a ring for duels
  s.group("translate(800 790) scale(1 .22)", () => { for (const r of [660, 610, 420]) s.line(`M${-r} 0a${r} ${r} 0 1 0 ${r * 2} 0a${r} ${r} 0 1 0 ${-r * 2} 0Z`, r === 610 ? 22 : 9, r === 610 ? "#fff3d4" : "#b48a5c", 0.75); });
  return s.dapple(180, 780, 420, 90, 8, 0.16).dapple(1440, 790, 380, 80, 7, 0.16).scatter(60, [0, 680, W, 890], [MAPLE, AMBER, "#f7c95a"], 7).rays(1640, -60, 5, 0.18).frame(0.26);
}

// ───────────── Beyond the gate ─────────────

/** The mountain region: the road along the caldera. */
function ashRoad(): Scene {
  const s = new Scene(61, { haze: "#ffe0c0", sun: "#fff0c0", shadow: "#4f3270" });
  s.sky([0, "#5f9fc4"], [0.34, "#c4dcd6"], [0.6, "#ffdcae"]).glow(1460, 120, 800, "#fff3c4", 0.8).cumulus(300, 300, 560, 170, "#fff8ec", "#c9b9c8").wisp(900, 90, 420);
  s.at(0.5).mountain(330, 620, 760, 340, "#8c7496", 0.24).mountain(1440, 620, 700, 280, "#8c7496", 0.2).at(0.3).mountain(900, 640, 900, 500, "#8a6478", 0.16).at(0.12).smoke(890, 128, 44, "#e9d4cf", 6, 0.8).at(0.2).glow(900, 150, 120, "#ff8a3c", 0.7);
  s.at(0).mist(500, 150, "#ffe6c8", 0.8).at(0.22).woods(612, 34, "#8f9a62").at(0.06);
  // Cliffs on both sides
  s.obj(`M-20 200L90 230L150 330L240 370L290 480L400 540L450 640L430 720H-20Z`, "#a5785e", [["M-20 200L90 230L120 340L190 400L210 520L300 580L330 740H-20Z", s.shade("#a5785e", 0.34)], ["M90 230L150 330L240 370L200 380L120 330Z M290 480L400 540L450 640L400 580L280 520Z", s.lit("#a5785e", 0.5)]], 4);
  s.obj(`M1620 120L1520 180L1480 300L1400 340L1370 460L1270 520L1230 650L1260 720H1620Z`, "#b9876a", [["M1480 300L1400 340L1370 460L1270 520L1230 650L1260 720L1330 640L1340 560L1430 480L1450 380Z", s.shade("#b9876a", 0.36)], ["M1620 120L1520 180L1500 260L1620 220Z M1470 420H1620V480L1440 500Z", s.lit("#b9876a", 0.4)]], 4);
  s.at(0).pine(200, 384, 200, PINE).pine(1410, 360, 210, PINE, -1).foliage(60, 236, 90, 40, "#8f9a52").foliage(1560, 176, 90, 40, "#8f9a52");
  s.path(`M0 690Q800 650 ${W} 690V${H}H0Z`, s.linear([[0, "#d9ab80"], [1, "#a0705a"]])).path(`M560 676Q800 664 1010 676Q1180 780 1400 ${H}H180Q440 780 560 676Z`, "#ecca9a").path(`M560 676Q440 780 180 ${H}H300Q520 780 620 672Z`, "#c4936c", 0.7).dabs(-40, 694, W, 890, 70, "#7d4f52", 0.22, 90).dabs(520, 690, 1080, 890, 40, "#fff2d0", 0.4, 80);
  for (const [x, y, r] of [[120, 780, 70], [330, 730, 40], [1500, 790, 84], [1290, 736, 44], [60, 880, 60], [1420, 884, 40]] as const) s.cast(x, y, r * 2).rock(x, y, r, "#a5806c");
  s.line("M420 760V610", 13, "#7a4a30").box(360, 620, 150, 40, "#c98d55").box(372, 668, 110, 32, "#c98d55").line("M382 640h80M392 684h60", 5, "#7a4a30").stoneLantern(1180, 740, 50).torii(790, 676, 210, 190);
  return s.grass(520, 760, 26, "#a9a552").grass(1110, 780, 26, "#a9a552").grass(250, 860, 30, "#a9a552").grass(1330, 850, 30, "#a9a552").scatter(50, [0, 200, W, 880], ["#f4d8c4", "#c9a9a4"], 5).rays(1600, -40, 5, 0.16).frame(0.28);
}
/** Enemy territory at sunset. */
function banditCamp(): Scene {
  const s = new Scene(71, { haze: "#f08a66", sun: "#ffc27a", shadow: "#381a4e" });
  s.sky([0, "#4a2f6e"], [0.28, "#a8476a"], [0.48, "#f27a52"], [0.62, "#ffc873"]).sun(520, 520, 90, "#fff0c0").wisp(200, 160, 560, "#ff9a7a", 0.6).wisp(840, 230, 620, "#ffb07a", 0.6).wisp(1100, 110, 380, "#d8607a", 0.6);
  s.at(0.5).mountain(1100, 640, 900, 340, "#5a3566").mountain(120, 640, 700, 260, "#5a3566").at(0.3).woods(600, 44, "#4f3f52").at(0.08);
  for (let x = -20; x < W + 20; x += 44) { const h = s.random(150, 186); s.obj(`M${x} 690V${690 - h}l20 -34l20 34V690Z`, "#7a4a3c", [[`M${x} 690V${650 - h}h15V690Z`, s.shade("#7a4a3c", 0.42)], [`M${x + 32} 690V${650 - h}h8V690Z`, s.lit("#7a4a3c", 0.4)]]); }
  s.box(-10, 590, W + 20, 16, "#5c3530").at(0);
  s.path(`M0 676H${W}V${H}H0Z`, s.linear([[0, "#b5694e"], [1, "#6a3a4c"]])).dabs(-40, 684, W, 890, 80, "#5a2f4a", 0.3, 90).dabs(400, 690, 1100, 860, 40, "#ffb070", 0.32, 80).tower(1420, 700, 150, 430, "#6b3f34", "#7a3038");
  s.tent(260, 716, 330, 260, "#a5503c").tent(1130, 712, 290, 230, "#5f4a72").tent(560, 704, 200, 160, "#8a6a4a").nobori(420, 720, 300, "#3d2340", "#ff9a6a").nobori(1296, 716, 280, "#3d2340", "#ff9a6a");
  s.crate(80, 780, 90).crate(150, 800, 64, "#a56c46").barrel(1530, 790, 80).barrel(1450, 800, 60).line("M744 706l110 -44M744 662l110 44", 14, "#5c3530").fire(800, 700, 78, 0.8);
  for (const [x, a] of [[1372, -70], [1400, -100]] as const) s.blade(x, 770, 130, a, "#5c3530");
  return s.dapple(800, 840, 1300, 60, 8, 0.2).scatter(40, [500, 300, 1100, 680], ["#ffd27a", "#ff9a3c"], 4).frame(0.5, "#2a1240");
}
function witheredWood(): Scene {
  const s = new Scene(83, { haze: "#d9c4a4", sun: "#ffeebc", shadow: "#3d2550" }), BARK = "#6b4a3c";
  s.sky([0, "#5f7f9c"], [0.3, "#a9b9b4"], [0.62, "#f0d9ac"]).glow(1260, 210, 700, "#fff3c4", 0.75).sun(1260, 250, 44, "#fff6dc").wisp(120, 150, 620, "#f3e6d0", 0.5).wisp(760, 90, 520, "#f3e6d0", 0.45);
  s.at(0.66).mountain(420, 640, 900, 300, "#7a6a86").at(0.62);
  for (const [x, h, l] of [[90, 330, 0.05], [260, 380, -0.04], [430, 340, 0.06], [620, 390, 0], [790, 340, -0.05], [960, 370, 0.04], [1130, 330, -0.03], [1330, 390, 0.05], [1500, 350, -0.06]] as const) s.deadTree(x, 640, h, BARK, l);
  s.at(0).mist(500, 190, "#ead7b4", 0.75).at(0.3);
  for (const [x, h, l] of [[190, 470, 0.05], [520, 440, -0.06], [1040, 450, 0.05], [1420, 480, -0.05]] as const) s.deadTree(x, 668, h, BARK, l);
  s.at(0).path(`M0 640Q400 622 800 634T${W} 630V${H}H0Z`, s.linear([[0, "#c08f62"], [0.35, "#a87650"], [1, "#6d4738"]]));
  s.at(0.06).ruin(676, 128, "#8a6248", -20, 700).ruin(672, 122, "#8a6248", 860, 1620).at(0);
  for (const [x, y, w] of [[300, 790, 420], [980, 760, 520], [1350, 840, 380], [640, 860, 460]] as const) s.path(`M${x - w / 2} ${y}q${w * 0.2} -16 ${w * 0.5} -12t${w * 0.5} 12q${-w * 0.2} 14 ${-w * 0.5} 12t${-w * 0.5} -12Z`, "#8a5d44", 0.5);
  s.deadTree(78, 760, 700, BARK, 0.1).deadTree(1530, 756, 720, BARK, -0.11);
  // Somebody has hung small bells in the branches
  for (const [x, y1, y2, k] of [[214, 250, 330, 20], [318, 330, 384, 15], [1350, 236, 330, 21], [1246, 340, 398, 15], [1440, 400, 452, 16]] as const) s.line(`M${x} ${y1}V${y2}`, 3).bell(x, y2 - k * 0.3, k, "#b98a3c");
  for (const [x, y, r] of [[360, 742, 46], [430, 752, 26], [1190, 738, 58], [1276, 752, 34], [760, 700, 24], [40, 850, 70], [1580, 862, 76]] as const) s.cast(x, y, r * 2).rock(x, y, r, "#8f7a74");
  // A trunk that fell across the way
  s.cast(980, 726, 250, 30).obj("M856 716Q850 690 872 684L1086 700Q1100 716 1088 734L872 736Z", BARK, [["M850 716H1100V744H850Z", s.shade(BARK, 0.45)], ["M870 684L1086 700V706L870 692Z", s.lit(BARK, 0.4)]]).obj("M872 684Q892 690 890 712Q888 734 872 736Q852 734 854 710Q856 688 872 684Z", "#c99a6c", [["@6,6", "#b98558"], ["@11,12", "#a87248"]]).line("M1020 696l26 -44M1034 672l24 -8", 9, s.shade(BARK, 0.3));
  s.grass(230, 800, 30, "#b9a25c").grass(540, 742, 24, "#b9a25c").grass(1120, 772, 28, "#b9a25c").grass(1450, 806, 32, "#b9a25c").grass(700, 838, 26, "#a5884e").box(570, 668, 12, 78, "#8a6248", 2.4).box(536, 672, 80, 30, "#a5764e", 2.4).bellMark(576, 687, 9, s.shade(BARK, 0.6));
  return s.scatter(46, [0, 180, W, 880], ["#c9803c", "#a85a34", "#d9a75c"], 6).rays(1420, -60, 4, 0.13).frame(0.4);
}
/** The old hall of the village guard. Its floor has a hatch, and its stairs lead up to the roof. */
function oldDojo(): Scene {
  const s = new Scene(89, INSIDE), WOOD = "#8a5230";
  s.room(560, "#e3bd84", "#b9783f", WOOD);
  // Panelled wall below, paper windows above
  for (let x = 0; x < W; x += 58) s.box(x, 398, 54, 146, "#b07a48", 2);
  s.box(-9, 384, W + 18, 18, WOOD).shoji(180, 150, 330, 214, true, 5, 3).shoji(1092, 150, 180, 214, true, 3, 3);
  for (const x of [130, 540, 1060, 1470]) s.box(x - 18, 0, 36, 566, "#7a4528");
  // The alcove, with the scroll that every guard has bowed to
  s.box(596, 124, 408, 420, "#6b3d28", 4).obj("M614 142H986V528H614Z", "#c9975e", [["M614 142H986V196H614Z", s.shade("#c9975e", 0.4)], ["M614 142H676V528H614Z", s.shade("#c9975e", 0.3)]]);
  s.cast(780, 470, 180, 20, 0.2).box(708, 158, 184, 292, "#8f2f3a", 2.8).obj("M724 176H876V432H724Z", "#fff3d8", [["M724 176H760V432H724Z", s.shade("#fff3d8", 0.16)]], 2).box(690, 150, 220, 16, "#4a2a22", 2.4).box(690, 442, 220, 16, "#4a2a22", 2.4);
  s.line("M842 236A62 62 0 1 0 862 296", 15, "#3a2230").bellMark(800, 292, 28, "#c4392b").box(842, 392, 20, 20, "#c4392b", 0);
  s.box(640, 506, 320, 26, "#8a5230").pot(676, 506, 46, "#3f8f97").stoneLantern(930, 506, 30);
  // Weapons on the left
  s.box(196, 412, 300, 14, "#5c3426", 2.4).box(196, 506, 300, 14, "#5c3426", 2.4).box(204, 398, 14, 160, "#5c3426", 2.4).box(476, 398, 14, 160, "#5c3426", 2.4);
  for (const [x, l, c] of [[244, 190, "#c4492d"], [288, 200, "#3a8492"], [332, 186, "#4b4a9c"], [376, 204, "#c4492d"], [420, 190, "#e2a740"]] as const) s.blade(x, 548, l, -90, c);
  s.armour(62, 600, 250, "#3a4a7c");
  // Stairs on the right
  s.obj("M1296 116H1452V306H1296Z", "#3a2030", [["M1296 116H1330V306H1296Z", "#24121f"]]);
  s.obj("M1096 562L1420 298H1470V562Z", s.shade("#a5683f", 0.3), [["M1200 562L1470 346V562Z", s.shade("#a5683f", 0.46)]]);
  for (let i = 0; i < 8; i++) s.box(1096 + i * 41, 530 - i * 33, 52, 11, "#d29a63", 2.2).box(1102 + i * 41, 541 - i * 33, 40, 22, "#9a5f38", 1.6);
  s.line("M1092 462L1424 190", 15).line("M1092 462L1424 190", 9, "#b9783f").box(1080, 440, 20, 124, "#7a4528");
  // The hatch in the floor
  s.obj("M340 636H570L490 724H180Z", "#2a1522", [["M340 636H570L560 650H322Z", "#4a2a2c"]], 4);
  for (let i = 0; i < 3; i++) s.obj(`M${316 - i * 40} ${654 + i * 22}H${552 - i * 19}l-10 13H${298 - i * 40}Z`, ["#a5683f", "#7a4a36", "#53302c"][i]!, [], 2);
  s.cast(200, 730, 330, 22, 0.3).obj("M322 632L160 716V726H-120V716L104 632Z", "#c08548", [["M160 716H-120V730H160Z", s.shade("#c08548", 0.5)], ["M104 632H160L-40 716H-120Z", s.shade("#c08548", 0.22)]]).line("M160 632L-46 716M214 632L18 716M268 632L90 716", 2.2).line("M66 646H296M-62 696H198", 9).line("M66 646H296M-62 696H198", 5, "#7b88a8").line("M150 672a14 6 0 1 0 28 0a14 6 0 1 0 -28 0", 4, "#5f6b8a");
  s.lantern(330, 108, 32, "#ffb14a").lantern(1190, 108, 32, "#ffb14a").lantern(568, 112, 26, "#f0602f").lantern(1032, 112, 26, "#f0602f").banner(566, 200, 46, 170, "#c4392b").banner(1034, 200, 46, 170, "#c4392b");
  s.barrel(1530, 640, 92).crate(1420, 636, 62).dummy(1556, 760, 180);
  return s.sunbeam(1120, 190, 260, 560, 0.24).sunbeam(480, 190, 240, 560, 0.2).frame(0.42);
}
function forge(): Scene {
  const s = new Scene(83, { haze: "#ffcf96", sun: "#ffe9b0", shadow: "#35204a" });
  s.room(580, "#a56a4c", "#8a5a48", "#6b3f34", [90, 1510]);
  let bricks = "";
  for (let y = 120, r = 0; y < 560; y += 34, r++) { bricks += `M0 ${y}H${W}`; for (let x = (r % 2) * 44; x < W; x += 88) bricks += `M${x} ${y}v34`; }
  s.line(bricks, 2.4, "#5c3440", 0.5);
  // The roof has fallen in, and daylight comes through
  s.obj("M1000 -10L1420 -10L1390 90L1330 70L1290 150L1200 110L1140 170L1090 90L1030 110Z", "#8fd3e2", [["M1000 60H1420V180H1000Z", "#ffe9bd"]], 5).path("M1010 100L700 900H1500L1390 60Z", s.linear([[0, "#fff0c4", 0.5], [1, "#fff0c4", 0.06]]));
  s.line("M980 -10L1130 260M1440 -10L1350 220", 24, "#5c3440").line("M980 -10L1130 260M1440 -10L1350 220", 16, "#8a5230");
  // The great furnace, still warm
  s.box(330, 200, 480, 390, "#8a4a3c", 5).box(300, 180, 540, 46, "#a5604a", 4).box(440, 20, 260, 170, "#8a4a3c", 4);
  s.obj("M430 590V430Q430 310 570 310Q710 310 710 430V590Z", "#3a1a26", [["M430 600V480Q570 420 710 480V600Z", "#b53a20"]], 5).fire(570, 588, 116, 0.8).fire(500, 588, 70, 0).fire(642, 588, 76, 0);
  s.chain(220, 20, 330, 14, "#7a7f94").chain(910, 20, 240, 14, "#7a7f94").obj("M180 330h80l-14 66h-52Z", "#6d7492").box(930, 420, 300, 14, "#6b3f34");
  for (let i = 0; i < 4; i++) s.blade(960 + i * 66, 440, 116, 90, ["#c4492d", "#3a8492", "#5c3524", "#d89a3c"][i]!);
  s.anvil(1210, 760, 110).barrel(110, 780, 120).crate(1480, 800, 120);
  for (const [x, y, r] of [[1330, 720, 44], [980, 690, 34], [1400, 780, 34], [270, 800, 46]] as const) s.rock(x, y, r, "#a5604a");
  return s.scatter(50, [400, 120, 1300, 640], ["#ffd27a", "#ff9a3c"], 4).frame(0.5);
}
/** The forest: a valley where lanterns guide the lost. */
function lanternValley(): Scene {
  const s = new Scene(97, { haze: "#6fb0b4", sun: "#ffe0a0", shadow: "#1f1d4e", lamp: "#ffcf73" });
  s.sky([0, "#2a3a78"], [0.3, "#4f7fa6"], [0.5, "#a9cfb4"], [0.62, "#ffd9a0"]).stars(60, 260).moon(1180, 170, 66).cumulus(300, 380, 560, 150, "#c4dcd4", "#6f9fb0");
  s.at(0.62).mountain(760, 620, 900, 260, "#4a6a8c").at(0.5).woods(520, 46, "#3f7a6a").at(0.34);
  for (const [x, h] of [[60, 420], [190, 480], [330, 400], [480, 440], [1080, 420], [1230, 470], [1370, 410], [1530, 480]] as const) s.cedar(x, 660, h, "#3f8a6a");
  s.at(0.1).cedar(-10, 730, 640, "#2f7a5e").cedar(170, 720, 560, "#347f60").cedar(1420, 720, 580, "#347f60").cedar(1600, 730, 660, "#2f7a5e").at(0);
  s.path(`M0 670Q400 640 800 668T${W} 660V${H}H0Z`, s.linear([[0, "#7fae5a"], [1, "#2f6a58"]])).dabs(-40, 676, W, 890, 110, "#2c5f58", 0.35, 80).dabs(-40, 676, W, 860, 60, "#b8dc7c", 0.3, 60);
  s.stream([[930, 650], [890, 690], [960, 740], [860, 800], [900, 910]], 40, 330, "#4fb0c0", "#d8f4ee").obj("M690 730Q880 630 1080 726L1080 752Q880 664 690 758Z", "#d8452c", [["M690 722Q880 622 1080 718L1080 726Q880 634 690 734Z", s.lit("#d8452c", 0.5)]]).line("M720 720V680M800 692V650M880 682V640M960 690V648M1046 712V672", 9, "#b0382a").line("M706 688Q880 596 1062 680", 8, "#d8452c");
  s.lanterns(150, 300, 640, 250, 70, 5, 26, ["#ffb14a", "#f0602f"], 0.7).lanterns(1010, 260, 1480, 310, 70, 5, 26, ["#ffb14a", "#f0602f"], 0.7).stoneLantern(330, 790, 70, "#9aa89c", 0.8).stoneLantern(1290, 780, 70, "#9aa89c", 0.8).stoneLantern(620, 716, 40, "#9aa89c", 0.8);
  s.foliage(60, 800, 130, 70, "#3f8a5a").foliage(1540, 810, 130, 70, "#3f8a5a").rock(1130, 786, 40, "#7a8f90").rock(700, 830, 46, "#7a8f90").grass(480, 830, 34, "#6fae5a").grass(1190, 850, 34, "#6fae5a").grass(210, 880, 34, "#6fae5a");
  for (let i = 0; i < 34; i++) s.glow(s.random(60, 1540), s.random(300, 860), s.random(8, 20), "#fff0a0", 0.9);
  return s.mist(620, 150, "#bfe0cc", 0.35).frame(0.42, "#141440");
}
/** An ancient temple, buried long before the village stood here. */
function oldTemple(): Scene {
  const s = new Scene(103, { haze: "#5fa9a4", sun: "#f4ffd0", shadow: "#1c2250", lamp: "#c9a0ff" });
  s.sky([0, "#1f3a56"], [0.4, "#3f7f88"], [0.66, "#8fc9ac"]).glow(1000, 120, 760, "#eaffd0", 0.6);
  s.at(0.55);
  for (const x of [420, 600, 1000, 1180]) s.box(x - 26, 130, 52, 480, "#5f8a88").box(x - 44, 110, 88, 30, "#5f8a88");
  // A guardian of stone, holding a silent bell
  s.at(0.34).obj("M610 640Q590 470 680 400Q650 340 690 270Q740 200 800 200Q860 200 910 270Q950 340 920 400Q1010 470 990 640Z", "#6a9a90", [["M600 650V190H740Q700 400 760 650Z", s.shade("#6a9a90", 0.36)], ["M870 220Q950 320 900 410Q1000 480 980 650H1010V200Z", s.lit("#6a9a90", 0.4)]], 5);
  s.line("M720 318q28 -16 54 0M826 318q28 -16 54 0M760 372q40 16 80 0M800 322v26", 7, "#2f5560").path("M722 326h50l-6 9h-38ZM828 326h50l-6 9h-38Z", "#e0c4ff").at(0.2).bell(800, 520, 110, "#7a8a6a").at(0.06);
  for (const [x, top] of [[120, 60], [330, 330], [1270, 250], [1480, 40]] as const) { s.box(x - 44, top, 88, 700 - top, "#7fa396", 4).box(x - 64, 664, 128, 40, "#7fa396"); if (top < 100) s.box(x - 66, top - 20, 132, 40, "#7fa396"); else s.obj(`M${x - 44} ${top + 30}L${x - 20} ${top - 26}L${x + 6} ${top + 4}L${x + 44} ${top - 14}V${top + 40}H${x - 44}Z`, "#7fa396"); s.foliage(x - 20, top + 14, 74, 28, "#5f9a5a"); }
  s.at(0).path(`M0 690H${W}V${H}H0Z`, s.linear([[0, "#7fa898"], [1, "#2f4f66"]])).road(800, 690, 250, 860, "#9abfae", 8);
  s.steps(800, 636, 716, 260, 340, 4, "#8fb3a4").stoneLantern(520, 760, 64, "#8faea2", 0.8).stoneLantern(1080, 760, 64, "#8faea2", 0.8);
  s.line("M120 170Q460 300 800 190T1480 160", 10, "#d8c79a");
  for (let i = 0; i < 9; i++) { const x = 200 + i * 150, y = 206 + Math.sin(i * 0.9) * 26 + (i === 4 ? -6 : 14); s.obj(`M${x} ${y}h34l-10 26h22l-12 30h20l-30 44l4 -34h-20l6 -28h-16Z`, "#fff6e4", [[`M${x} ${y}h12v110h-12Z`, s.shade("#fff6e4", 0.3)]], 2.2); }
  s.foliage(40, 830, 130, 60, "#4f8a5a").foliage(1560, 820, 130, 66, "#4f8a5a").rock(260, 800, 52, "#7fa396").rock(1360, 806, 58, "#7fa396").rock(1230, 860, 34, "#7fa396").grass(420, 850, 34, "#7fb86a").grass(1170, 800, 28, "#7fb86a");
  for (let i = 0; i < 24; i++) s.glow(s.random(200, 1400), s.random(300, 840), s.random(8, 20), "#e0c4ff", 0.9);
  return s.rays(1130, -80, 6, 0.24, "#f4ffd0").mist(640, 140, "#c4ecd4", 0.35).frame(0.5, "#101638");
}
/** The heart of the kiln, where the last fight of the chapter is fought. */
function kilnHeart(): Scene {
  const s = new Scene(109, { haze: "#d8482a", sun: "#ffc46a", shadow: "#2c0f3a", lamp: "#ffb04a" });
  s.sky([0, "#3a1238"], [0.35, "#7a1f36"], [0.6, "#e2542a"], [0.7, "#ffb04a"]).glow(800, 470, 700, "#ffcf6a", 0.7);
  s.at(0.3).obj(`M-20 -20H${W + 20}V640H1500L1460 470L1500 330L1380 210L1200 170L1060 90L800 120L560 80L380 180L210 230L110 350L150 480L100 640H-20Z`, "#7a2f3c", [[`@-30,-60`, s.shade("#7a2f3c", 0.4)]], 5).at(0.1);
  // The mouth of the first kiln ever built
  s.obj("M470 640V400Q470 170 800 170Q1130 170 1130 400V640Z", "#a5503c", [["M470 650V170H640Q560 300 580 650Z", s.shade("#a5503c", 0.4)], ["M1040 200Q1130 300 1100 650H1140V170Z", s.lit("#a5503c", 0.45)]], 6);
  let bricks = "";
  for (let i = 0; i <= 14; i++) { const a = Math.PI + (i / 14) * Math.PI; bricks += `M${Math.round(800 + Math.cos(a) * 240)} ${Math.round(400 + Math.sin(a) * 170)}L${Math.round(800 + Math.cos(a) * 326)} ${Math.round(400 + Math.sin(a) * 226)}`; }
  for (const y of [450, 510, 570]) bricks += `M474 ${y}H560M1040 ${y}H1126`;
  s.line(bricks, 5, "#5c1f30").at(0).obj("M560 640V410Q560 240 800 240Q1040 240 1040 410V640Z", "#ff8a3c", [["M560 650V420Q800 300 1040 420V650Z", "#ffb64a"], ["M620 650V500Q800 400 980 500V650Z", "#ffe59a"]], 6).glow(800, 520, 520, "#fff0b0", 0.6);
  for (const [x, w] of [[250, 60], [1350, 70]] as const) s.stream([[x, 200], [x - 8, 400], [x + 6, 660]], w, w * 1.5, "#ff7a2d", "#ffe59a").glow(x, 640, 200, "#ffb04a", 0.6);
  s.rect(0, 640, W, 260, s.linear([[0, "#ffb04a"], [0.3, "#f2602a"], [1, "#a52a2a"]])).wisp(60, 700, 300, "#ffe59a", 0.8).wisp(1240, 720, 320, "#ffe59a", 0.8).wisp(20, 820, 260, "#ffd27a", 0.7).wisp(1380, 840, 240, "#ffd27a", 0.7);
  // A platform of black stone, cracked by the heat
  s.obj(`M120 760Q160 690 800 676Q1440 690 1480 760L1540 ${H + 20}H60Z`, "#5a3a50", [["M120 760Q160 690 800 676Q1440 690 1480 760Q1300 700 800 696Q300 700 120 760Z", s.lit("#5a3a50", 0.55)], [`M60 ${H + 20}L120 760Q200 720 360 704L300 ${H + 20}Z`, s.shade("#5a3a50", 0.4)]], 6);
  s.group("translate(800 800) scale(1 .2)", () => { for (const r of [560, 500, 260]) s.line(`M${-r} 0a${r} ${r} 0 1 0 ${r * 2} 0a${r} ${r} 0 1 0 ${-r * 2} 0Z`, r === 500 ? 26 : 10, "#ff9a4a", 0.85); }).line("M420 720l60 40l-30 50l80 60M1190 716l-50 50l40 40l-70 70M820 690l-20 40l40 30", 6, "#ff9a4a", 0.9);
  for (const [x, l, r] of [[330, 260, 54], [520, 130, 40], [1080, 140, 42], [1270, 270, 56]] as const) s.chain(x, 0, l, 13, "#8a7a90").bell(x, l + r, r, "#b5702f");
  for (const [x, y, r] of [[70, 800, 90], [1540, 800, 100], [210, 720, 40], [1400, 720, 44]] as const) s.rock(x, y, r, "#6a3a4c");
  return s.scatter(80, [80, 100, 1520, 800], ["#ffe59a", "#ffb04a", "#ff7a2d"], 5).frame(0.5, "#1f0a2c");
}

/** The lands around Kagaribi, as a map to travel by. */
function map(): Scene {
  const s = new Scene(127, { haze: "#d8efe6", sun: "#fff3c4", shadow: "#4a3a74" });
  s.sky([0, "#5fbccb"], [1, "#2f8fae"]);
  for (let i = 0; i < 60; i++) { const x = s.random(0, W), y = s.random(0, H); s.line(`M${Math.round(x)} ${Math.round(y)}q14 -9 28 0t28 0`, 3, "#bfeae6", 0.5); }
  const coast = "M120 520Q90 380 210 330Q250 210 400 220Q520 120 690 150Q860 70 1010 140Q1180 130 1230 270Q1330 360 1280 500Q1330 640 1210 730Q1130 850 960 830Q820 890 640 850Q470 880 360 790Q190 770 170 660Q110 610 120 520Z";
  s.group("translate(0 16)", () => s.obj(coast, "#2a7f9c", [], 0)).obj(coast, "#f2dca2", [["@0,-10", "#fff0c0"]], 5);
  s.obj("M150 520Q124 400 232 354Q276 238 408 248Q530 150 694 178Q860 100 1004 168Q1156 160 1202 284Q1296 368 1250 498Q1296 630 1188 708Q1112 818 958 800Q820 858 648 820Q484 846 380 764Q222 742 200 646Q144 604 150 520Z", "#a9cc6a", [["M900 0H1400V480Q1100 470 960 380Q900 250 900 0Z", "#c99a70"], ["M480 100H960Q900 330 720 360Q540 330 480 240Z", "#b9b46a"], ["M480 640Q700 590 820 700Q860 800 760 900H420Z", "#6fae5a"], ["M860 600Q1050 560 1220 640V900H820Q800 700 860 600Z", "#7fb89a"]], 2);
  // Ways between the places
  for (const d of ["M410 610Q330 560 290 470", "M430 590Q500 470 590 430", "M610 420Q700 340 790 300", "M620 430Q760 470 880 510", "M440 620Q520 720 620 740", "M900 530Q960 440 1040 350", "M650 750Q800 770 960 720", "M590 410Q540 330 480 320", "M910 530Q1010 600 1110 630", "M880 530Q850 600 790 620", "M1070 350Q1110 410 1180 430"]) s.line(d, 13, "#fff3cf").line(d, 5, "#c98a4a");
  const small = (x: number, y: number, k: number, draw: () => void) => s.group(`translate(${x} ${y}) scale(${k})`, draw);
  small(1060, 330, 0.62, () => { s.mountain(0, 60, 460, 330, "#a5606a", 0.2).smoke(-6, -300, 40, "#fff0e4", 5, 0.9).glow(0, -262, 90, "#ff8a3c", 0.9); });
  small(700, 330, 0.5, () => s.mountain(-190, 70, 330, 260, "#9a86a0", 0.24).mountain(20, 90, 340, 200, "#9a86a0", 0.2));
  small(560, 400, 0.5, () => s.mountain(-60, 30, 300, 200, "#a58c96", 0.2).pine(110, 60, 130));
  small(470, 300, 0.42, () => { for (const [x, y, h] of [[-120, 20, 190], [-30, -10, 230], [70, 10, 210], [150, 40, 170]] as const) s.deadTree(x, y, h, "#6b4a3c", x * 0.0006); s.ruin(70, 46, "#8a6248", -150, 170, 26); });
  // The first kilns, and the bridge that leads out of the country
  small(764, 640, 0.42, () => { s.dome(-120, 10, 210, 170, "#b5694c", 0.3, -0.4).dome(130, 20, 220, 170, "#b5694c").fern(-10, 30, 60, "#5f9a52").fern(-230, 30, 50, "#5f9a52").fern(250, 36, 54, "#5f9a52").group("translate(20 44) rotate(24)", () => s.bell(0, 0, 26, "#7f9a7c")); });
  s.cumulus(1330, 470, 190, 52, "#ffffff", "#a9d6de");
  small(1196, 456, 0.42, () => { s.obj("M20 -34L300 -84V-60L20 -4Z", "#a5764a").line("M20 -76Q160 -70 300 -132M60 -40v-32M110 -48v-30M160 -58v-34M210 -66v-38M260 -76v-44", 7, "#6b4a3c").box(4, -110, 26, 120, "#c4492d").line("M-150 24V-210", 14, "#8a5a3a").streamers(-150, -200, 14, -104, 4, 66, ["#e2542f", "#f2b33d", "#3a8492", "#fff3d8"]); });
  small(1130, 610, 0.42, () => s.house(0, 40, 330, { roof: "#8a5230", wall: "#e3bd84", wood: "#7a4528", noren: "#c4392b", bays: 5 }).barrel(200, 60, 50).nobori(-210, 60, 150, "#c4392b"));
  small(400, 616, 0.42, () => s.house(-150, -40, 210, { roof: TEAL }).tower(40, -40, 100, 300).house(190, -30, 220, { roof: RUST }).chimney(300, -60, 40, 130).house(-60, 60, 280, { roof: RUST, floors: 2, gable: true }).house(230, 70, 200, { roof: SLATE }).tree(-240, 60, 180, MAPLE).tree(360, 70, 170, AMBER));
  small(276, 470, 0.4, () => s.house(0, 0, 330, { roof: TEAL, gable: true }).fence(50, 50, "#a5683f", -230, 230, 34).dummy(-130, 60, 130).target(140, 20, 34));
  small(800, 300, 0.42, () => { for (let x = -210; x < 210; x += 38) s.obj(`M${x} 0v-90l17 -26l17 26v90Z`, "#7a4a3c"); s.tent(-90, 60, 230, 180, "#a5503c").tent(110, 70, 200, 150, "#5f4a72").fire(10, 90, 46, 0.6); });
  small(890, 520, 0.42, () => s.house(0, 40, 320, { roof: SLATE, wall: "#c98a6a" }).chimney(-90, -90, 60, 210).chimney(80, -90, 70, 250).rock(210, 50, 40, "#a5806c"));
  small(640, 760, 0.42, () => { for (const [x, y, h] of [[-220, 0, 230], [-130, -30, 260], [-40, 10, 240], [80, -30, 270], [170, 0, 230], [250, 20, 210]] as const) s.cedar(x, y, h, "#3f8a5a"); s.lanterns(-230, -80, 240, -90, 40, 6, 20, ["#ffb14a", "#f0602f"], 0.7).stoneLantern(0, 80, 50); });
  small(980, 730, 0.42, () => { for (const x of [-170, 170]) s.box(x - 26, -190, 52, 220, "#8fb3a4").box(x - 40, -206, 80, 26, "#8fb3a4"); s.torii(0, 40, 260, 230).steps(0, 30, 90, 90, 130, 3).bell(0, -40, 50).tree(260, 50, 190, "#5f9a6a"); });
  for (const [x, y, h] of [[210, 610, 70], [520, 520, 66], [330, 700, 74], [860, 640, 58], [1200, 540, 60], [1050, 560, 58], [720, 480, 58]] as const) s.tree(x, y, h, x % 3 ? LEAF : AMBER);
  // The other realms begin where the map ends
  s.cumulus(1420, 260, 420, 130, "#ffffff", "#a9d6de").cumulus(1500, 640, 460, 150, "#ffffff", "#a9d6de").cumulus(70, 180, 340, 110, "#ffffff", "#a9d6de").cumulus(90, 890, 380, 110, "#ffffff", "#a9d6de");
  return s.frame(0.24);
}

export const SCENES: Record<string, () => Scene> = {
  "rooftops-sky": rooftopsSky, rooftops, "rooftops-front": rooftopsFront,
  "village-sky": villageSky, "village-clouds": villageClouds, village, "village-wall": villageWall, "village-front": villageFront,
  academy, hall, archive, armoury, outfitter, "training-yard": trainingYard,
  "ash-road": ashRoad, "withered-wood": witheredWood, "old-dojo": oldDojo, "bandit-camp": banditCamp, forge, "lantern-valley": lanternValley, "old-temple": oldTemple, "kiln-heart": kilnHeart, map, ...OTHER_POSTERS,
  ...Object.fromEntries(Object.entries({ ...STORY_FIELDS, ...OTHER_FIELDS }).flatMap(([place, paint]) => {
    const [far, ground, front] = paint();
    return [[`field-${place}-far`, () => far], [`field-${place}`, () => ground], [`field-${place}-front`, () => front]];
  })),
  ...Object.fromEntries(Object.entries(LIGHTS).map(([place, paint]) => [`field-${place}-light`, paint])),
};
