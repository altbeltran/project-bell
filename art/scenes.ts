import { dark, light } from "../apps/web/src/art/pen.ts";
import { H, Scene, W } from "./brush.ts";

// Fighters stand with their feet at about 80% of the height, so every fight scene is open floor there.

function rooftops(): Scene {
  const s = new Scene(7, "#4b3058");
  s.sky([[0, "#0d0b1e"], [0.4, "#241a42"], [0.68, "#6b2f4d"], [0.86, "#c4553d"], [1, "#e88a4a"]]).stars(130, 460).moon(1130, 300, 168);
  s.cloud(560, 200, 520, "#4a2f5c", 0.5).cloud(1150, 420, 560, "#7d3b52", 0.55).cloud(-120, 380, 620, "#5a3054", 0.5);
  s.ridge(660, 210, s.far("#33204a", 0.55), 10).mist(520, 200, "#b8584a", 0.35).ridge(720, 150, s.far("#291a3e", 0.25), 14);
  s.tower(1130, 760, 230, 500, "#2a1a30", "#1f1530");
  for (const [x, w, y] of [[80, 210, 740], [300, 180, 730], [500, 220, 745], [720, 190, 735], [920, 200, 750], [1370, 220, 740], [1560, 200, 735]] as const) s.house(x, y, w, { floors: 1 + Number(w > 195), wall: s.far("#4a2c38", 0.25), roof: s.far("#2b1d3c", 0.12) });
  s.chimney(630, 760, 70, 210, "#33202f").chimney(1480, 770, 80, 250, "#33202f").mist(640, 180, "#d9743d", 0.22);
  for (const [x, w, y] of [[-20, 330, 870], [330, 300, 890], [650, 330, 880], [990, 300, 895], [1290, 300, 900]] as const) s.house(x, y, w, { floors: 1, wall: "#3b232f", roof: "#211632", lit: "#ffc676" });
  s.lanterns(120, 640, 620, 660, 34, 5, 13).lanterns(620, 660, 1010, 690, 26, 4, 12);
  // The roof in front, where somebody stands
  const tile = "#17102a";
  s.path("M860 900L1010 742Q1040 728 1090 730L1600 716V900Z", tile);
  for (let i = 0; i < 16; i++) s.line(`M${1050 + i * 38} 730L${960 + i * 52} 900`, 5, i % 3 ? "#0f0a1e" : light(tile, 0.12));
  for (let i = 1; i < 5; i++) s.line(`M${1010 - i * 36} ${742 + i * 38}Q1300 ${724 + i * 42} 1600 ${718 + i * 40}`, 3, "#0f0a1e", 0.8);
  s.line("M1000 746Q1040 726 1100 728L1600 714", 16, light(tile, 0.16)).line("M1004 738Q1040 720 1100 721L1600 707", 3.4, "#ffb469", 0.75);
  s.rect(0, 0, W * 0.6, H, s.linear([[0, "#0b0818", 0.78], [0.55, "#0b0818", 0.4], [1, "#0b0818", 0]], false));
  return s.frame(0.5);
}

