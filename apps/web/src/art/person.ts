import { completeAppearance } from "@bell/content";
import type { Appearance, Discipline } from "@bell/content";
import type { Element } from "@bell/engine";
import { auraOf } from "./auras.ts";
import { EXTRAS, kitsOf } from "./extras.ts";
import { skinShade } from "./face.ts";
import { drawHand } from "./hands.ts";
import { drawPlait, hairPaint } from "./hair.ts";
import { HEAD, drawHairBack, drawHead } from "./head.ts";
import { SHIN, drawArm, formOf, greave, wound } from "./limbs.ts";
import { LOWER, drawBareLeg, lowerFit, toneOf } from "./lower.ts";
import { OUTFITS } from "./outfits.ts";
import { ELEMENT_COLOR, HAIR } from "./palette.ts";
import { GOLD, INK, Pen, dark, fold, light, limb, svg } from "./pen.ts";
import type { Point } from "./pen.ts";
import { BUILD, RAISE, UPPER, fitOf, legOf, tiltOf } from "./rig.ts";
import type { Fit, Has, Kit, Layer, Layers, Leg, PersonLook, Tool } from "./rig.ts";
import { SHOES } from "./shoes.ts";
import { drawFarTool, drawSeals, drawTool } from "./weapons.ts";

// Everyone with two arms and two legs. Drawn on a 480 × 720 grid, feet at y = 700, facing right, in layers that turn
// around fixed points. This file puts a person together and knows no single piece: outfits, extras, weapons, hair and
// auras are lists of their own. Painted artwork on the same grid could replace any layer.

export { LAYERS, PIVOT } from "./rig.ts";
export type { Layer, Layers, Mood, PersonLook, Tool, Trait } from "./rig.ts";

/**
 * A player as they are drawn everywhere. The look of the weapon is theirs to choose; how they fight is not decided here.
 * The server may be newer than this page: pieces that this page does not know are left out, so the drawing never breaks.
 */
export function playerLook(saved: Appearance, discipline: Discipline, elements: readonly Element[], tier = 1): PersonLook {
  const looks = completeAppearance(saved);
  return {
    ...looks, tool: looks.weapon === "own" ? discipline : looks.weapon, casts: discipline === "weaver" || discipline === "veil", tier,
    colors: [ELEMENT_COLOR[elements[0] ?? "ember"], ELEMENT_COLOR[elements[1] ?? elements[0] ?? "ember"]],
  };
}
/** Whether somebody strikes from where they stand instead of running up to the foe. */
export const castsFromAfar = (look: PersonLook): boolean => look.casts ?? ["weaver", "veil", "mute-bell"].includes(look.tool);


// ───────────── Legs ─────────────

function drawLeg(p: Pen, fit: Fit, side: "near" | "far", has: Has, kits: readonly Kit[]) {
  const { look } = fit, far = side === "far", k = BUILD[look.frame].leg, below = lowerFit(fit), lower = LOWER[look.lower], shoe = SHOES[look.shoes];
  const w0 = has("captain") ? "#5a4a5e" : "#e4d3b2", w = far ? dark(w0, 0.34) : w0, tone = toneOf(below);
  const [hip, knee, ankle] = legOf(look, side), [ax, ay] = ankle, leg: Leg = { side, far, k, hip, knee, ankle, linen: w };
  p.group(`rotate(${tiltOf(look, side)} ${ax} ${ay})`, () => shoe.foot(p, below, leg, skinShade));
  if (lower.bare) drawBareLeg(p, look, leg, skinShade);
  // The calf is wound with linen
  wound(p, formOf(knee, ankle, SHIN, k, lower.bare ? 0.36 : 0.06, 0.98, 1, 7), w, lower.bare ? 5 : 7);
  shoe.shaft?.(p, fit, leg);
  if (look.lower === "own" && OUTFITS[look.outfit].greaves) greave(p, leg, "#938ba6", "#4a3a4e");
  for (const kit of kits) kit[far ? "farLeg" : "nearLeg"]?.(p, fit);
  lower.leg(p, fit, leg, far ? dark(tone, 0.28) : tone);
  for (const kit of kits) kit[far ? "farKnee" : "nearKnee"]?.(p, fit);
}

// ───────────── Body ─────────────

/** Cloth that was cut for shorter legs hangs down further. */
const LONGER = 1.18;

