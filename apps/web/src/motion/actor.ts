import { Container, Graphics } from "pixi.js";
import type { Sprite, Texture } from "pixi.js";
import { STIFF } from "../art/extras.ts";
import { INK, mix } from "../art/pen.ts";
import type { Point } from "../art/pen.ts";
import { PARTS, drawFace, drawParts } from "../art/person.ts";
import type { Part, PersonLook } from "../art/person.ts";
import { onHead } from "../art/head.ts";
import { BONES, HIPS, UPPER, raised } from "../art/rig.ts";
import { Aura } from "../stage/aura.ts";
import { Animator } from "./animator.ts";
import { bendCloth, bendLimb, bendToes, bendTrunk, clamp, evenly, layDown, lerp, turned } from "./bend.ts";
import { bladeAt, gripOf, holdOn } from "./blade.ts";
import { movesFor } from "./clips.ts";
import type { Move, Moves } from "./clips.ts";
import { bendNet, heldAt, limbRows, netOf, pressed, printOf, raster } from "./net.ts";
import type { Net } from "./net.ts";
import { sample } from "./pose.ts";
import type { Face } from "./pose.ts";
import { GROUND, NECK, TRUNK, shoulderOf, solve } from "./skeleton.ts";
import type { Bones } from "./skeleton.ts";
import { Chain } from "./spring.ts";
import type { Tie } from "./spring.ts";

// A person whose arms, legs and clothes really bend. Every part is one picture on a net of points. The skeleton says
// where the bones are, bend.ts moves the points, and PixiJS only draws. The feet stand at (0, 0), facing right.

type View = readonly [x: number, y: number, width: number, height: number];
const FEET: Point = [248, 700], ALL: View = [0, -30, 480, 750];
/** A piece of the grid of the upper body, and a height on it. */
const up = (x: number, y: number, w: number, h: number): View => { const [a, b] = raised([x, y]); return [Math.floor(a), Math.floor(b), Math.ceil(w * UPPER.size), Math.ceil(h * UPPER.size)]; }, high = (y: number) => raised([0, y])[1];
/** The piece of the sheet that each part needs. Nobody's clothes reach further. */
export const VIEW: Record<Part, View> = {
  aura: ALL, robe: ALL, cloak: ALL, scarf: up(-10, 200, 340, 200), hair: ALL, sheath: up(60, 330, 300, 250), farTool: ALL, farArm: up(210, 190, 180, 260), farHand: ALL, farLeg: [185, 300, 176, 420], nearLeg: [136, 300, 176, 420],
  torso: up(50, 176, 390, 570), head: up(50, -30, 352, 386), braid: up(150, 160, 100, 300), tool: ALL, arm: up(100, 190, 200, 260), hand: ALL, float: ALL,
};

/** Hair, cloth and what hangs from them. Everything else is held by a bone. */
const TIES: Partial<Record<Part, Tie>> = {
  hair: { knot: raised(onHead([226, 142])), end: raised(onHead([150, 330])), follow: 0.35, stiff: 130, calm: 10, wind: 6.5 },
  scarf: { knot: raised([232, 240]), end: raised([40, 330]), follow: 0.25, stiff: 80, calm: 7, wind: 2.8 },
  cloak: { knot: raised([240, 240]), end: raised([130, 560]), follow: 0.45, stiff: 120, calm: 10, wind: 6 },
  robe: { knot: raised([240, 250]), end: raised([210, 640]), follow: 0.35, stiff: 150, calm: 12, wind: 4.5 },
  braid: { knot: raised([212, 196]), end: raised([202, 394]), follow: 0.2, stiff: 120, calm: 9, wind: 5 },
};
const tied = (knot: Point, end: Point) => ({ knot: raised(onHead(knot)), end: raised(onHead(end)) });
/** Where some hairstyles are tied, if not at the back of the head. The second of two tails begins at the middle of the sheet. */
const HAIR_TIES: Partial<Record<PersonLook["hair"], Pick<Tie, "knot" | "end"> & { second?: Pick<Tie, "knot" | "end"> }>> = {
  "bell-tails": tied([212, 168], [112, 336]), ponytail: tied([208, 112], [92, 300]), "twin-tails": { ...tied([206, 122], [130, 330]), second: tied([294, 122], [376, 318]) }, long: tied([232, 150], [214, 380]),
};
/** The tails of a coat hang from the belt. The long robe of an elder falls from the shoulders. */
const TAIL: Tie = { knot: raised([244, 398]), end: raised([200, 640]), follow: 0.3, stiff: 120, calm: 10, wind: 7 };
/** The cloth below the belt swings on a chain of its own, which only the skeleton sees. */
const SKIRT: Tie = { knot: TRUNK.hips, end: [TRUNK.hips[0], high(600)], follow: 0.2, stiff: 170, calm: 12, wind: 4 };

