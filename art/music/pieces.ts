import type { Piece, Studio } from "./studio.ts";

// The music of the game, written for this game. One melody runs through all of it: slow on the main menu, in daylight in
// the village, at full speed in a fight. Everything stays close to the five notes that the sounds are tuned to (D F G A C),
// so a blow never clashes with a melody. How notes are written is explained in studio.ts.
// After every change: npm run music, and listen on /gallery.html?show=music.

/** The melody of the game, over Dm Bb F C, Dm Bb Gm Am. */
const THEME = `A4:.5 D5^:1 E5:.5 F5^:1.5 E5:.5 | D5:2 F5:1 G5:1 | A5~^:2 G5:.5 F5:.5 G5:1 | E5:2.5 C5:.5 D5:.5 E5:.5 |
  D5:.5 F5:.5 A5~^:1.5 G5:.5 F5:.5 E5:.5 | F5:1.5 D5:.5 D5:1 F5:1 | G5:1 A5:.5 Bb5^:1 A5:.5 G5:1 | A5~:3 -:1`;
/** And how it goes on, over Bb C Dm (Dm C), Bb C Dm Dm. */
const ANSWER = `D5:1 F5:1 Bb5^:1.5 A5:.5 | G5:1.5 E5:.5 G5:2 | A5~^:1.5 F5:.5 D5:1 F5:1 | A5:1 G5:.5 F5:.5 E5:1 C5:1 |
  D5:1 F5:1 D6~^:1.5 C6:.5 | C6:1 Bb5:.5 A5:.5 G5:1 E5:1 | F5:.5 E5:.5 D5~:3 | -:4`;

// ───────────── Main menu ─────────────

const title: Piece = {
  tempo: 92, hall: 2.6,
  seats: {
    drums: { voice: "drums", level: -7, hall: 0.3 }, bass: { voice: "bass", level: -11, hall: 0.05, yields: true }, bell: { voice: "bell", level: -13, hall: 0.5 },
    koto: { voice: "koto", level: -9, side: -0.3, hall: 0.35 }, shamisen: { voice: "shamisen", level: -13, side: 0.35, hall: 0.25 }, flute: { voice: "flute", level: -5, side: 0.08, hall: 0.5, air: 1.2 },
    strings: { voice: "strings", level: -12, hall: 0.45, swell: 2.2, bright: 0.8 }, violins: { voice: "strings", level: -9, hall: 0.4, bright: 1.05 }, choir: { voice: "choir", level: -15, hall: 0.6, swell: 1.6 }, air: { voice: "air", level: -21, hall: 0.4 },
  },
  opening: [], round: ["night", "theme", "roofs", "theme"],
  parts: {
    // The town lies in the dark. A bell, a few drops of koto, and somebody who plays far away
    night: { bars: 8, chords: "Dm | Dm | Bb | C | Dm | Gm | Bb | Am", write: (s: Studio) => {
      s.tune("bell", "D3:4 | -:4 | -:4 | -:4 | D3:4 | -:4 | -:4 | -:4", { hard: 0.9 });
      s.hold("strings", { voices: 4, around: 57, hard: 0.5 });
      s.arp("koto", "0 2 4 5 7 5 4 2", { base: 50, hard: 0.62 });
      s.tune("flute", "-:4 | -:1 A4~:1 D5:2 | F5~:2.5 E5:.5 D5:1 | E5:2 C5:2 | -:4 | D5~:1.5 F5:.5 G5:2 | F5:1 D5:1 C5:1 D5:1 | A4~:4", { hard: 0.6 });
      s.tune("bass", "D2:4 | D2:4 | Bb1:4 | C2:4 | D2:4 | G1:4 | Bb1:2 Bb1:2 | A1:2 A1:2", { hard: 0.6 });
      s.drum("great", "X............... | ................ | ................ | ..........o.x...", { hard: 0.7 });
      s.drum("rice", "....o.......o.o.", { hard: 0.6, from: 4 }); s.rise(1);
    } },
    theme: { bars: 8, chords: "Dm | Bb | F | C | Dm | Bb | Gm | Am", write: (s) => {
      s.tune("flute", THEME, { hard: 0.82 }); s.tune("violins", THEME, { hard: 0.5, up: -12 });
      s.hold("strings", { voices: 4, around: 58, hard: 0.6 }); s.hold("choir", { voices: 3, around: 60, hard: 0.5, from: 4 });
      s.arp("koto", "0 3 4 5 7 5 4 3", { base: 50, hard: 0.6 });
      s.roots("bass", "X-----x-X---X---", { hard: 0.8 });
      s.drum("crash", "X............... | ................ | ................ | ................", { hard: 0.5 });
      s.drum("great", "X.......x.X....."); s.drum("taiko", "....x..o....x.o. | ....x..o..x.x.xx"); s.drum("rice", "x.o.x.o.x.o.x.oo", { hard: 0.7 }); s.drum("crack", "............x...", { hard: 0.5 });
    } },
    // Somebody is running over the roofs
    roofs: { bars: 8, chords: "Bb | C | Dm | Dm C | Bb | C | Dm | Dm", write: (s) => {
      s.tune("violins", ANSWER, { hard: 0.72 }); s.tune("flute", ANSWER, { hard: 0.5 });
      s.hold("strings", { voices: 4, around: 58, hard: 0.6 }); s.hold("choir", { voices: 3, around: 64, hard: 0.6 });
      s.arp("shamisen", "0 2 3 2 4 2 3 2 5 2 4 2 3 2 4 2", { unit: 0.25, base: 50, hard: 0.55, to: 7 });
      s.arp("koto", "7 5 4 2 - - - -", { base: 50, hard: 0.7, from: 7 });
      s.roots("bass", "X---X---X---X-x-", { hard: 0.85, to: 7 }); s.tune("bass", "D2:4", { from: 7 });
      s.drum("crash", "X............... | ................ | ................ | ................", { hard: 0.6 });
      s.drum("great", "X.....x.X.......", { to: 7 }); s.drum("great", "X...............", { from: 7 }); s.drum("taiko", "....x.oo....x.xo", { to: 7 }); s.drum("crack", "....x.......x...", { hard: 0.6, to: 7 }); s.drum("shime", "x.oox.oox.oox.oo", { hard: 0.7, to: 7 });
      s.tune("bell", "D3:4", { from: 7, hard: 0.7 });
    } },
  },
};

