import { Container, Graphics } from "pixi.js";
import type { Element } from "@bell/engine";

// Placeholder characters, drawn in code. Every figure stands with its feet at (0, 0) and faces right.

export const COLOR: Record<Element, number> = { ember: 0xff7a3d, thorn: 0x86c96f, stone: 0xcdb595, storm: 0xb9a0ff, tide: 0x55c0df };
const INK = 0x0d0b15, CLOTH = 0x44426f, CLOTH_DARK = 0x2d2b4d, SKIN = 0xeac6a2, HAIR = 0x1c1729, STEEL = 0xe3e9f0, GOLD = 0xd9a441, PAPER = 0xf1e7d2;

export type Look = "edge" | "weaver" | "veil" | "warden" | "hound" | "smith" | "moth" | "kiln-mother";

export interface Figure {
  root: Container;
  /** Moves for poses; `root` moves for position. */
  body: Container;
  arm: Container | null;
  height: number;
  /** Called every frame with seconds since the start. */
  idle(t: number): void;
  setHeat(level: number): void;
}

const outline = { width: 3, color: INK, join: "round" as const, cap: "round" as const };
const shape = (points: number[], color: number) => new Graphics().poly(points).fill(color).stroke(outline);
const limb = (points: number[], width: number, color: number) => {
  const g = new Graphics();
  for (const [w, c] of [[width + 6, INK], [width, color]] as const) {
    g.moveTo(points[0]!, points[1]!);
    for (let i = 2; i < points.length; i += 2) g.lineTo(points[i]!, points[i + 1]!);
    g.stroke({ width: w, color: c, cap: "round", join: "round" });
  }
  return g;
};