function village(): Scene {
  const s = new Scene(21, "#5b3558");
  s.sky([[0, "#17122e"], [0.35, "#3a2350"], [0.62, "#8b3d50"], [0.8, "#dd7a48"], [1, "#e88a4a"]]).stars(70, 260).moon(410, 150, 62);
  s.cloud(820, 190, 520, "#6b3a5c", 0.5).cloud(60, 300, 460, "#8b4456", 0.45);
  s.ridge(560, 200, s.far("#3a2350", 0.4), 9).mist(430, 180, "#e08a58", 0.3).chimney(560, 600, 92, 290, s.far("#40263c", 0.3)).chimney(1080, 600, 100, 330, s.far("#40263c", 0.3)).chimney(690, 600, 66, 200, s.far("#40263c", 0.4));
  s.tower(812, 640, 190, 400, s.far("#3a2434", 0.2), s.far("#2a1b3a", 0.15));
  for (const [x, w] of [[640, 170], [985, 175], [500, 200], [1130, 205]] as const) s.house(x, 640, w, { floors: 2, wall: s.far("#5b3540", 0.22), roof: s.far("#2f2042", 0.18) });
  s.mist(560, 140, "#e58a52", 0.26).ground(636, "#5a3648", "#221730").road(805, 636, 90, 620, "#54405a");
  s.house(300, 712, 330, { floors: 2, wall: "#5a3340", roof: "#2a1c3c", sign: "#8c2f36" }).house(1320, 712, 340, { floors: 2, wall: "#563342", roof: "#2a1c3c", sign: "#2f5a63" });
  s.house(20, 800, 420, { floors: 2, wall: "#4a2b3a", roof: "#201534" }).house(1610, 800, 430, { floors: 2, wall: "#4a2b3a", roof: "#201534" });
  s.lanterns(150, 330, 560, 380, 40, 5, 17).lanterns(1050, 380, 1470, 320, 40, 5, 17).lanterns(430, 300, 1190, 290, 66, 7, 14);
  s.stoneLantern(520, 760, 44, "#6d5f78").stoneLantern(1100, 760, 44, "#6d5f78").banner(214, 470, 54, 150, "#a5382e").banner(1372, 470, 54, 150, "#a5382e");
  s.glow(805, 800, 520, "#ffb060", 0.28, 0.3);
  return s.frame(0.62);
}

function hall(): Scene {
  const s = new Scene(33, "#3a2236"), wood = "#5b3a33";
  s.rect(0, 0, W, H, s.linear([[0, "#1d1222"], [0.6, "#3b2430"], [1, "#25172a"]]));
  for (let i = 0; i < 17; i++) s.rect(i * 100, 0, 96, 660, i % 2 ? "#33202b" : "#38242e").line(`M${i * 100 + 97} 0V660`, 4, "#1c1120");
  for (const x of [170, 1150]) { s.glow(x + 140, 300, 380, "#ff9d45", 0.4); for (let i = 0; i < 2; i++) s.shoji(x + i * 146, 160, 138, 300, i ? "#ffc476" : "#ffcf8a", "#3a2028"); s.rect(x - 14, 144, 312, 16, wood).rect(x - 14, 460, 312, 18, wood); }
  // Shelves of scrolls, floor to beam
  for (const x of [560, 860]) for (let r = 0; r < 4; r++) {
    s.rect(x, 170 + r * 112, 230, 104, "#1f1322").rect(x - 8, 268 + r * 112, 246, 12, wood);
    for (let c = 0; c < 8; c++) if (s.random() > 0.14) { const cx = x + 18 + c * 28, cy = 252 + r * 112 - (c % 3) * 26; s.oval(cx, cy, 13, 13, ["#d9c49a", "#c4ab84", "#e6d6b4"][c % 3]!).oval(cx, cy, 5, 5, "#6d4a3a"); }
  }
  s.rect(0, 0, W, 66, dark(wood, 0.45)).rect(0, 66, W, 12, dark(wood, 0.7));
  for (const x of [40, 500, 1100, 1530]) s.rect(x - 22, 0, 44, 680, s.linear([[0, dark(wood, 0.5)], [0.7, wood], [1, light(wood, 0.25)]], false)).rect(x - 34, 78, 68, 26, wood);
  s.ground(640, "#5a3a3a", "#1d1224");
  for (let i = 0; i < 8; i++) s.line(`M0 ${644 + i * i * 4.6}H${W}`, 2.4, "#24151f", 0.8);
  for (let i = -8; i < 25; i++) s.line(`M${i * 100 + 50} 640L${(i * 100 + 50 - 800) * 2.1 + 800} 900`, 1.8, "#24151f", 0.5);
  s.banner(742, 96, 116, 300, "#a5382e").lantern(330, 124, 34).lantern(1280, 124, 34).lantern(530, 200, 22).lantern(1070, 200, 22).glow(800, 720, 620, "#ff9d45", 0.24, 0.3);
  return s.frame(0.78);
}