// ───────────── Village ─────────────

/** The same rise as in the theme, but in daylight. */
const MORNING = `C5:1.5 A4:.5 C5:1 D5:1 | F5~:2 D5:1 C5:1 | D5:1.5 F5:.5 D5:1 C5:1 | G4:3 -:1 | C5:1.5 A4:.5 C5:1 D5:1 | F5~:1.5 G5:.5 A5:2 | G5:1 F5:.5 D5:.5 C5:1 D5:.5 C5:.5 | A4:.5 G4:.5 F4~:2 -:1`;
const village: Piece = {
  tempo: 84, hall: 2.1,
  seats: {
    drums: { voice: "drums", level: -15, hall: 0.3 }, bass: { voice: "bass", level: -11, hall: 0.08 }, chime: { voice: "chime", level: -24, side: 0.6, hall: 0.6 },
    koto: { voice: "koto", level: -6, side: -0.25, hall: 0.35 }, lead: { voice: "koto", level: -6, side: 0.15, hall: 0.35 }, shamisen: { voice: "shamisen", level: -15, side: 0.45, hall: 0.3 },
    flute: { voice: "flute", level: -5, side: 0.1, hall: 0.45, air: 1.1 }, strings: { voice: "strings", level: -14, hall: 0.45, swell: 2.5, bright: 0.7 }, violins: { voice: "strings", level: -11, hall: 0.4, swell: 1.3, bright: 0.85 },
  },
  opening: [], round: ["morning", "market", "shade", "errands"],
  parts: {
    morning: { bars: 8, chords: "F | Dm | Bb | C | F | Dm | Gm C | F", write: (s) => {
      s.tune("flute", MORNING, { hard: 0.68 });
      s.arp("koto", "0 2 3 4 5 4 3 2", { base: 53, hard: 0.62 });
      s.hold("strings", { voices: 3, around: 60, hard: 0.5 });
      s.roots("bass", "X-------X-----x-", { hard: 0.66 });
      s.drum("taiko", "x.......o.....o.", { hard: 0.5 }); s.drum("rice", "....x..o....x.o.", { hard: 0.8 }); s.drum("rim", "................ | ..........o.x...", { hard: 0.5 });
      s.tune("chime", "-:4 | -:4 | -:4 | -:2 C7:1 G6:1 | -:4 | -:4 | -:4 | -:1 F6:1 C7:2", { hard: 0.6 });
    } },
    market: { bars: 8, chords: "Bb | C | Am | Dm | Bb | C | F | F C", write: (s) => {
      const line = "D5:1 F5:1 G5:1 F5:1 | G5:1.5 A5:.5 G5:1 E5:1 | A5~:2 E5:1 G5:1 | F5:3 D5:.5 E5:.5 | F5:1 D5:1 F5:1 A5:1 | G5:1.5 F5:.5 E5:1 C5:1 | F5~:4 | -:2 C5:.5 D5:.5 F5:.5 G5:.5";
      s.tune("lead", line, { hard: 0.75 }); s.tune("violins", line, { hard: 0.55 });
      s.arp("koto", "0 3 2 3 4 3 2 3", { base: 53, hard: 0.5 }); s.hold("strings", { voices: 3, around: 60, hard: 0.55 });
      s.roots("bass", "X-----x-X---x---", { hard: 0.7 });
      s.drum("taiko", "x.....o.x...o...", { hard: 0.6 }); s.drum("rice", "x.o.x.o.x.o.x.oo", { hard: 0.7 }); s.drum("rim", "....x.......x..o", { hard: 0.6 }); s.drum("kane", "..............o.", { hard: 0.6 });
    } },
    // The quiet corner behind the temple
    shade: { bars: 8, chords: "Dm | Am | Bb | F | Gm | Dm | Bb | C", write: (s) => {
      s.tune("lead", "D5~:1.5 C5:.5 A4:2 | C5~:1 A4:.5 G4:.5 E4:2 | F4:1 G4:.5 A4:.5 D5:2 | C5~:3 -:1 | Bb4:1 D5:1 G5~:2 | F5:1 E5:.5 D5:.5 A4:2 | D5:1 C5:.5 Bb4:.5 F4:1 Bb4:1 | G4:1 C5:1 D5:1 E5:1", { hard: 0.7 });
      s.tune("flute", "-:4 | -:4 | -:4 | -:1 A5~:1 G5:1 F5:1 | G5~:3 -:1 | -:4 | F5~:2 D5:2 | E5:3 -:1", { hard: 0.5 });
      s.arp("koto", "0 - 2 - 4 - 3 -", { base: 50, hard: 0.45 }); s.hold("strings", { voices: 4, around: 58, hard: 0.5 });
      s.roots("bass", "X---------------", { hard: 0.55 }); s.drum("rice", "............o...", { hard: 0.6 }); s.drum("great", "o...............", { hard: 0.5, from: 4 });
      s.tune("chime", "-:3 A6:1 | -:4 | -:2 F6:2 | -:4 | -:4 | -:3 D7:1 | -:4 | -:4", { hard: 0.6 });
    } },
    errands: { bars: 8, chords: "F | Dm | Bb | C | F | Dm | Gm C | F", write: (s) => {
      s.tune("lead", MORNING, { hard: 0.78 });
      s.tune("violins", "A4:2 C5:2 | A4:3 F4:1 | F4:2 Bb4:2 | E4:2 G4:2 | A4:2 F4:2 | D5:2 C5:2 | Bb4:2 G4:2 | A4:3 -:1", { hard: 0.5 });
      s.arp("shamisen", "- 2 - 3 - 2 - 4", { base: 53, hard: 0.55 }); s.arp("koto", "0 2 3 4 5 4 3 2", { base: 53, hard: 0.42 }); s.hold("strings", { voices: 3, around: 60, hard: 0.45 });
      s.roots("bass", "X---x---X---x-x-", { hard: 0.7 });
      s.drum("taiko", "x.....o.x...o.o.", { hard: 0.65 }); s.drum("rice", "x.o.x.o.x.o.x.oo", { hard: 0.8 }); s.drum("rim", "....x.......x...", { hard: 0.6 }); s.drum("shime", "..o...o...o...oo", { hard: 0.5 });
      s.tune("flute", "-:4 | -:4 | -:4 | -:1 G5:.5 A5:.5 C6~:2 | -:4 | -:4 | -:4 | -:1 C6:.5 A5:.5 F5~:2", { hard: 0.45 });
    } },
  },
};