function person(look: "edge" | "weaver" | "veil" | "warden" | "smith", main: number, second: number): Figure {
  const root = new Container(), body = new Container(), arm = new Container(), backArm = new Container();
  const scarf = new Graphics(), extras = new Container();
  const smith = look === "smith", broad = smith || look === "warden" ? 1.22 : 1;
  const cloth = smith ? 0x6b4a3a : CLOTH, dark = smith ? 0x46302a : CLOTH_DARK;

  const legs = new Container();
  legs.addChild(
    shape([-22, -98, 20, -98, 40, -12, 10, -14, 0, -44, -14, -14, -46, -10], dark),
    shape([2, -98, 20, -98, 40, -12, 10, -14, 0, -44], cloth),
    limb([-30, -8, -40, -3], 9, INK), limb([26, -8, 40, -3], 9, INK),
  );
  legs.scale.x = broad;

  const torso = new Container();
  torso.addChild(
    shape([-24, -152, 20, -154, 24, -94, -24, -94], cloth),
    new Graphics().poly([-24, -152, -6, -153, -10, -94, -24, -94]).fill({ color: dark, alpha: 0.85 }),
    new Graphics().moveTo(-8, -153).lineTo(6, -128).lineTo(16, -153).stroke({ width: 5, color: PAPER, join: "round" }),
    shape([-26, -106, 26, -106, 26, -95, -26, -95], main),
    // The small bell every shinobi in this world carries
    new Graphics().moveTo(16, -96).lineTo(18, -86).stroke({ width: 2, color: GOLD }).circle(18, -81, 6).fill(GOLD).stroke({ ...outline, width: 2 }),
  );
  torso.scale.x = broad;

  const head = new Container();
  head.position.set(3, -174);
  head.addChild(new Graphics().ellipse(0, 0, 19, 21).fill(SKIN).stroke(outline));
  if (smith) head.addChild(shape([-20, 4, 16, 6, 10, 26, -8, 28], 0x3a2a26), shape([-21, -6, 20, -8, 16, -22, -10, -25], 0x8b2f24));
  else head.addChild(
    shape(look === "weaver" ? [-24, 22, -27, -6, -16, -26, 6, -29, 20, -14, 18, -6, 4, -12, -8, -4, -12, 22] : look === "warden" ? [-21, 2, -20, -18, -4, -27, 14, -22, 20, -8, 4, -12, -12, -8, -14, 4] : [-22, 8, -36, -2, -24, -10, -34, -24, -14, -23, -8, -36, 4, -25, 18, -28, 20, -10, 8, -12, -2, -6, -12, -8, -14, 8], HAIR),
  );
  head.addChild(new Graphics().ellipse(9, 0, 2.4, 4).fill(INK).moveTo(4, -7).lineTo(14, -6).stroke({ width: 2.4, color: INK, cap: "round" }));
  if (look === "veil") head.addChild(shape([-3, 3, 20, 3, 14, 20, 2, 20], PAPER), new Graphics().moveTo(6, 11).lineTo(14, 10).stroke({ width: 2, color: main }));

  backArm.position.set(-14, -144);
  backArm.addChild(limb([0, 0, -10, 24, 4, 42], 11, dark), new Graphics().circle(5, 43, 6).fill(SKIN).stroke({ ...outline, width: 2 }));
  arm.position.set(14, -144);
  arm.addChild(limb([0, 0, 14, 22, 36, 26], 12, cloth), new Graphics().circle(39, 26, 7).fill(SKIN).stroke({ ...outline, width: 2 }));

  const papers: Graphics[] = [];
  if (look === "edge") {
    const blade = new Container();
    blade.position.set(40, 26);
    blade.addChild(
      new Graphics().moveTo(6, 0).quadraticCurveTo(58, -8, 104, -34).lineTo(100, -24).quadraticCurveTo(56, 2, 6, 7).closePath().fill(STEEL).stroke({ ...outline, width: 2.5 }),
      new Graphics().rect(1, -7, 6, 20).fill(GOLD).stroke({ ...outline, width: 2 }), limb([-2, 3, -18, 7], 5, main),
    );
    arm.addChild(blade);
  } else if (look === "veil") {
    const fan = new Graphics().moveTo(42, 24).arc(42, 24, 46, -1.25, 0.55).closePath().fill(main).stroke(outline);
    for (let i = 0; i < 6; i++) { const a = -1.1 + i * 0.3; fan.moveTo(42, 24).lineTo(42 + Math.cos(a) * 44, 24 + Math.sin(a) * 44); }
    arm.addChild(fan.stroke({ width: 2, color: INK, alpha: 0.7 }));
  } else if (look === "weaver") {
    for (let i = 0; i < 4; i++) {
      const p = new Graphics().roundRect(-7, -14, 14, 28, 2).fill(PAPER).stroke({ ...outline, width: 2 }).moveTo(0, -8).lineTo(0, 8).moveTo(-3, -3).lineTo(3, -3).stroke({ width: 2, color: i % 2 ? second : main });
      papers.push(p);
      extras.addChild(p);
    }
  } else if (look === "warden") {
    // A shield shaped like a temple bell
    arm.addChild(
      new Graphics().moveTo(24, 66).quadraticCurveTo(24, -40, 50, -44).quadraticCurveTo(76, -40, 76, 66).closePath().fill(0x8d7440).stroke({ ...outline, width: 4 }),
      new Graphics().moveTo(27, 38).lineTo(75, 38).moveTo(31, 2).lineTo(72, 2).stroke({ width: 4, color: GOLD }).circle(50, 20, 8).fill(main).stroke({ ...outline, width: 2.5 }),
    );
  } else {
    arm.addChild(limb([38, 34, 50, -42], 6, 0x7a5a3c), shape([28, -64, 76, -58, 72, -30, 24, -36], 0x8b93a1));
  }

  body.addChild(scarf, backArm, legs, torso, head, arm, extras);
  root.addChild(body);
  return {
    root, body, arm, height: 205, setHeat: () => {},
    idle(t) {
      const breath = Math.sin(t * 2.1);
      torso.scale.y = 1 + breath * 0.008;
      head.y = -174 + breath * 1.4;
      arm.rotation = breath * 0.03;
      backArm.rotation = -breath * 0.04;
      papers.forEach((p, i) => { const a = t * 0.9 + (i * Math.PI) / 2; p.position.set(Math.cos(a) * 58, -118 + Math.sin(a) * 20); p.rotation = Math.sin(t * 1.4 + i) * 0.25; });
      scarf.clear();
      if (smith) return;
      for (const [offset, color] of [[7, second], [0, main]] as const) {
        const w = (k: number) => Math.sin(t * 2.6 - k * 1.1 + offset) * (3 + k * 4);
        scarf.moveTo(6, -156 + offset).bezierCurveTo(-24, -160 + offset + w(1), -52, -146 + offset + w(2), -88, -150 + offset + w(3))
          .lineTo(-84, -138 + offset + w(3)).bezierCurveTo(-50, -132 + offset + w(2), -22, -142 + offset + w(1), 6, -143 + offset).closePath().fill(color).stroke({ ...outline, width: 2.5 });
      }
    },
  };
}