function drawTorso(p: Pen, fit: Fit, has: Has, kits: readonly Kit[]) {
  const { look, skin, c, L, R, w, main, second } = fit, outfit = OUTFITS[look.outfit];
  // Neck, and the mesh that every shinobi wears underneath
  p.shape(look.frame === "broad" ? "M229 190L271 192L276 244L250 262L216 244Z" : "M234 190L267 192L271 244L250 262L222 244Z", skin, [["M210 186H282L272 216L252 232L228 214L226 262H206Z", skinShade(skin)], ["M210 186H282L274 202Q250 218 226 200L214 214Z", dark(skinShade(skin), 0.34)]], 2.8).line("M262 222L256 244M240 226L246 246", 1.4, dark(skin, 0.5), 0.6);
  const own = look.lower === "own", longer = own && ["pathfinder", "duellist", "mystic", "sentinel"].includes(look.outfit) ? 1 : LONGER;
  outfit.body(p, fit, () => p.group(`translate(0 396) scale(1 ${longer}) translate(0 -396)`, () => LOWER[look.lower].hang(p, fit, lowerFit(fit))), own);
  if (has("apron")) {
    // Thick leather, cut wide for somebody who kneels at a fire all day
    const hide = "#8a5836", deep = dark(hide, 0.44), edge = "#b98752";
    p.line(`M${c - 30} 282L${c - 46} 238M${c + 34} 282L${c + 50} 238`, 11, INK).line(`M${c - 30} 282L${c - 46} 238M${c + 34} 282L${c + 50} 238`, 7, "#6a4028");
    p.shape(`M${c - 36} 276Q${c + 2} 288 ${c + 40} 276L${c + w + 4} 380L${c + 44} 420C${c + 54} 480 ${c + 64} 530 ${c + 80} 576Q${c + 40} 592 ${c + 6} 616Q${c - 34} 610 ${c - 78} 590C${c - 68} 530 ${c - 58} 480 ${c - 50} 420L${c - w - 4} 380Z`, hide, [
      [`M${c - 90} 270H${c - 20}C${c - 30} 380 ${c - 40} 500 ${c - 52} 620H${c - 90}Z`, deep, 0.9], [fold([c + 8, 612], [c - 2, 430], 18) + fold([c + 44, 590], [c + 22, 440], 13) + fold([c - 24, 606], [c - 22, 500], 11), deep],
      [`M${c - 90} 574L${c - 78} 578Q${c - 34} 598 ${c + 6} 604Q${c + 40} 580 ${c + 80} 564L${c + 90} 560V630H${c - 90}Z`, edge], [`M${c - 44} 274Q${c + 2} 286 ${c + 46} 274V284Q${c + 2} 297 ${c - 44} 284Z`, edge],
    ], 3.4);
    p.shape(`M${c - 16} 312H${c + 20}L${c + 18} 346Q${c + 2} 354 ${c - 14} 346Z`, light(hide, 0.1), [[`M${c - 20} 308H${c - 6}V356H${c - 20}Z`, deep]], 2.6).line(`M${c - 12} 320H${c + 16}`, 2, edge).shape(`M${c + 4} 290h7v26h-7Z`, "#a9b4c8", [], 2);
  }
  if (!outfit.belted || (outfit.belted === "skirt" && !own) || has("apron")) {
    // Sash with the small bell that every shinobi of these realms carries
    p.shape(`M${c - w - 8} 366C${c - 20} 380 ${c + 20} 380 ${c + w + 8} 366L${c + w + 14} 402C${c + 22} 418 ${c - 24} 418 ${c - w - 14} 402Z`, main, [[`M${c - w - 16} 390C${c - 20} 404 ${c + 20} 404 ${c + w + 16} 388V420H${c - w - 16}Z`, dark(main, 0.36)], [`M${c - w - 16} 360H${c - 22}V420H${c - w - 16}Z`, dark(main, 0.36), 0.8]], 3.2).line(`M${c - w - 8} 382C${c - 20} 394 ${c + 18} 394 ${c + w + 10} 380`, 2, dark(main, 0.5));
    p.shape(`M${c + 18} 384C${c + 30} 376 ${c + 44} 380 ${c + 44} 394C${c + 40} 406 ${c + 26} 408 ${c + 18} 400Z`, light(main, 0.12), [], 2.8);
    for (const [path, widths, tone] of [[[[c + 34, 398], [c + 50, 440], [c + 56, 494], [c + 84, 546]], [14, 21, 26, 4], dark(main, 0.14)], [[[c + 26, 400], [c + 28, 450], [c + 22, 506], [c + 34, 580]], [14, 22, 28, 4], main]] as const) p.shape(limb(path, widths), tone, [[limb(path.map(([x, y]) => [x - 6, y] as Point), widths.map((v) => v * 0.5)), dark(tone, 0.4)]], 3);
    p.line(`M${c - w - 10} 391C${c - 20} 404 ${c + 18} 404 ${c + w + 12} 389`, 8.5, INK).line(`M${c - w - 10} 391C${c - 20} 404 ${c + 18} 404 ${c + w + 12} 389`, 5, "#6b4330").shape(`M${c - 12} 393h13v13h-13Z`, GOLD, [], 2).line(`M${c - 8} 399.5h6`, 2.2, INK);
    p.line(`M${c - 24} 406L${c - 28} 426`, 3, second).shape(`M${c - 40} 428C${c - 40} 414 ${c - 18} 414 ${c - 18} 428L${c - 13} 450H${c - 45}Z`, GOLD, [[`M${c - 50} 410H${c - 32}V456H${c - 50}Z`, dark(GOLD, 0.4)], [`M${c - 26} 416H${c - 22}V450H${c - 24}Z`, "#fff0c0"]], 2.6).dot(c - 29, 453, 4, INK);
  }
  if (has("captain")) p.shape(`M${L - 10} 252C${L + 4} 226 ${c - 34} 222 ${c - 22} 224L${c - 14} 270L${L + 10} 304C${L - 14} 300 ${L - 20} 272 ${L - 10} 252Z M${c + 28} 224C${c + 44} 224 ${R + 2} 230 ${R + 12} 252C${R + 14} 274 ${R + 6} 296 ${R - 6} 304L${c + 24} 270Z`, "#f8efe2", [[`M${L - 20} 262L${c - 14} 252V310H${L - 20}Z`, "#c3aec0"], [`M${c + 20} 252L${R + 16} 266V310H${c + 20}Z`, "#dcc9c8"]], 3.4).line(`M${L - 6} 280L${c - 16} 254M${c + 28} 256L${R + 6} 276`, 4, GOLD);
  for (const kit of kits) kit.torso?.(p, fit);
}