function trainingYard(): Scene {
  const s = new Scene(45, "#54406e");
  s.sky([[0, "#141634"], [0.45, "#3a3266"], [0.75, "#8a5577"], [1, "#d98d74"]]).stars(80, 280).moon(1240, 170, 74, "#fff0d2");
  s.cloud(140, 210, 480, "#5b4678", 0.55).cloud(900, 280, 520, "#7a5580", 0.5).ridge(560, 220, s.far("#352b58", 0.45), 9).ridge(590, 110, s.far("#2c2348", 0.25), 16, false);
  for (let i = 0; i < 9; i++) s.cedar(40 + i * 190 + s.random(-40, 40), 610, s.random(170, 270), s.far("#2f3a4a", 0.35));
  // The dojo
  s.rect(420, 470, 760, 130, s.linear([[0, "#33222f"], [1, "#5b3d42"]]));
  for (let i = 0; i < 6; i++) s.glow(492 + i * 122, 540, 110, "#ffb45c", 0.22).shoji(446 + i * 122, 490, 100, 106, i % 4 === 1 ? "#5b4450" : "#ffc87e", "#3a2530");
  for (let i = 0; i < 7; i++) s.rect(424 + i * 122, 466, 14, 138, "#3a2530");
  s.roof(800, 474, 860, 116, "#2d2748").roof(800, 372, 470, 82, "#2d2748").rect(400, 600, 800, 22, "#6d4e4a").rect(380, 622, 840, 18, "#4a3440");
  s.ground(636, "#8a6d68", "#3a2c42");
  s.fence(650, 118, "#5b4048", 0, 368).fence(650, 118, "#5b4048", 1240, W);
  for (let i = 0; i < 46; i++) s.oval(s.random(0, W), s.random(660, 890), s.random(20, 90), s.random(1.5, 4), i % 2 ? "#a38680" : "#5a4452", 0.4);
  s.tree(190, 700, 460, "#2e1d2c", "#c4513f").tree(1470, 690, 380, "#2e1d2c", "#d9803f");
  s.stoneLantern(420, 712, 40, "#7a6f88").stoneLantern(1190, 712, 40, "#7a6f88").lanterns(300, 420, 430, 440, 16, 2, 15).lanterns(1180, 440, 1330, 410, 16, 2, 15);
  for (let i = 0; i < 40; i++) s.path(`M${s.random(0, W)} ${s.random(180, 890)}q8 -9 16 0q-8 7 -16 0Z`, i % 2 ? "#d9603f" : "#e8a04a", 0.85);
  return s.frame(0.6);
}

function ashRoad(): Scene {
  const s = new Scene(58, "#6b3548");
  s.sky([[0, "#120e22"], [0.35, "#3a1d3c"], [0.6, "#8c3440"], [0.76, "#e0683a"], [1, "#ffb45c"]]).stars(60, 220);
  // The volcano, awake
  s.glow(810, 400, 330, "#ff7a2d", 0.5).path("M533 640L744 406Q763 398 774 409L794 402Q812 399 829 406L856 402L1116 640Z", s.far("#3a1f36", 0.18)).path("M774 409L794 402Q812 399 829 406L820 448L837 510L806 566L814 491L789 448Z", "#ff8a3d", 0.9).path("M806 411L816 409L809 448L822 491L811 528L812 485L800 448Z", "#ffe09a", 0.9);
  for (let i = 0; i < 6; i++) s.cloud(720 + i * 46 - i * i * 5, 384 - i * 34, 190 + i * 70, "#4a2438", 0.5);
  s.ridge(620, 110, s.far("#33192c", 0.3), 18).mist(500, 190, "#ff9a55", 0.35).ridge(652, 60, "#2f1a2c", 22, false);
  s.ground(640, "#4a2b38", "#170f1e").road(800, 640, 60, 900, "#4e3542");
  for (const [x, h] of [[150, 380], [1430, 420], [330, 250], [1220, 230]] as const) s.tree(x, h > 300 ? 730 : 672, h, h > 300 ? "#170e1a" : "#2a1828");
  for (const [x, y, r] of [[90, 760, 60], [1500, 780, 80], [420, 690, 26], [1120, 690, 30], [1330, 720, 40], [250, 720, 34]] as const) s.rock(x, y, r, "#2e1f30");
  for (const d of ["M60 820L190 800L250 830L380 812", "M1240 800L1330 826L1440 806L1560 840", "M470 700L520 712L570 704"]) s.line(d, 11, "#8c2a14", 0.7).line(d, 5, "#ff8a3d").line(d, 2, "#ffe09a");
  // A signpost with its bells cut away
  s.rect(536, 520, 14, 190, "#2a1a24").path("M470 536L640 528L664 548L640 570L470 566Z", "#4a3038").line("M500 552H610", 4, "#8a6a5a").line("M490 566V588M520 567V584", 2.4, "#8a6a5a").stoneLantern(1050, 706, 38, "#5b4a5c");
  return s.frame(0.66);
}