function hound(): Figure {
  const root = new Container(), body = new Container(), head = new Container(), glow = new Graphics();
  const legs = [[-46, -40, -58, -18, -50, 0], [-26, -40, -24, -18, -14, 0], [26, -44, 22, -20, 32, 0], [44, -46, 50, -20, 60, 0]].map((p, i) => limb(p, 11, i % 2 ? 0x3a3340 : 0x292430));
  const tail = new Graphics();
  body.addChild(
    tail, ...legs,
    new Graphics().moveTo(-62, -58).quadraticCurveTo(-40, -86, 0, -80).quadraticCurveTo(40, -96, 62, -76).quadraticCurveTo(64, -44, 30, -40).quadraticCurveTo(-10, -30, -50, -36).quadraticCurveTo(-68, -42, -62, -58).fill(0x37303d).stroke({ ...outline, width: 4 }),
    glow.moveTo(-40, -62).lineTo(-24, -54).lineTo(-16, -64).lineTo(2, -52).moveTo(14, -74).lineTo(24, -60).lineTo(40, -66).stroke({ width: 4, color: 0xff7a3d, cap: "round", join: "round" }),
  );
  head.position.set(58, -76);
  head.addChild(shape([-14, -18, 2, -42, 8, -20, 18, -36, 24, -14, 56, -4, 54, 6, 20, 14, 46, 14, 40, 22, 6, 24, -14, 12], 0x37303d), new Graphics().circle(22, -8, 4.5).fill(0xffc46b), new Graphics().poly([34, 6, 38, 14, 42, 6, 46, 13, 50, 6]).fill(PAPER));
  body.addChild(head);
  root.addChild(body);
  return {
    root, body, arm: head, height: 120, setHeat: () => {},
    idle(t) {
      body.scale.y = 1 + Math.sin(t * 3.4) * 0.018;
      head.rotation = Math.sin(t * 1.7) * 0.05;
      glow.alpha = 0.7 + Math.sin(t * 4) * 0.3;
      const f = Math.sin(t * 7) * 6;
      tail.clear().moveTo(-58, -60).quadraticCurveTo(-92, -70 + f, -88, -108 + f).quadraticCurveTo(-76, -84 - f, -60, -46).fill(0xff7a3d).stroke({ ...outline, width: 3 });
    },
  };
}

function moth(): Figure {
  const root = new Container(), body = new Container(), back = new Container(), front = new Container();
  const wing = (color: number, flip: number) => {
    const g = new Graphics().moveTo(0, 0).quadraticCurveTo(-20 * flip, -76, -62 * flip, -66).quadraticCurveTo(-70 * flip, -26, -8 * flip, 4).quadraticCurveTo(-58 * flip, 10, -40 * flip, 44).quadraticCurveTo(-10 * flip, 38, 0, 8).fill(color).stroke(outline);
    return g.circle(-42 * flip, -44, 9).fill(0xffc46b).stroke({ ...outline, width: 2 }).circle(-30 * flip, 22, 5).fill(0xffc46b);
  };
  back.addChild(wing(0x7e3b2c, 1));
  front.addChild(wing(0xb8533a, 1));
  for (const w of [back, front]) w.position.set(-2, -104);
  body.addChild(
    back, new Graphics().ellipse(2, -92, 11, 30).fill(0x4d3540).stroke(outline), front,
    new Graphics().circle(8, -126, 12).fill(0x5d4048).stroke(outline).moveTo(12, -136).quadraticCurveTo(20, -158, 34, -156).moveTo(6, -138).quadraticCurveTo(8, -160, 18, -166).stroke({ width: 3, color: INK, cap: "round" }).circle(14, -127, 4).fill(0xffc46b),
  );
  root.addChild(body);
  const phase = Math.random() * 6;
  return {
    root, body, arm: null, height: 165, setHeat: () => {},
    idle(t) {
      const flap = Math.sin(t * 9 + phase);
      front.scale.x = 0.72 + flap * 0.28;
      back.scale.x = 0.86 - flap * 0.2;
      body.y = Math.sin(t * 2 + phase) * 8;
    },
  };
}