interface Cloth extends Net { part: Part; tie: Tie; chain: Chain }
export interface Actor {
  root: Container;
  /** Everything but the shadow. */
  body: Container;
  /** It lies on the ground under the feet. Whoever leaves the ground altogether has to hide it. */
  shadow: Container;
  animator: Animator<Move>;
  /** What is alive around the body, if anything is. */
  aura: Aura | null;
  /** `wind` is how fast the air goes by: minus the speed of a runner whose picture stays in its place. */
  update(dt: number, wind?: number): void;
  /** Shows one moment of a clip, with hair and cloth at rest. */
  seek(name: Move, time: number): void;
  /** Shows the bones over the drawing. */
  showBones(on: boolean): void;
  /** Turns the head away from where the clip holds it, in degrees, as towards something to look at. */
  gaze(degrees: number): void;
  /** The strength of an element in hands and weapon: it glows, and the lines that it draws have its colour. */
  light(color: number | null): void;
  /** The two ends of the blade as it is held now, seen from the feet. Null for whoever holds none. */
  blade(): readonly [from: Point, to: Point] | null;
  /** Draws the other faces: a shout, pain, joy. Until then the calm one is shown, so that nobody has to wait for them. `pause` comes before each of them, or all would be drawn in a single frame. `drawn` are faces that whoever calls keeps for the next time. */
  loadFaces(pause?: () => Promise<void>, drawn?: (mood: Face) => Promise<Texture>): Promise<void>;
  destroy(): void;
}

/** How strongly the fire around somebody burns while they do something, and at all other times. */
const BURNS: Partial<Record<Move, number>> = { charge: 1.75, special: 1.3, "cast-heavy": 1.3, cast: 1, seal: 1, strike: 0.95, victory: 1.35, hit: 0.4, "hit-heavy": 0.3, defeat: 0, iai: 1.5, aftercut: 0.8, hover: 1.4, hurl: 1.7, snap: 1.1, barrage: 1.5, uppercut: 1.5, tossed: 0.3 }, CALMLY = 0.62;

/** Every part of somebody, drawn: as dots, or on the graphics chip already. */
export type Prints = Record<Part, HTMLCanvasElement | Texture | null>;
export async function printsOf(look: PersonLook, zoom: number): Promise<Prints> {
  const art = drawParts(look);
  return Object.fromEntries(await Promise.all(PARTS.map(async (k) => [k, art[k] ? await printOf(art[k], VIEW[k], zoom) : null] as const))) as Prints;
}