function forge(): Scene {
  const s = new Scene(63, "#3a2032");
  s.rect(0, 0, W, H, s.linear([[0, "#130d1c"], [0.7, "#33202e"], [1, "#1a111f"]]));
  for (let r = 0; r < 11; r++) for (let c = -1; c < 15; c++) s.rect(c * 118 + (r % 2) * 59, r * 60, 114, 56, dark("#4a3440", s.random(0.15, 0.55)));
  // A torn roof lets the moon in
  s.path("M930 0L1000 70L1060 40L1130 130L1240 60L1300 120L1420 0Z", "#26304f").stars(0, 0).glow(1180, 60, 150, "#b8c8ff", 0.4).path("M1000 70L1060 40L1130 130L1240 60L1300 120L1130 740L620 740Z", s.linear([[0, "#b8c8ff", 0.3], [1, "#b8c8ff", 0]]));
  s.line("M930 0L1000 70L1060 40L1130 130L1240 60L1300 120L1420 0", 12, "#1a1020");
  // The furnace
  s.glow(420, 500, 620, "#ff7a2d", 0.55).path("M190 660V360Q200 210 420 200Q640 210 650 360V660Z", "#57404a").path("M250 660V392Q260 272 420 266Q580 272 590 392V660Z", "#1c0d12");
  for (let i = 0; i < 13; i++) { const a = Math.PI + (i * Math.PI) / 12, x = 420 + Math.cos(a) * 200, y = 410 + Math.sin(a) * 180; s.path(`M${x - 26} ${y - 18}h52v36h-52Z`, i % 2 ? "#6d5158" : "#4a343e"); }
  s.path("M262 660C250 560 300 540 310 460C350 510 352 540 372 560C380 500 410 470 400 410C460 470 456 520 470 556C490 530 492 500 490 480C540 540 580 580 578 660Z", "#e0521f").path("M310 660C306 600 340 590 350 540C376 570 380 590 396 604C404 560 426 540 424 500C462 550 462 580 478 602C500 620 530 630 530 660Z", "#ff9a3d").path("M362 660C360 624 386 616 394 588C416 604 420 616 432 624C440 604 446 590 446 580C474 610 480 630 480 660Z", "#ffe4a0");
  for (const [x, y, z] of [[760, 260, 14], [880, 190, 12], [1330, 300, 15], [1450, 220, 12]] as const) s.chain(x, 0, y, z, "#6b5a68");
  s.path("M730 262h60l-10 40h-40Z M1300 316h60l-10 40h-40Z", "#4a3c4a").path("M1300 316h60l-3 12h-54Z", "#ff8a3d");
  for (const [x, l] of [[960, 90], [1000, 130], [1040, 80], [1500, 120], [1546, 90]] as const) s.line(`M${x} 330v${l}`, 9, "#5f4636").path(`M${x - 20} ${330 + l}h40v26h-40Z`, "#7b7288");
  s.rect(930, 318, 140, 14, "#3a2630").rect(1470, 318, 110, 14, "#3a2630");
  s.ground(650, "#4a3340", "#150e1a");
  for (let i = 0; i < 70; i++) s.oval(s.random(0, W), s.random(660, 890), s.random(8, 50), s.random(2, 6), i % 3 ? "#2a1a28" : "#6b4a4a", 0.5);
  // Anvil, spilled slag, broken swords
  s.path("M1240 690h170l26 -40h-60l-14 -20h-120l-60 14q20 26 58 30Z M1286 690h84l20 50h-124Z", "#3f3a50").path("M1182 644l60 -14h120l14 20h60l-6 10h-240Z", "#77718c");
  for (const [x, a] of [[1130, -14], [1168, 6], [150, 10], [110, -8]] as const) s.path(`M${x} 720l${a} -120l8 -14l6 14l${-a + 2} 120Z`, "#8a88a0").rect(x - 8, 700, 34, 8, "#8c6a3a");
  s.line("M590 672L700 690L770 680L880 712", 15, "#8c2a14", 0.8).line("M590 672L700 690L770 680L880 712", 7, "#ff8a3d").line("M590 672L700 690L770 680", 3, "#ffe09a").glow(500, 700, 560, "#ff7a2d", 0.34, 0.26);
  return s.frame(0.66);
}