// ───────────── A fight ─────────────

const RIFF = `D4^:.5 D4':.25 F4:.25 G4:.5 A4^:.5 G4:.5 F4:.5 G4:.25 F4:.25 D4:.5 | C4:.5 D4:.5 F4:.5 D4:.5 C5^:.5 A4:.5 G4:.25 A4:.25 F4:.5 |
  D4^:.5 D4':.25 F4:.25 Bb4:.5 A4^:.5 F4:.5 D4:.5 F4:.5 G4:.5 | G4^:.5 E4':.25 G4:.25 C5:.5 D5^:.5 C5:.5 A4:.5 G4:.5 E4:.5 |
  D4^:.5 D4':.25 F4:.25 G4:.5 A4^:.5 G4:.5 F4:.5 G4:.25 F4:.25 D4:.5 | F4:.5 G4:.5 A4:.5 C5:.5 D5~^:1 C5:.5 A4:.5 |
  Bb4^:.5 A4:.25 G4:.25 F4:.5 D4:.5 F4:.5 G4:.5 A4:.5 Bb4:.5 | C5^:.5 D5:.25 E5:.25 G4:.5 C5:.5 E5^:.5 G5:.5 E5:.5 C5:.5`;
const GALLOP = "X-xxx-xxX-xxx-X-";
/** Two guitars that never play exactly the same are wider than one. */
const both = (act: (seat: string) => void): void => { act("left"); act("right"); };
const beat = (s: Studio, from = 0, to = s.bars): void => {
  s.drum("great", "X.....x.X..x.... | X.....x.X.....x.", { from, to }); s.drum("crack", "....X.......X...", { from, to }); s.drum("taiko", "..x....o..x..o.x | ..x....o..x.x.xx", { from, to }); s.drum("shime", "x.oxx.oxx.oxx.oo", { hard: 0.8, from, to }); s.drum("rice", "x.x.x.x.x.x.x.x.", { hard: 0.7, from, to });
};
const fill = (s: Studio, bar: number): void => { s.drum("taiko", "X.X.x.X.........", { from: bar, to: bar + 1 }); s.drum("high", "........X.xxXxXx", { from: bar, to: bar + 1 }); s.drum("great", "X.......X...X...", { from: bar, to: bar + 1 }); };
const battle: Piece = {
  tempo: 138, hall: 1.5,
  seats: {
    drums: { voice: "drums", level: -6.5, hall: 0.16 }, bass: { voice: "bass", level: -9, hall: 0.03, yields: true }, left: { voice: "steel", level: -14, side: -0.85, hall: 0.08, drive: 7, yields: true }, right: { voice: "steel", level: -14, side: 0.85, hall: 0.08, drive: 7, yields: true },
    shamisen: { voice: "shamisen", level: -8, side: 0.18, hall: 0.18 }, koto: { voice: "koto", level: -14, side: -0.4, hall: 0.25 }, flute: { voice: "flute", level: -6, side: 0.05, hall: 0.32, air: 1.1, bright: 1.25 },
    violins: { voice: "strings", level: -9, hall: 0.28, bright: 1.15 }, cellos: { voice: "strings", level: -12, hall: 0.2, bright: 1 }, strings: { voice: "strings", level: -15, hall: 0.35, swell: 1.5 }, horns: { voice: "horns", level: -12, hall: 0.3 }, choir: { voice: "choir", level: -17, hall: 0.45 }, air: { voice: "air", level: -19, hall: 0.2 },
  },
  opening: ["drawn"], round: ["riff", "theme", "riff", "drums", "climb", "answer"],
  parts: {
    drawn: { bars: 4, chords: "Dm | Dm | Bb | C", write: (s) => {
      s.drum("great", "X.......X....... | X.......X...x... | X...X...X...X... | X.X.X.X.X.X.X.X."); s.drum("crash", "X............... | ................ | ................ | ................"); s.roll("shime", { from: 2 }); s.drum("taiko", "............x.xx | ..........x.x.xx"); s.roll("crack", { from: 3, unit: 0.25 }); s.rise(3);
      s.tune("shamisen", RIFF.split("|").slice(0, 2).join("|")); s.tune("shamisen", RIFF.split("|").slice(6, 8).join("|"), { from: 2, hard: 0.9 });
      both((g) => s.roots(g, "X---------------", { low: 38, power: true, from: 2 })); s.roots("bass", "X---------------", { from: 2 }); s.hold("strings", { voices: 4, around: 62, from: 1, hard: 0.7 });
    } },
    riff: { bars: 8, chords: "Dm | Dm | Bb | C | Dm | Dm | Bb | C", write: (s) => {
      s.tune("shamisen", RIFF, { hard: 0.85 }); s.tune("cellos", RIFF.split("|").slice(4).join("|"), { from: 4, hard: 0.75 });
      both((g) => s.roots(g, GALLOP, { low: 38, power: true })); s.roots("bass", "X-xxx-xxX-xxx-x-", { hard: 0.9 });
      s.drum("crash", "X............... | ................ | ................ | ................", { hard: 0.8 }); beat(s, 0, 7); fill(s, 7); s.drum("crack", "....X...........", { from: 7 });
      s.tune("horns", "-:4 | -:4 | D4:2 F4:2 | E4:2 G4:2 | -:4 | -:4 | F4:2 Bb4:2 | C5~:3 -:1", { hard: 0.75 }); s.hold("strings", { voices: 3, around: 65, hard: 0.6, from: 4 });
    } },
    theme: { bars: 8, chords: "Dm | Bb | F | C | Dm | Bb | Gm | Am", write: (s) => {
      s.tune("flute", THEME, { hard: 0.9 }); s.tune("violins", THEME, { hard: 0.72 }); s.tune("horns", THEME, { hard: 0.55, up: -12 });
      both((g) => s.roots(g, "X-------X-----X-", { low: 38, power: true })); s.roots("bass", "X-xxx-xxX-xxX-xx", { hard: 0.9 });
      s.arp("shamisen", "0 2 3 2 4 2 3 2 5 2 4 2 3 2 4 2", { unit: 0.25, base: 50, hard: 0.5 }); s.hold("strings", { voices: 4, around: 60, hard: 0.65 }); s.hold("choir", { voices: 3, around: 65, hard: 0.6, from: 4 });
      s.drum("crash", "X............... | ................ | ................ | ................"); beat(s, 0, 7); fill(s, 7);
    } },
    // Only the drums, and somebody who shows what a shamisen can do
    drums: { bars: 8, chords: "D5 | D5 | D5 | D5 | Bb | Bb | C | C", write: (s) => {
      s.drum("great", "X..X..X.X..X.... | X..X..X.X...X.X."); s.drum("taiko", "..x..x..xx.x.xx. | ..x..x..x.xx.xxx"); s.drum("high", "................ | ............x.xx | ................ | ....x.xx....x.xx"); s.drum("rim", "x.xx.xx.x.xx.xx.", { hard: 0.8 }); s.drum("crash", "X...............", { to: 1, hard: 0.8 }); s.drum("shime", "x.ooxoo.x.ooxoox", { from: 4 }); s.drum("crack", "....x.......x...", { from: 4, hard: 0.7 });
      s.tune("shamisen", "-:4 | -:4 | D5^:.25 C5:.25 A4:.25 G4:.25 A4^:.25 G4:.25 F4:.25 D4:.25 F4^:.5 G4:.5 A4~:1 | C5^:.25 A4:.25 C5:.25 D5:.25 F5^:.5 D5:.5 C5:.25 A4:.25 G4:.25 F4:.25 D4:1 | F4^:.25 G4:.25 A4:.25 Bb4:.25 D5^:.5 Bb4:.5 A4:.25 Bb4:.25 A4:.25 G4:.25 F4:1 | D5^:.25 F5:.25 D5:.25 Bb4:.25 D5^:.25 Bb4:.25 A4:.25 F4:.25 G4:.5 A4:.5 Bb4:1 | C5^:.25 D5:.25 E5:.25 D5:.25 C5^:.25 D5:.25 C5:.25 A4:.25 G4^:.5 C5:.5 E5~:1 | G5^:.25 E5:.25 D5:.25 C5:.25 E5^:.25 D5:.25 C5:.25 A4:.25 C5^:.25 A4:.25 G4:.25 E4:.25 G4:1", { hard: 0.92 });
      s.tune("cellos", "D3^:.5 D3':.5 A3:.5 D3':.5 Bb3^:.5 A3:.5 G3:.5 A3:.5 | D3^:.5 D3':.5 A3:.5 D3':.5 C4^:.5 A3:.5 G3:.5 F3:.5 | D3^:.5 D3':.5 A3:.5 D3':.5 Bb3^:.5 A3:.5 G3:.5 A3:.5 | D3^:.5 D3':.5 A3:.5 D3':.5 C4^:.5 A3:.5 G3:.5 F3:.5 | Bb2^:.5 Bb2':.5 F3:.5 Bb2':.5 D4^:.5 Bb3:.5 F3:.5 Bb2:.5 | Bb2^:.5 Bb2':.5 F3:.5 Bb2':.5 D4^:.5 Bb3:.5 G3:.5 F3:.5 | C3^:.5 C3':.5 G3:.5 C3':.5 E4^:.5 C4:.5 G3:.5 C3:.5 | C3^:.5 C3':.5 G3:.5 C3':.5 E4^:.5 G4:.5 E4:.5 C4:.5", { hard: 0.8 });
      s.roots("bass", "X-----------X---", { to: 4 }); s.roots("bass", "X---X---X---X-X-", { from: 4 }); both((g) => s.roots(g, "X---------------", { low: 38, power: true, from: 4 })); s.rise(2);
    } },
    climb: { bars: 8, chords: "Gm | Am | Bb | C | Gm | Am | Bb | C", write: (s) => {
      const line = "D5:2 G5~:2 | E5:3 C5:1 | F5:2 Bb5~:2 | G5:3 E5:1 | Bb5^:2 A5:1 G5:1 | A5:2 G5:1 E5:1 | F5:1 G5:1 A5:1 Bb5:1 | C6~^:3 -:1";
      s.tune("violins", line, { hard: 0.75 }); s.tune("flute", line.split("|").slice(4).join("|"), { from: 4, hard: 0.8 });
      s.arp("cellos", "0 1 2 1 3 1 2 1", { base: 43, hard: 0.7 }); s.arp("shamisen", "0 2 3 2 4 2 3 2", { unit: 0.5, base: 55, hard: 0.6 }); s.hold("strings", { voices: 4, around: 60, hard: 0.6 }); s.hold("horns", { voices: 2, around: 55, hard: 0.6, from: 4 }); s.hold("choir", { voices: 3, around: 65, hard: 0.7, from: 4 });
      s.roots("bass", "X---X---X---X---"); both((g) => { s.roots(g, "X---------------", { low: 38, power: true, to: 4 }); s.roots(g, "x.x.x.x.x.x.x.x.", { low: 38, power: true, from: 4, to: 6 }); s.roots(g, GALLOP, { low: 38, power: true, from: 6 }); });
      s.drum("great", "X.......X......."); s.drum("taiko", "x...x...x...x.x.", { to: 4 }); s.drum("taiko", "x.x.x.x.x.x.x.xx", { from: 4 }); s.drum("shime", "x.o.x.o.x.o.x.oo"); s.drum("crack", "........X.......", { to: 6 }); s.roll("crack", { from: 6 }); s.rise(4);
    } },
    answer: { bars: 8, chords: "Bb | C | Dm | Dm C | Bb | C | Dm | Dm", write: (s) => {
      s.tune("violins", ANSWER, { hard: 0.8 }); s.tune("flute", ANSWER, { hard: 0.85 }); s.tune("horns", ANSWER, { hard: 0.6, up: -12 });
      both((g) => s.roots(g, "X-------X-----X-", { low: 38, power: true, to: 6 })); both((g) => s.roots(g, GALLOP, { low: 38, power: true, from: 6 })); s.roots("bass", "X-xxx-xxX-xxX-xx", { hard: 0.9 });
      s.hold("strings", { voices: 4, around: 60, hard: 0.7 }); s.hold("choir", { voices: 3, around: 65, hard: 0.75, to: 7 }); s.arp("koto", "0 2 3 5 7 5 3 2", { unit: 0.25, base: 62, hard: 0.5, to: 7 });
      s.drum("crash", "X............... | ................ | ................ | ................"); beat(s, 0, 7); fill(s, 7);
      s.tune("shamisen", "D4^:.5 D4':.25 F4:.25 G4:.5 A4^:.5 C5:.5 A4:.25 G4:.25 F4:.25 G4:.25 D4:.5", { from: 7, hard: 0.9 });
    } },
  },
};