/** What waves behind: long hair, scarf ends, the tails of a headband or a cloak. */
function drawRobe(p: Pen, fit: Fit, has: Has) {
  if (!has("robe") && !has("apron") && fit.look.lower === "own") OUTFITS[fit.look.outfit].tail?.(p, lowerFit(fit));
  if (has("robe")) p.shape("M196 240C160 340 120 480 92 640L200 660L300 652L392 636C372 480 330 340 300 240Z", dark(fit.cloth, 0.24), [["M180 230C140 340 110 480 80 660H190L226 250Z", dark(fit.cloth, 0.52)]], 3.6);
}
/** The plait hangs over the near shoulder and swings by itself. */
const drawBraid = (p: Pen, look: PersonLook, has: Has) => { if (look.hair === "braid" && !has("bald") && !has("hood")) p.group(`translate(250 196) scale(${HEAD.size}) translate(-246 -196)`, () => drawPlait(p, hairPaint(HAIR[look.hairColor]), look.colors[0])); };

/** A drawing for each of these names, on a sheet of its own. */
const sheets = <K extends string>(draw: Record<K, (p: Pen) => void>): Record<K, string> =>
  // Legs are drawn larger than the rest, so their lines are made as thin
  Object.fromEntries((Object.keys(draw) as K[]).map((name) => { const p = new Pen(name, name.endsWith("Leg") ? UPPER.size : 1); draw[name](p); return [name, p.art]; })) as Record<K, string>;
const traitsOf = (look: PersonLook): Has => (t) => (look.traits?.includes(t) ?? false) || (t === "hood" && look.headwear === "hood");