function lanternValley(): Scene {
  const s = new Scene(72, "#3a5a6b");
  s.sky([[0, "#0c1428"], [0.45, "#1f3a52"], [0.8, "#4a7480"], [1, "#7a9a8e"]]).stars(110, 340).moon(420, 180, 86, "#f2f4e2");
  s.ridge(560, 260, s.far("#23394e", 0.45), 9).mist(400, 260, "#8fb5b0", 0.4);
  for (let i = 0; i < 16; i++) s.cedar(i * 108 + s.random(-30, 30), 640, s.random(280, 420), s.far("#20404a", 0.42));
  s.mist(480, 200, "#9ac0b4", 0.42);
  for (let i = 0; i < 26; i++) { const x = s.random(180, 1420), y = s.random(330, 600); s.lantern(x, y, s.random(6, 12), "#ffa54a"); }
  for (const [x, h] of [[90, 720], [300, 600], [1290, 620], [1510, 760]] as const) s.cedar(x, 720, h, "#17303a");
  s.ground(650, "#35565a", "#0f1a26").path("M0 730C300 690 420 700 640 676C760 664 880 664 960 654L1020 652C960 680 980 720 1200 760C1380 792 1500 800 1600 850V900H0Z", "#2a4a54");
  // The stream carries the light away
  s.path("M900 652C820 690 980 730 860 780C760 830 700 860 690 900H1090C1080 840 1160 800 1100 750C1040 710 960 690 990 652Z", s.linear([[0, "#7fb0b0"], [1, "#1f3f52"]]));
  for (let i = 0; i < 16; i++) s.line(`M${s.random(800, 1000)} ${680 + i * 13}h${s.random(30, 110)}`, 2.6, i % 3 ? "#bfe0d6" : "#ffc676", 0.55);
  // The great lantern
  s.line("M1210 720V300Q1210 250 1150 250H1120", 26, "#1c2430").line("M1128 254V290", 5, "#1c2430").glow(1128, 366, 300, "#ffa54a", 0.55).lantern(1128, 366, 70);
  for (const [x, y, z] of [[470, 720, 46], [620, 690, 30], [330, 780, 58], [1370, 760, 50]] as const) s.stoneLantern(x, y, z, "#5b7078");
  for (let i = 0; i < 20; i++) s.grass(s.random(0, W), s.random(700, 890), s.random(26, 50), i % 2 ? "#1a333a" : "#3f6a62");
  for (let i = 0; i < 34; i++) { const x = s.random(0, W), y = s.random(400, 840); s.glow(x, y, 16, "#ffe08a", 0.7).oval(x, y, 2.4, 2.4, "#fff6cf"); }
  return s.frame(0.6);
}