// ───────────── A boss ─────────────

const TREAD = "D3^:.5 D3':.5 Eb3:.5 D3':.5 F3^:.5 D3':.5 Eb3:.5 C3:.5";
const again = (bar: string, n: number): string => Array.from({ length: n }, () => bar).join(" | ");
const boss: Piece = {
  tempo: 108, hall: 2.6,
  seats: {
    drums: { voice: "drums", level: -6.5, hall: 0.3 }, bass: { voice: "bass", level: -9, hall: 0.05, yields: true }, left: { voice: "steel", level: -14, side: -0.85, hall: 0.1, drive: 9, yields: true }, right: { voice: "steel", level: -14, side: 0.85, hall: 0.1, drive: 9, yields: true }, bell: { voice: "bell", level: -12, hall: 0.5 },
    cellos: { voice: "strings", level: -9, hall: 0.28, bright: 1.05 }, violins: { voice: "strings", level: -9, hall: 0.4, bright: 1 }, strings: { voice: "strings", level: -14, hall: 0.45, swell: 1.6 }, horns: { voice: "horns", level: -8, hall: 0.4 }, choir: { voice: "choir", level: -9, hall: 0.55 },
    flute: { voice: "flute", level: -5, hall: 0.55, air: 1.9 }, shamisen: { voice: "shamisen", level: -12, side: 0.25, hall: 0.25 }, air: { voice: "air", level: -18, hall: 0.3 },
  },
  opening: ["awake"], round: ["tread", "mountain", "embers", "storm"],
  parts: {
    awake: { bars: 2, chords: "D5 | Eb", write: (s) => { s.tune("bell", "D2:4 | -:4"); s.drum("great", "X............... | X...X...X.X.X.X."); s.drum("crash", "X...............", { to: 1 }); s.hold("choir", { voices: 3, around: 57, hard: 0.8 }); both((g) => s.roots(g, "X---------------", { low: 38, power: true })); s.roots("bass", "X---------------"); s.roll("taiko", { from: 1 }); s.rise(2); } },
    // It walks, and the ground gives way
    tread: { bars: 8, chords: "Dm | Dm | Eb | Dm | Dm | Dm | Bb | Eb", write: (s) => {
      s.tune("cellos", `${again(TREAD, 2)} | Eb3^:.5 Eb3':.5 G3:.5 Eb3':.5 Bb3^:.5 G3:.5 F3:.5 Eb3:.5 | ${again(TREAD, 3)} | Bb2^:.5 Bb2':.5 D3:.5 Bb2':.5 F3^:.5 D3:.5 C3:.5 Bb2:.5 | Eb3^:.5 Eb3':.5 G3:.5 Bb3:.5 Eb4^:.5 Bb3:.5 G3:.5 F3:.5`, { hard: 0.85 });
      s.hold("choir", { voices: 4, around: 58, hard: 0.7 }); s.tune("horns", "-:4 | D4:3 C4:1 | Eb4~:4 | D4:4 | -:4 | F4:2 Eb4:1 D4:1 | D4:2 F4:2 | G4~:3 Eb4:1", { hard: 0.8 });
      both((g) => s.roots(g, "X-------x.x.X---", { low: 38, power: true })); s.roots("bass", "X---x-x-X---x-x-", { hard: 0.9 }); s.tune("bell", "D2:4 | -:4 | -:4 | -:4 | D2:4 | -:4 | -:4 | -:4");
      s.drum("great", "X.......X..X...."); s.drum("taiko", "....x.x.....x.xx"); s.drum("crack", "........X.......", { hard: 0.9 }); s.drum("crash", "X............... | ................ | ................ | ................", { hard: 0.8 }); s.drum("high", "..............x. | ............x.xx", { from: 4 });
    } },
    mountain: { bars: 8, chords: "Dm | Eb | Gm | Dm | Bb | Eb | Cm | Dm", write: (s) => {
      const line = "D5^:2.5 C5:.5 D5:.5 F5:.5 | Eb5~^:3 D5:.5 C5:.5 | D5:1.5 G5^:1.5 F5:1 | D5:3 A4:1 | Bb4:1 D5:1 F5:1 Bb5^:1 | G5~:2 Eb5:1 F5:1 | Eb5:1.5 D5:.5 C5:1 Eb5:1 | D5~^:3 -:1";
      s.tune("violins", line, { hard: 0.8 }); s.tune("horns", line, { hard: 0.85, up: -12 }); s.tune("choir", line, { hard: 0.7 }); s.hold("strings", { voices: 4, around: 58, hard: 0.7 });
      s.arp("cellos", "0 0 2 0 3 0 2 0", { base: 38, hard: 0.8 }); both((g) => s.roots(g, "X-------X---x.x.", { low: 38, power: true })); s.roots("bass", "X---x-x-X---x-x-", { hard: 0.9 });
      s.drum("great", "X.....x.X..x...."); s.drum("crack", "....X.......X..."); s.drum("taiko", "..x..x....x..x.x"); s.drum("shime", "x.oox.oox.oox.oo", { hard: 0.7 }); s.drum("crash", "X............... | ................ | ................ | ................"); s.tune("bell", "D2:4");
    } },
    // For a moment it only looks at you
    embers: { bars: 8, chords: "D5 | D5 | D5 | D5 | D5 | Gm | Eb | D5", write: (s) => {
      s.tune("flute", "A4~:3 Bb4:.5 A4:.5 | G4:1.5 Eb4:.5 D4:2 | D4~:1 Eb4:1 G4:1 A4:1 | Bb4~:2 A4:2 | D5~^:3 Eb5:.5 D5:.5 | Bb4:1 A4:1 G4:1 Eb4:1 | G4~:2 Eb4:2 | D4:2 -:2", { hard: 0.8 });
      s.hold("choir", { voices: 2, around: 50, hard: 0.45 }); s.hold("strings", { voices: 3, around: 55, hard: 0.45, from: 4 }); s.tune("bell", "D2:4 | -:4 | -:4 | -:4 | D2:4 | -:4 | -:4 | -:4", { hard: 0.8 });
      s.drum("great", "X..........x.... | ................ | X..........x.... | ..............o."); s.drum("rim", "................ | ....o.....o.o...", { hard: 0.7 }); s.tune("bass", "D2:4 | -:4 | D2:4 | -:4 | D2:4 | G1:4 | Eb2:4 | D2:4", { hard: 0.7 }); s.roll("taiko", { from: 6 }); s.roll("shime", { from: 7 }); s.rise(2);
    } },
    storm: { bars: 8, chords: "Gm | Eb | Dm | Dm | Gm | Eb | A | A", write: (s) => {
      const line = "Bb4^:1.5 A4:.5 G4:1 Bb4:1 | G4:1 Bb4:1 Eb5~^:2 | D5:1.5 C5:.5 A4:1 D5:1 | F5~^:3 D5:1 | D5^:1.5 Eb5:.5 D5:1 Bb4:1 | G5~^:2 F5:1 Eb5:1 | E5:1.5 C#5:.5 E5:1 G5:1 | A5~^:3 -:1";
      s.tune("horns", line, { hard: 0.9 }); s.tune("violins", line, { hard: 0.8 }); s.hold("choir", { voices: 4, around: 62, hard: 0.85 }); s.hold("strings", { voices: 4, around: 58, hard: 0.7 });
      s.arp("cellos", "0 0 1 0 2 0 1 0 3 0 2 0 1 0 2 0", { unit: 0.25, base: 43, hard: 0.75 }); s.arp("shamisen", "0 2 3 2 4 2 3 2 5 2 4 2 3 2 4 2", { unit: 0.25, base: 50, hard: 0.6 });
      both((g) => s.roots(g, "X-xxx-xxX-xxx-x-", { low: 38, power: true })); s.roots("bass", "X-x-X-x-X-x-X-x-", { hard: 0.9 });
      s.drum("great", "X.....x.X..x..x."); s.drum("crack", "....X.......X...", { to: 7 }); s.drum("taiko", "..x.xx.x..x.xx.x"); s.drum("shime", "x.oxx.oxx.oxx.ox", { hard: 0.8 }); s.drum("crash", "X............... | ................ | ................ | ................"); s.roll("crack", { from: 7 }); s.rise(1);
    } },
  },
};

export const PIECES = { title, village, battle, boss } as const satisfies Record<string, Piece>;
export type PieceId = keyof typeof PIECES;