/** Who has nothing to fight with, or poses for another picture, stands upright. */
const WAITS: readonly Tool[] = ["none", "cane", "mute-bell"];
/** `lean` is how far a fighter leans into the next step, in degrees. */
export function drawPerson(look: PersonLook, lean = look.pose || WAITS.includes(look.tool) ? 0 : 2): Layers {
  const has = traitsOf(look), fit = fitOf(look), kits = kitsOf(look), aura = auraOf(look);
  // Who leans forward pushes the hips back
  const over = (p: Pen, draw: () => void) => p.group(lean ? `translate(-9 0) rotate(${lean} ${UPPER.hips.join(" ")}) ${RAISE}` : RAISE, draw);
  // The eyes stay on the enemy
  const atop = (p: Pen, draw: () => void) => over(p, () => (lean ? p.group(`rotate(${-lean * 0.6} 248 222)`, draw) : draw()));
  return sheets<Layer>({
    aura: (p) => aura?.behind(p),
    back: (p) => { over(p, () => { drawRobe(p, fit, has); for (const kit of kits) kit.back?.(p, fit); }); atop(p, () => drawHairBack(p, look, has)); },
    farArm: (p) => over(p, () => { drawFarTool(p, look); drawArm(p, fit, "far", has, kits); drawHand(p, look, "far"); }),
    farLeg: (p) => drawLeg(p, fit, "far", has, kits),
    nearLeg: (p) => drawLeg(p, fit, "near", has, kits),
    torso: (p) => over(p, () => drawTorso(p, fit, has, kits)),
    head: (p) => atop(p, () => { drawHead(p, look, has); drawBraid(p, look, has); }),
    arm: (p) => over(p, () => { drawTool(p, look); drawArm(p, fit, "near", has, kits); drawHand(p, look, "near"); }),
    float: (p) => { if (look.tool === "weaver") p.group(RAISE, () => drawSeals(p, look)); aura?.before?.(p); },
  });
}

/** What the skeleton moves, from back to front. Everything that swings, bends or turns by itself is a picture of its own. */
export const PARTS = ["aura", "robe", "cloak", "scarf", "hair", "sheath", "farTool", "farArm", "farHand", "farLeg", "nearLeg", "torso", "head", "braid", "tool", "arm", "hand", "float"] as const;
export type Part = (typeof PARTS)[number];
/** The same person as `drawPerson`, taken apart. Limbs hang straight down, hands and tools stay as they are held. */
export function drawParts(look: PersonLook): Record<Part, string> {
  const has = traitsOf(look), fit = fitOf({ ...look, straight: true }), kits = kitsOf(look), aura = auraOf(look), atHip = look.tool !== "twin-blades";
  const extra = (place: "back" | "neck") => (EXTRAS[place] as Record<string, Kit | undefined>)[look[place]]?.back, up = (draw: (p: Pen) => void) => (p: Pen) => void p.group(RAISE, () => draw(p));
  return sheets<Part>({
    aura: (p) => aura?.behind(p), robe: up((p) => drawRobe(p, fit, has)), cloak: up((p) => extra("back")?.(p, fit)), scarf: up((p) => extra("neck")?.(p, fit)), hair: up((p) => drawHairBack(p, look, has)),
    sheath: up((p) => { if (atHip) drawFarTool(p, look); }), farTool: up((p) => { if (!atHip) drawFarTool(p, look); }),
    farArm: up((p) => drawArm(p, fit, "far", has, kits)), farHand: up((p) => drawHand(p, look, "far")),
    farLeg: (p) => drawLeg(p, fit, "far", has, kits), nearLeg: (p) => drawLeg(p, fit, "near", has, kits),
    torso: up((p) => drawTorso(p, fit, has, kits)), head: up((p) => drawHead(p, look, has)), braid: up((p) => drawBraid(p, look, has)),
    tool: up((p) => drawTool(p, look)), arm: up((p) => drawArm(p, fit, "near", has, kits)), hand: up((p) => drawHand(p, look, "near")),
    float: (p) => { if (look.tool === "weaver") p.group(RAISE, () => drawSeals(p, look)); aura?.before?.(p); },
  });
}

/** Only the head of `drawParts`, for a person who changes their expression. */
export const drawFace = (look: PersonLook): string => sheets<"head">({ head: (p) => void p.group(RAISE, () => drawHead(p, look, traitsOf(look))) }).head;

/** Everyone's face. `near` is for the small pictures in lists, bars and conversations, where the face has to fill the frame. */
export function portraitOf(look: PersonLook, near = false): string {
  const l = drawPerson({ ...look, tool: "none" });
  return svg(l.back + l.farArm + l.torso + l.arm + l.head, near ? "183 72 135 135" : "160 32 176 176");
}