function kilnMother(): Figure {
  const root = new Container(), body = new Container(), arm = new Container(), fire = new Graphics(), aura = new Graphics(), steam = new Graphics();
  let heat = 0;
  arm.position.set(56, -168);
  arm.addChild(limb([0, 0, 34, 34, 66, 22], 18, 0x7a4636), limb([62, 26, 118, -8], 5, 0x8b93a1), limb([62, 18, 116, -20], 5, 0x8b93a1), new Graphics().circle(66, 22, 11).fill(0xb98060).stroke(outline));
  body.addChild(
    aura, steam, limb([-52, -168, -84, -128, -66, -96], 18, 0x5c342a),
    new Graphics().moveTo(-96, 0).quadraticCurveTo(-92, -70, -72, -140).quadraticCurveTo(-54, -196, 0, -198).quadraticCurveTo(54, -196, 72, -140).quadraticCurveTo(92, -70, 96, 0).closePath().fill(0x8a4d38).stroke({ ...outline, width: 5 }),
    new Graphics().moveTo(-96, 0).quadraticCurveTo(-92, -70, -72, -140).quadraticCurveTo(-58, -188, -24, -196).quadraticCurveTo(-52, -90, -40, 0).closePath().fill({ color: 0x5c342a, alpha: 0.7 }),
    new Graphics().moveTo(-82, -98).quadraticCurveTo(0, -78, 82, -98).moveTo(-92, -40).quadraticCurveTo(0, -18, 92, -40).stroke({ width: 5, color: 0x4a2a22 }),
    new Graphics().moveTo(-34, -6).lineTo(-34, -56).quadraticCurveTo(0, -100, 38, -56).lineTo(38, -6).closePath().fill(0x1a0d0c).stroke({ ...outline, width: 5 }),
    fire,
    new Graphics().ellipse(6, -222, 30, 32).fill(0xb98060).stroke({ ...outline, width: 4 }),
    shape([-34, -216, -34, -244, -10, -266, 24, -262, 40, -238, 38, -226, 10, -236, -18, -230], 0x8b2f24),
    new Graphics().moveTo(10, -226).lineTo(20, -223).moveTo(28, -224).lineTo(35, -227).moveTo(16, -206).quadraticCurveTo(24, -210, 31, -206).stroke({ width: 3.5, color: INK, cap: "round" }),
    arm,
  );
  root.addChild(body);
  return {
    root, body, arm, height: 265,
    setHeat(level) { heat = level; },
    idle(t) {
      body.scale.y = 1 + Math.sin(t * 1.6) * 0.01;
      arm.rotation = Math.sin(t * 1.6) * 0.04;
      const h = 26 + heat * 9;
      fire.clear();
      for (const [i, color] of [[0, 0xd8431f], [1, 0xff8a3d], [2, 0xffd27a]] as const) {
        const k = 1 - i * 0.28, w = 30 * k;
        fire.moveTo(2 - w, -9);
        for (let x = 0; x <= 4; x++) fire.lineTo(2 - w + (w * 2 * x) / 4, -9 - (x % 2 ? h * k * (1 + Math.sin(t * 11 + x * 2 + i) * 0.22) : h * k * 0.45));
        fire.lineTo(2 + w, -9).closePath().fill(color);
      }
      aura.clear();
      if (heat > 0) for (let i = 3; i > 0; i--) aura.ellipse(0, -110, 90 + heat * 9 + i * 14 + Math.sin(t * 5) * 3, 124 + heat * 7 + i * 14).fill({ color: 0xff5a1f, alpha: 0.025 * heat });
      steam.clear();
      if (heat >= 3) for (let i = 0; i < 4; i++) { const k = (t * 0.6 + i / 4) % 1; steam.circle(-40 + i * 26 + Math.sin(t * 2 + i) * 8, -210 - k * 80, 8 + k * 14).fill({ color: 0xffffff, alpha: 0.14 * (1 - k) }); }
    },
  };
}

export function drawFigure(look: Look, main: Element, second: Element): Figure {
  if (look === "hound") return hound();
  if (look === "moth") return moth();
  if (look === "kiln-mother") return kilnMother();
  return person(look, COLOR[main], COLOR[second]);
}