/** `moves` is what they can do, if it is not what their weapon teaches. `kept` are drawings that whoever calls keeps for the next time. */
export async function createActor(look: PersonLook, unit: number, zoom: number, moves: Partial<Moves> = movesFor(look.tool), kept?: Prints): Promise<Actor> {
  // An aura is alive, and so it is not among the pictures. Only drawings that came with one keep it
  const fire = look.aura !== "none" && !kept?.aura ? new Aura(look.aura) : null; if (fire) { look = { ...look, aura: "none" }; fire.pace = 1 / 20; }
  const faceOf: Partial<Record<Face, Texture>> = {}, prints = kept ?? (await printsOf(look, zoom));
  /** What goes when this one goes. Textures that came from outside belong to whoever made them. */
  const own: Texture[] = [], take = (print: HTMLCanvasElement) => { const t = pressed(print, kept !== undefined); own.push(t); return t; };
  const texture = Object.fromEntries(PARTS.map((k) => { const print = prints[k]; return [k, print instanceof HTMLCanvasElement ? take(print) : print]; })) as Record<Part, Texture | null>;
  let faces: Promise<void> | null = null, gone = false;
  const loadFaces = async (pause?: () => Promise<void>, drawn?: (mood: Face) => Promise<Texture>) => {
    if (look.traits?.includes("mouthless")) return;
    for (const mood of ["shout", "hurt", "focus", "blink", "joy"] as const) {
      await pause?.();
      if (gone) return;
      const t = drawn ? await drawn(mood) : await raster(drawFace({ ...look, mood }), VIEW.head, zoom);
      if (!drawn) own.push(t);
      if (gone) { if (!drawn) t.destroy(true); return; }
      faceOf[mood] = t;
    }
  };
  const root = new Container(), body = new Container(), shadow = new Graphics().ellipse(0, 0, 100, 17).fill({ color: 0x07050f, alpha: 0.24 }).ellipse(0, 0, 70, 11).fill({ color: 0x07050f, alpha: 0.24 }), trail = new Graphics(), gleam = new Graphics(), skeleton = new Graphics();
  body.position.set(-FEET[0] * unit, -FEET[1] * unit); body.scale.set(unit); shadow.scale.set(unit);
  root.addChild(shadow, body);

  // ── Pictures on nets, and pictures that only turn ──
  const nets: Partial<Record<Part, Net>> = {}, sprites: Partial<Record<Part, Sprite>> = {};
  const net = (k: Part, cols: readonly number[], rows: readonly number[]) => {
    const t = texture[k]; if (!t) return;
    nets[k] = netOf(t, VIEW[k], cols, rows);
  };
  const held = (k: Part, at: Point) => { const t = texture[k]; if (t) sprites[k] = heldAt(t, VIEW[k], at); };
  const shoulder = { near: shoulderOf(look.frame, "near"), far: shoulderOf(look.frame, "far") }, /** Lines along a limb. With only a few, its edges would turn into saws where it bends. */ along = (v: View, axis: number, ...more: readonly number[]) => [v[0], ...[-40, -28, -18, -9, 0, 9, 18, 28, 40, ...more].map((d) => axis + d).filter((x) => x > v[0] + 4 && x < v[0] + v[2] - 4), v[0] + v[2]], end = (v: View) => v[1] + v[3];
  for (const [k, at] of [["arm", shoulder.near], ["farArm", shoulder.far]] as const) net(k, along(VIEW[k], at[0]), limbRows(VIEW[k][1], end(VIEW[k]), [[at[1] + BONES.upperArm, 27]]));
  for (const [k, at] of [["nearLeg", HIPS.near], ["farLeg", HIPS.far]] as const) net(k, along(VIEW[k], at[0], 34, 46, 52, 60), limbRows(VIEW[k][1], end(VIEW[k]), [[at[1] + BONES.thigh, 32], [at[1] + BONES.thigh + BONES.shin, 16]]));
  net("torso", evenly(VIEW.torso[0], VIEW.torso[0] + VIEW.torso[2], 8), [...evenly(VIEW.torso[1], TRUNK.neck[1], 6), high(262), high(296), ...evenly(high(326), high(402), 5), ...evenly(TRUNK.belt, high(520), 7), ...evenly(high(545), end(VIEW.torso), 4)]);
  // Whatever swings has a chain of its own. A great scroll does not swing, it is strapped on
  const tails = !look.traits?.includes("robe"), cloths = (Object.keys(TIES) as Part[]).flatMap((k, i): Cloth[] => {
    const t = texture[k], [x, , w] = VIEW[k], { second, ...own }: { second?: Pick<Tie, "knot" | "end"> } & Partial<Tie> = (k === "hair" && HAIR_TIES[look.hair]) || (k === "robe" && tails ? TAIL : {}); if (!t || (k === "cloak" && STIFF.includes(look.back))) return [];
    const cloth = (tie: Tie, a: number, z: number, seed: number): Cloth => ({ part: k, tie, chain: new Chain(tie, seed), ...netOf(t, VIEW[k], evenly(a, z, 12), evenly(VIEW[k][1], end(VIEW[k]), 14)) });
    return second ? [cloth({ ...TIES[k]!, ...own }, x, x + w / 2, i * 1.7), cloth({ ...TIES[k]!, ...second }, x + w / 2, x + w, i * 1.7 + 0.8)] : [cloth({ ...TIES[k]!, ...own }, x, x + w, i * 1.7)];
  });
  if (STIFF.includes(look.back)) held("cloak", TRUNK.waist);
  // Hands and weapons are drawn as they are held in the first pose. From there they only turn
  const near = gripOf(look, "near"), far = gripOf(look, "far");
  held("tool", near.at); held("hand", near.at); held("farTool", far.at); held("farHand", far.at); held("head", NECK); held("sheath", raised([306, 404])); held("aura", [248, 690]); held("float", [250, 320]);
  for (const k of PARTS) { if (k === "tool") body.addChild(trail); for (const o of [nets[k]?.mesh, sprites[k], ...cloths.filter((c) => c.part === k).map((c) => c.mesh)]) if (o) body.addChild(o); if (k === "tool") body.addChild(gleam); }
  if (fire) { body.addChildAt(fire.behind, 0); body.addChild(fire.before); fire.power = CALMLY; }
  body.addChild(skeleton); skeleton.visible = false;

  const skirt = new Chain(SKIRT, 9);
  const animator = new Animator<Move>(moves, "idle"), calm = texture.head, long = sprites.tool?.scale.x ?? 1, longF = sprites.farTool?.scale.x ?? 1;
  let now = solve(animator.pose, look.frame), clock = 0, glow: number | null = null, gaze = 0;
  const hex = (c: string | number) => (typeof c === "string" ? c : `#${c.toString(16).padStart(6, "0")}`), /** So that not everybody's steel shines at once. */ steel = Number.parseInt(look.colors[0].slice(1), 16) % 5;
  const drift: [number, number] = [0, 0];
  // Two hands on one shaft: the far one goes where the near one takes it
  const holding = (b: Bones, grip: number): Bones => { const shaft = bladeAt(look.tool, b.armN, near.angle)?.shaft; return shaft ? { ...b, armF: holdOn(b.armF, shaft, grip) } : b; };

  const onHips = (p: Point, b: Bones): Point => { const [x, y] = turned(p[0] - TRUNK.hips[0], p[1] - TRUNK.hips[1], b.trunk.hip); return [b.trunk.hips[0] + x, b.trunk.hips[1] + y]; };
  const put = (k: Part, [x, y]: Point, turn: number) => { const s = sprites[k]; if (!s) return; s.position.set(x, y); s.rotation = turn; };
  const tieTo = ({ part: k, tie: { knot } }: Cloth, b: Bones): [Point, number] => {
    const lean = b.trunk.hip + b.trunk.chest;
    if (k === "hair" || k === "braid") { const [x, y] = turned(knot[0] - NECK[0], knot[1] - NECK[1], b.head); return [[b.neck[0] + x, b.neck[1] + y], b.head]; }
    if (k === "robe" && tails) return [onHips(knot, b), b.trunk.hip];
    const [x, y] = turned(knot[0] - TRUNK.neck[0], knot[1] - TRUNK.neck[1], lean); return [[b.collar[0] + x, b.collar[1] + y], lean];
  };
  function drawTrail(): void {
    trail.clear();
    const clip = animator.clip, t = animator.time; halo();
    if (!clip.trail || !bladeAt(look.tool, now.armN, near.angle) || t < clip.trail[0] || t > clip.trail[1] + 0.1) return;
    // The poses of the last moments are looked up again, so the line is round however slow the computer is
    const n = 40, past = 0.12, line: [Point, Point][] = [];
    for (let i = 0; i <= n; i++) { const at = t - (past * i) / n; if (at < clip.trail[0] || at > clip.trail[1]) continue; const { from, to } = bladeAt(look.tool, solve(sample(clip, at), look.frame).armN, near.angle)!; line.push([from, to]); }
    if (line.length < 3) return;
    // The edge of the cut lies a little outside of its colours, as on a drawing in ink
    const left = clamp(1 - (t - clip.trail[1]) / 0.12, 0, 1), ribbon = (wide: number, out: number, color: string | number, alpha: number) => {
      const at = (i: number, k: number): Point => { const [g, p] = line[i]!; return [lerp(p[0], g[0], k), lerp(p[1], g[1], k)]; };
      for (let i = 0; i < line.length; i++) { const [x, y] = at(i, -out); if (i) trail.lineTo(x, y); else trail.moveTo(x, y); }
      for (let i = line.length - 1; i >= 0; i--) { const [x, y] = at(i, wide * (1 - i / (line.length - 1)) ** 0.8); trail.lineTo(x, y); }
      trail.closePath().fill({ color, alpha: alpha * left });
    };
    const color = glow ?? look.colors[0];
    ribbon(1, 0.05, INK, 0.5); ribbon(0.92, 0, color, 0.85); ribbon(0.62, 0, mix(hex(color), "#fff4d8", 0.7), 0.95); ribbon(0.3, 0, 0xffffff, 1);
  }
  /** Around the steel, or around the fists of whoever needs none. */
  function halo(): void {
    gleam.clear(); const blade = bladeAt(look.tool, now.armN, near.angle), other = bladeAt(look.tool, now.armF, far.angle, "far"), lit = glow ?? 0;
    if (glow !== null) {
      const beat = 1 + 0.16 * Math.sin(clock * 23), along = ({ from, to }: { from: Point; to: Point }) => { for (const [w, color, alpha] of [[38, lit, 0.3], [24, lit, 0.55], [13, mix(hex(lit), "#ffffff", 0.6), 0.9]] as const) trail.moveTo(from[0], from[1]).lineTo(to[0], to[1]).stroke({ width: w * beat, color, alpha, cap: "round" }); };
      if (blade) along(blade); if (other) along(other);
      if (!blade) for (const { end: [x, y] } of [now.armF, now.armN]) trail.circle(x, y, 40 * beat).fill({ color: lit, alpha: 0.3 }).circle(x, y, 29 * beat).fill({ color: lit, alpha: 0.5 }).circle(x, y, 20 * beat).fill({ color: mix(hex(lit), "#ffffff", 0.6), alpha: 0.85 });
    }
    // Now and then a light runs along the steel of whoever only stands there
    const k = ((clock + steel) % 5.2) / 0.42; if (k >= 1 || !blade || animator.playing !== "idle") return;
    const { from: [x1, y1], to: [x2, y2] } = blade, far2 = Math.hypot(x2 - x1, y2 - y1) || 1, [u, v] = [(x2 - x1) / far2, (y2 - y1) / far2], x = lerp(x1, x2, k), y = lerp(y1, y2, k), w = 15 * Math.sin(k * Math.PI);
    gleam.poly([x - u * w * 2.6, y - v * w * 2.6, x - v * w * 0.45, y + u * w * 0.45, x + u * w * 2.6, y + v * w * 2.6, x + v * w * 0.45, y - u * w * 0.45]).fill(0xffffff).poly([x - v * w * 1.9, y + u * w * 1.9, x + u * 2.4, y + v * 2.4, x + v * w * 1.9, y - u * w * 1.9, x - u * 2.4, y - v * 2.4]).fill(0xffffff);
  }
  function drawBones(b: Bones): void {
    skeleton.clear();
    const line = (a: Point, z: Point) => skeleton.moveTo(a[0], a[1]).lineTo(z[0], z[1]).stroke({ color: 0xffffff, width: 7, cap: "round" }).moveTo(a[0], a[1]).lineTo(z[0], z[1]).stroke({ color: 0xd2433a, width: 3.5, cap: "round" });
    for (const l of [b.armF, b.legF, b.legN, b.armN]) { line(l.root, l.joint); line(l.joint, l.end); }
    line(b.trunk.hips, b.neck);
    for (const l of [b.armF, b.legF, b.legN, b.armN]) for (const p of [l.root, l.joint, l.end]) skeleton.circle(p[0], p[1], 6).fill(0xffffff).circle(p[0], p[1], 3.6).fill(0x2b1628);
  }
  function place(dt: number, wind: number): void {
    clock += dt;
    const hips: Point = [TRUNK.hips[0] + animator.pose.x, TRUNK.hips[1] + animator.pose.y];
    skirt.step(dt, hips, animator.pose.hip * (Math.PI / 180) * 0.3, wind);
    // The pose belongs to the clip, so the head goes back to where it was as soon as the bones know
    animator.pose.head += gaze;
    const b = (now = holding(solve(animator.pose, look.frame, -clamp(skirt.turns[4]! - skirt.turns[0]!, -0.7, 0.7) * 0.8), animator.pose.grip));
    animator.pose.head -= gaze;
    for (const c of cloths) { const [at, turn] = tieTo(c, b); if (dt || !clock) c.chain.step(dt, at, turn, wind); bendNet(c, (f, to) => { bendCloth(f, to, c.tie.knot, c.tie.end, at, c.chain.turns); if (c.part === "robe") layDown(to); }); }
    bendNet(nets.torso, (f, to) => bendTrunk(f, to, TRUNK, b.trunk));
    for (const [k, l, top] of [["arm", b.armN, shoulder.near], ["farArm", b.armF, shoulder.far]] as const) bendNet(nets[k], (f, to) => bendLimb(f, to, { top, bones: [BONES.upperArm, BONES.forearm], round: [24, 1], half: [18] }, l.root, [l.upper, l.lower, l.lower]));
    for (const [k, l, top] of [["nearLeg", b.legN, HIPS.near], ["farLeg", b.legF, HIPS.far]] as const) bendNet(nets[k], (f, to) => { bendLimb(f, to, { top, bones: [BONES.thigh, BONES.shin], round: [30, 14], half: [27] }, l.root, [l.upper, l.lower, l.tip]); bendToes(f, to, [top[0], top[1] + BONES.thigh + BONES.shin], l.end, l.tip, k === "farLeg" ? GROUND - 8 : GROUND); });
    put("tool", b.armN.end, near.angle - b.armN.tip); put("hand", b.armN.end, near.angle - b.armN.tip); put("farTool", b.armF.end, far.angle - b.armF.tip); put("farHand", b.armF.end, far.angle - b.armF.tip);
    sprites.tool?.scale.set(long * (bladeAt(look.tool, b.armN, near.angle)?.size ?? 1)); sprites.farTool?.scale.set(longF * (bladeAt(look.tool, b.armF, far.angle, "far")?.size ?? 1));
    put("head", b.neck, b.head);
    const lean = b.trunk.hip + b.trunk.chest, on = (p: Point) => onHips(p, b);
    put("sheath", on(raised([306, 404])), b.trunk.hip + clamp(skirt.turns[2]! - skirt.turns[0]!, -0.4, 0.4) * 0.5); put("cloak", on(TRUNK.waist), lean);
    put("aura", [248 + animator.pose.x, 690], 0);
    // Seals keep their distance to the head, a little late. They go out when their master falls
    const seals = sprites.float; if (seals) { const late = dt ? 1 - Math.exp(-dt * 9) : 1; drift[0] += (b.neck[0] - NECK[0] - drift[0]) * late; drift[1] += (b.neck[1] - NECK[1] - drift[1]) * late; put("float", [250 + drift[0], 320 + drift[1] + Math.sin(clock * 1.4) * 14], Math.sin(clock * 0.9) * 0.05); seals.alpha = 1 - clamp((animator.pose.y - 130) / 70, 0, 1); }
    const face = animator.face, head = sprites.head; if (head && calm) head.texture = (face && faceOf[face]) || calm;
    // The shadow stays on the ground and gets smaller under a leap
    const high = clamp((60 - animator.pose.y) / 260, 0, 1); shadow.position.x = animator.pose.x * unit; shadow.scale.set(unit * (1.12 - high * 0.4), unit); shadow.alpha = 1 - high * 0.45;
    if (fire) flare(fire, dt, wind, high);
    drawTrail(); if (skeleton.visible) drawBones(b);
  }
  /** Fire follows what the body does, a little late: it streams behind a runner, and flares up with the chakra. */
  function flare(f: Aura, dt: number, wind: number, high: number): void {
    const want = BURNS[animator.playing] ?? CALMLY, breeze = Math.sin(clock * 0.8) * 0.14, lean = clamp(wind / 340, -3.2, 3.2) + breeze;
    f.power += (want - f.power) * (1 - Math.exp(-dt * (want > f.power ? 9 : 3.5))); f.lean += (lean - f.lean) * (1 - Math.exp(-dt * 11));
    // In the air there is no ground to burn on
    f.behind.position.set(248 + animator.pose.x * 0.8, 700 + Math.min(0, animator.pose.y) * 0.85); f.before.position.set(f.behind.x, 700); f.update(dt); f.before.alpha *= 1 - high;
  }
  place(0, 0);
  return {
    root, body, shadow, animator, aura: fire,
    update(dt, wind = 0) { animator.update(dt); place(dt * animator.rate, wind); },
    seek(name, time) { animator.seek(name, time); for (const c of [...cloths.map((x) => x.chain), skirt]) c.forget(); place(0, 0); place(1 / 60, 0); },
    showBones(on) { skeleton.visible = on; if (on) drawBones(now); },
    gaze(degrees) { gaze = degrees; },
    light(color) { glow = color; },
    blade() { const b = bladeAt(look.tool, now.armN, near.angle); return b && ([b.from, b.to].map(([x, y]) => [(x - FEET[0]) * unit, (y - FEET[1]) * unit] as const) as unknown as [Point, Point]); },
    loadFaces: (pause, drawn) => (faces ??= loadFaces(pause, drawn)),
    destroy() { gone = true; fire?.destroy(); root.destroy({ children: true }); for (const t of own) t.destroy(true); },
  };
}