function kilnHeart(): Scene {
  const s = new Scene(88, "#5a1f28");
  s.rect(0, 0, W, H, s.linear([[0, "#0d0713"], [0.4, "#3a1420"], [0.68, "#a8341c"], [1, "#2a0e16"]])).glow(800, 520, 760, "#ff6a1f", 0.6);
  // The first bell, cracked, half sunk in the fire
  s.bell(800, 360, 250, "#7a4a2a").line("M812 150L790 240L830 310L800 400L836 470", 12, "#1c0a10").line("M812 150L790 240L830 310L800 400L836 470", 5, "#ff8a3d");
  s.path("M0 0H1600V120L1540 210L1490 110L1430 260L1370 90L1290 170L1220 60L1130 130L1050 40L930 90L820 30L700 96L600 44L520 140L440 70L360 200L300 90L230 270L160 120L90 230L0 130Z", "#160b18");
  for (const [x, w, a] of [[110, 180, 0.1], [360, 110, 0.32], [1240, 110, 0.32], [1490, 190, 0.1]] as const) {
    const c = s.far("#2a1622", a);
    s.path(`M${x - w * 0.42} 0L${x - w * 0.34} 300L${x - w * 0.46} 700H${x + w * 0.5}L${x + w * 0.36} 300L${x + w * 0.44} 0Z`, c).path(`M${x + (x < 800 ? w * 0.16 : -w * 0.42)} 0L${x + (x < 800 ? w * 0.14 : -w * 0.34)} 300L${x + (x < 800 ? w * 0.22 : -w * 0.46)} 700H${x + (x < 800 ? w * 0.5 : -w * 0.2)}L${x + (x < 800 ? w * 0.36 : -w * 0.16)} 300L${x + (x < 800 ? w * 0.44 : -w * 0.2)} 0Z`, "#ff7a2d", 0.24);
    s.line(`M${x - w * 0.3} 200L${x} 230L${x + w * 0.1} 330L${x + w * 0.02} 460`, 5, "#ff8a3d", 0.8);
  }
  for (const [x, y] of [[520, 300], [610, 210], [1010, 240], [1100, 330]] as const) s.chain(x, 0, y, 15, "#3a2430");
  s.path("M0 610C200 590 400 640 640 620S1100 600 1300 626S1500 604 1600 616V700H0Z", s.linear([[0, "#ffe09a"], [0.3, "#ff8a3d"], [1, "#c4371a"]]));
  for (let i = 0; i < 22; i++) s.oval(s.random(0, W), s.random(622, 676), s.random(20, 90), s.random(3, 8), i % 2 ? "#fff1c4" : "#d8431f", 0.7);
  s.path("M0 690L160 672L330 688L520 668L760 684L980 666L1200 686L1410 670L1600 690V900H0Z", s.linear([[0, "#4a2430"], [1, "#12080f"]])).line("M0 690L160 672L330 688L520 668L760 684L980 666L1200 686L1410 670L1600 690", 5, "#ff9a4a", 0.9);
  for (const d of ["M120 700L200 760L170 820L290 880", "M700 690L760 742L720 790", "M1360 690L1300 760L1390 810L1350 890", "M980 680L1030 730L1000 770L1090 830"]) s.line(d, 12, "#7a1d12", 0.8).line(d, 5, "#ff8a3d").line(d, 2, "#ffe09a");
  for (const [x, y, r] of [[60, 770, 80], [1540, 780, 90], [300, 730, 30], [1260, 724, 34]] as const) s.rock(x, y, r, "#2a1620");
  return s.frame(0.62);
}

export const SCENES: Record<string, () => Scene> = { rooftops, village, hall, "training-yard": trainingYard, "ash-road": ashRoad, forge, "lantern-valley": lanternValley, "kiln-heart": kilnHeart };
