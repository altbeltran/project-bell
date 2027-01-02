import { Container, Graphics } from "pixi.js";
import type { Sprite, Texture } from "pixi.js";
import { CREATURES, HEARTH } from "../art/creatures.ts";
import type { CreatureId } from "../art/creatures.ts";
import type { Point } from "../art/pen.ts";
import type { Actor } from "./actor.ts";
import { Animator } from "./animator.ts";
import { HOUND, KILN, MOTH, SENTINEL, kilnPoint, onBack, solveHound, solveKiln, solveMoth, solveSentinel } from "./beasts.ts";
import type { Paw, Wing } from "./beasts.ts";
import { bendCloth, bendLimb, bendNeck, bendWing, clamp, evenly, flicker, turned } from "./bend.ts";
import { beastMoves } from "./clips.ts";
import type { Move } from "./clips.ts";
import { bendNet, heldAt, limbRows, netOf, rasterSheet } from "./net.ts";
import type { Net } from "./net.ts";
import type { Limb } from "./skeleton.ts";
import { Chain } from "./spring.ts";
import type { Tie } from "./spring.ts";

// Beasts, moved like people: a skeleton says where everything is, bend.ts bends the drawings, and whatever hangs or burns
// swings by itself. Only the bodies are different, so each of them has a part of its own below.

const FEET: Point = [248, 700];
export interface Beast extends Actor {
  /** How hot the fire of a kiln burns, from 0 to 5. */
  setHeat(level: number): void;
}

/** The box of pieces as pictures: some on nets, some that only turn. */
class Puppet {
  readonly body = new Container();
  private readonly nets: Record<string, Net> = {};
  private readonly sprites: Record<string, Sprite> = {};
  private readonly cloths: { name: string; tie: Tie; chain: Chain; wild: number }[] = [];
  private readonly art: ReturnType<(typeof CREATURES)[CreatureId]>["pieces"];
  private readonly textures: Record<string, Texture>;
  clock = Math.random() * 6;
  constructor(art: Puppet["art"], textures: Record<string, Texture>) { this.art = art; this.textures = textures; }
  /** A picture on a net, `cols` and `rows` cells large or with lines at certain heights. */
  net(name: string, cols: number | readonly number[], rows: number | readonly number[]): this {
    const [x, y, w, h] = this.art[name]!.view, n = netOf(this.textures[name]!, this.art[name]!.view, typeof cols === "number" ? evenly(x, x + w, cols) : cols, typeof rows === "number" ? evenly(y, y + h, rows) : rows);
    this.nets[name] = n; this.body.addChild(n.mesh);
    return this;
  }
  /** Arms and legs: a line down the middle, and more rows around the joints. */
  limb(name: string, top: Point, bones: readonly number[]): this {
    const [x, y, w, h] = this.art[name]!.view; let at = top[1];
    return this.net(name, [x, top[0], x + w], limbRows(y, y + h, bones.map((b, i) => [(at += b), [30, 18, 12][i]!] as const)));
  }
  /** A picture that turns around `at`. */
  held(name: string, at: Point): this { const s = heldAt(this.textures[name]!, this.art[name]!.view, at); this.sprites[name] = s; this.body.addChild(s); return this; }
  /** What swings by itself. Fire is `wild` as well. */
  cloth(name: string, tie: Tie, wild = 0): this { this.net(name, 10, 12); this.cloths.push({ name, tie, chain: new Chain(tie, this.cloths.length * 1.7), wild }); return this; }

  bend(name: string, how: (from: Float32Array, to: Float32Array) => void): void { bendNet(this.nets[name], how); }
  put(name: string, [x, y]: Point, turn: number, wide = 1, high = 1): void { const s = this.sprites[name]!, k = this.art[name]!.view[2] / s.texture.width; s.position.set(x, y); s.rotation = turn; s.scale.set(k * wide, k * high); }
  show(name: string, on: boolean): void { this.sprites[name]!.visible = on; }
  /** Lets one of the cloths hang from `at`, turned by `turn`. Fire gets `low` before it goes out. */
  hang(name: string, at: Point, turn: number, dt: number, wind: number, low = 1): void {
    const { tie, chain, wild } = this.cloths.find((c) => c.name === name)!;
    chain.step(dt, at, turn, wind);
    this.bend(name, (f, to) => { bendCloth(f, to, tie.knot, tie.end, at, chain.turns); if (wild) flicker(f, to, tie.knot, tie.end, this.clock, wild); if (low < 1) for (let v = 0; v < to.length; v += 2) { to[v] = at[0] + (to[v]! - at[0]) * (0.4 + low * 0.6); to[v + 1] = at[1] + (to[v + 1]! - at[1]) * low; } });
  }
  settle(): void { for (const c of this.cloths) c.chain.forget(); }
}
const from = (origin: Point, a: readonly number[], b: readonly number[], turn: number): Point => { const [x, y] = turned(b[0]! - a[0]!, b[1]! - a[1]!, turn); return [origin[0] + x, origin[1] + y]; };
/** One frame of a beast: it puts every piece in its place and says where the bones are. */
type Place = (p: Puppet, animator: Animator<Move>, dt: number, wind: number) => Point[][];
interface Kind { build(p: Puppet): void; place: Place; /** Half the width of its shadow, and how high it hangs over it. */ shadow: number; high?: number }

const PAWS = [["hindF", "hind", "F"], ["foreF", "fore", "F"], ["hindN", "hind", "N"], ["foreN", "fore", "N"]] as const;
const MANE: Tie = { knot: [370, 456], end: [206, 424], follow: 0.6, stiff: 210, calm: 13, wind: 3.4 }, BRUSH: Tie = { knot: [132, 540], end: [62, 352], follow: 0.55, stiff: 150, calm: 10, wind: 4.6 };
const LEGS: Tie = { knot: MOTH.legs[0], end: MOTH.legs[1], follow: 0.7, stiff: 170, calm: 10, wind: 3 }, feeler = ([knot, end]: readonly [Point, Point]): Tie => ({ knot, end, follow: 0.85, stiff: 260, calm: 12, wind: 4 });
const HAIR: Tie = { knot: [250, 222], end: [240, 40], follow: 0.5, stiff: 170, calm: 11, wind: 5 };
const shut = (a: Animator<Move>) => a.face === "blink" || a.face === "hurt";

const KINDS: Record<CreatureId, Kind> = {
  hound: {
    shadow: 168,
    build(p) {
      const leg = (i: number) => { const [name, kind, side] = PAWS[i]!; p.limb(name, HOUND[kind].top[side], HOUND[kind].bones); };
      leg(0); leg(1); p.cloth("tail", BRUSH, 1).net("trunk", 14, 8); leg(2); leg(3);
      p.cloth("mane", MANE, 0.8).net("neck", 8, 8).held("jaw", HOUND.jaw).held("skull", HOUND.neck[1]).held("lid", HOUND.neck[1]);
    },
    place(p, a, dt, wind) {
      const b = solveHound(a.pose), end = b.spine[4]!, skull = b.neck[1], mane = (b.head + b.neckTurn) / 2;
      const leg = (l: Paw, name: string, kind: "hind" | "fore", side: "N" | "F") => p.bend(name, (f, to) => bendLimb(f, to, { top: HOUND[kind].top[side], bones: HOUND[kind].bones, round: [26, 15, 8] }, l.joints[0], l.turns, l.long));
      for (const [name, kind, side] of PAWS) leg(b[name], name, kind, side);
      p.bend("trunk", (f, to) => bendCloth(f, to, HOUND.hips, HOUND.chest, b.hips, b.spine));
      p.hang("tail", onBack(b, BRUSH.knot), b.spine[0]! + a.pose.twist, dt, wind);
      p.bend("neck", (f, to) => bendNeck(f, to, HOUND.neck, b.neck, [end * 0.8 + b.neckTurn * 0.2, (b.head + b.neckTurn) / 2]));
      p.hang("mane", from(skull, HOUND.neck[1], MANE.knot, mane), mane, dt, wind);
      p.put("jaw", from(skull, HOUND.neck[1], HOUND.jaw, b.head), b.head + b.jaw); p.put("skull", skull, b.head); p.put("lid", skull, b.head); p.show("lid", shut(a));
      return [b.hindF.joints, b.foreF.joints, [b.hips, onBack(b, [242, 544]), onBack(b, HOUND.chest)], [...b.neck], b.hindN.joints, b.foreN.joints];
    },
  },
  moth: {
    shadow: 74, high: 300,
    build(p) {
      p.net("lowerF", 10, 8).net("upperF", 14, 8).net("tail", 6, 12).cloth("legs", LEGS).held("thorax", MOTH.middle).cloth("feelerF", feeler(MOTH.feelers[1])).held("head", MOTH.head).held("lid", MOTH.head).cloth("feelerN", feeler(MOTH.feelers[0])).net("lowerN", 10, 8).net("upperN", 14, 8);
    },
    place: (() => {
      const slow = new WeakMap<Puppet, number[]>();
      return (p, a, dt, wind) => {
        const b = solveMoth(a.pose), names = ["upperN", "upperF", "lowerN", "lowerF"] as const, was = slow.get(p) ?? names.map((n) => b[n].raise);
        slow.set(p, was);
        for (const [i, name] of names.entries()) {
          const w: Wing = b[name], [root, tip] = MOTH[name];
          // The tips bend, because the air does not let them through at once
          was[i] = was[i]! + (w.raise - was[i]!) * (dt ? 1 - Math.exp(-dt * (i > 1 ? 12 : 17)) : 1);
          const late = clamp(was[i]! - w.raise, -0.8, 0.8);
          p.bend(name, (f, to) => bendWing(f, to, root, tip, w.at, w.raise, w.fold, late));
        }
        p.bend("tail", (f, to) => bendCloth(f, to, MOTH.tail[0], MOTH.tail[1], b.tail, b.tailTurns));
        p.hang("legs", b.legs, b.legsTurn, dt, wind); p.put("thorax", b.middle, b.turn); p.put("head", b.head, b.headTurn); p.put("lid", b.head, b.headTurn); p.show("lid", shut(a));
        for (const [i, name] of (["feelerN", "feelerF"] as const).entries()) p.hang(name, from(b.head, MOTH.head, MOTH.feelers[i]![0], b.headTurn), b.headTurn, dt, wind);
        const wing = (n: "upperN" | "upperF"): Point[] => { const { at, raise, fold } = b[n], [r, t] = MOTH[n], [x, y] = turned((t[0] - r[0]) * Math.cos(fold), (t[1] - r[1]) * Math.cos(fold), raise); return [at, [at[0] + x, at[1] + y]]; };
        return [wing("upperF"), [b.head, b.middle, b.tail], wing("upperN")];
      };
    })(),
  },
  sentinel: {
    shadow: 104,
    build(p) { p.net("post", 2, 10).held("stone", [240, 700]).net("body", 6, 10).held("beam", SENTINEL.beam).held("head", SENTINEL.neck); },
    place(p, a) {
      const b = solveSentinel(a.pose), bent = (narrow: number) => (f: Float32Array, to: Float32Array) => { bendCloth(f, to, SENTINEL.foot, SENTINEL.neck, b.foot, b.turns); if (narrow < 1) for (let v = 0; v < to.length; v += 2) to[v] = to[v]! + (240 - f[v]!) * (1 - narrow); };
      p.put("stone", [240 + a.pose.x, 700 + a.pose.y], 0); p.bend("post", bent(1)); p.bend("body", bent(0.9 + 0.1 * Math.abs(b.wide)));
      // Seen from the side the beam is short, but never nothing
      const wide = Math.sign(b.wide || 1) * Math.max(0.1, Math.abs(b.wide));
      p.put("beam", b.beam, b.beamTurn * Math.sign(wide), wide); p.put("head", b.neck, b.head, Math.sign(wide) * Math.max(0.8, Math.abs(wide)));
      return [[b.foot, b.neck], [from(b.beam, SENTINEL.beam, [120, 334], b.beamTurn), from(b.beam, SENTINEL.beam, [372, 340], b.beamTurn)]];
    },
  },
  "kiln-mother": {
    shadow: 246,
    build(p) {
      const arm = (side: "N" | "F") => p.limb(`arm${side}`, KILN.shoulders[side], [KILN.upper, KILN.lower]);
      p.cloth("hair", HAIR, 0.8).held("hollow", KILN.foot).held("grate", KILN.foot).net("body", 12, 12); arm("F");
      p.held("ladle", [0, 0]).held("fistF", [0, 0]).held("shoulderF", [332, 350]).held("neck", KILN.neck).held("head", KILN.neck).held("lid", KILN.neck).held("cry", KILN.neck); arm("N");
      p.held("bladeA", [0, 0]).held("bladeB", [0, 0]).held("fistN", [0, 0]).held("shoulderN", [160, 350]);
    },
    place(p, a, dt, wind) {
      const b = solveKiln(a.pose), { now } = b, at = (q: Point) => kilnPoint(now, q[0], q[1]), foot = at(KILN.foot), wide = 1 + now.press * 0.5, high = 1 - now.press;
      p.bend("body", (f, to) => { for (let v = 0; v < f.length; v += 2) { const [x, y] = kilnPoint(now, f[v]!, f[v + 1]!); to[v] = x; to[v + 1] = y; } });
      p.put("hollow", foot, 0, wide, high); p.put("grate", [foot[0], foot[1] - Math.max(0, b.open) * 124], 0, wide, high);
      const arm = (l: Limb, side: "N" | "F") => p.bend(`arm${side}`, (f, to) => bendLimb(f, to, { top: KILN.shoulders[side], bones: [KILN.upper, KILN.lower], round: [34, 1] }, l.root, [l.upper, l.lower, l.lower]));
      arm(b.armF, "F"); arm(b.armN, "N");
      const quarter = Math.PI / 2, tilt = quarter - b.armN.tip;
      p.put("ladle", b.armF.end, quarter - b.armF.tip); p.put("fistF", b.armF.end, quarter - b.armF.tip); p.put("bladeA", b.armN.end, tilt - b.jaw / 2); p.put("bladeB", b.armN.end, tilt + b.jaw / 2); p.put("fistN", b.armN.end, tilt);
      p.put("shoulderF", at([332, 350]), b.neckTurn); p.put("shoulderN", at([160, 350]), b.neckTurn);
      p.put("neck", b.neck, (b.neckTurn + b.head) / 2);
      for (const name of ["head", "lid", "cry"]) p.put(name, b.neck, b.head);
      p.show("lid", shut(a)); p.show("cry", a.face === "shout" || a.face === "hurt");
      p.hang("hair", from(b.neck, KILN.neck, HAIR.knot, b.head), b.head, dt, wind, 1 + Math.min(0, b.open) * 0.8);
      return [[b.armF.root, b.armF.joint, b.armF.end], [foot, at(KILN.neck), b.neck], [b.armN.root, b.armN.joint, b.armN.end]];
    },
  },
};

/** Beasts of one kind look alike, so they share one sheet for as long as one of them is there. */
const sheets = new Map<string, { users: number; sheet: ReturnType<typeof rasterSheet> }>();
async function borrow(id: CreatureId, zoom: number): Promise<{ textures: Record<string, Texture>; giveBack(): void }> {
  const key = `${id} ${zoom}`, entry = sheets.get(key) ?? { users: 0, sheet: rasterSheet(CREATURES[id]().pieces, zoom) };
  entry.users++; sheets.set(key, entry);
  const giveBack = () => { if (--entry.users) return; if (sheets.get(key) === entry) sheets.delete(key); entry.sheet.then((s) => s.destroy(), () => {}); };
  try { return { textures: (await entry.sheet).textures, giveBack }; } catch (error) { giveBack(); throw error; }
}

export async function createBeast(id: CreatureId, unit: number, zoom: number): Promise<Beast> {
  const { pieces, height } = CREATURES[id](), kind = KINDS[id], { textures, giveBack } = await borrow(id, zoom);
  const puppet = new Puppet(pieces, textures), { body } = puppet, root = new Container(), shadow = new Graphics().ellipse(0, 0, kind.shadow, 17 + kind.shadow * 0.05).fill({ color: 0x07050f, alpha: 0.24 }).ellipse(0, 0, kind.shadow * 0.7, 12 + kind.shadow * 0.03).fill({ color: 0x07050f, alpha: 0.24 });
  const boss = id === "kiln-mother", aura = new Graphics(), fire = new Graphics(), steam = new Graphics(), skeleton = new Graphics();
  body.position.set(-FEET[0] * unit, -FEET[1] * unit); body.scale.set(unit); shadow.scale.set(unit); skeleton.visible = false;
  root.addChild(shadow, body);
  body.addChild(aura); kind.build(puppet);
  // The live fire burns between the hollow and the grate
  if (boss) body.addChildAt(fire, 3);
  body.addChild(steam, skeleton);
  const animator = new Animator<Move>(beastMoves(id), "idle");
  let heat = 0, painted = -1, bones: Point[][] = [];

  /** Fire is drawn anew twenty times a second, like fire in a drawn film. */
  function burn(): void {
    const t = puppet.clock, frame = Math.floor(t * 20), { x, y, swell, open } = animator.pose; if (frame === painted) return;
    painted = frame;
    const h = (96 + heat * 22) * (1 + open * 0.9 - Math.max(0, swell) * 0.35), wide = HEARTH.width / 2 + 10;
    fire.clear(); fire.position.set(HEARTH.x + x, HEARTH.y + 4 + Math.min(0, y));
    for (const [i, color] of [[0, 0xd8431f], [1, 0xff8a3d], [2, 0xffd27a], [3, 0xfff1c4]] as const) {
      const k = 1 - i * 0.22, w = wide * k; if (i === 3 && heat < 2 && open < 0.5) break;
      fire.moveTo(-w, 0);
      for (let s = 0; s <= 6; s++) fire.lineTo(-w + (w * s) / 3, -(s % 2 ? h * k * (1 + Math.sin(t * 11 + s * 2 + i) * 0.22) : h * k * 0.42) * Math.sin(((s + 1) / 8) * Math.PI) ** 0.4);
      fire.lineTo(w, 0).closePath().fill(color);
    }
    aura.clear();
    // Whoever has no fire left does not glow
    if (heat > 0 && open >= 0) for (let i = 3; i > 0; i--) aura.ellipse(HEARTH.x + x, 700 - height * 0.42, 200 + heat * 19 + i * 34 + Math.sin(t * 5) * 6, 272 + heat * 15 + i * 34).fill({ color: 0xff5a1f, alpha: 0.03 * heat });
    steam.clear();
    if (heat >= 3 || open < -0.2) for (let i = 0; i < 4; i++) { const k = (t * 0.6 + i / 4) % 1; steam.circle(136 + i * 67 + x + Math.sin(t * 2 + i) * 17, 700 - height * 0.78 - k * 168, 17 + k * 30).fill({ color: 0xffffff, alpha: 0.14 * (1 - k) }); }
  }
  function drawBones(): void {
    skeleton.clear();
    for (const [width, color] of [[7, 0xffffff], [3.5, 0xd2433a]] as const) for (const line of bones) { line.forEach(([x, y], i) => (i ? skeleton.lineTo(x, y) : skeleton.moveTo(x, y))); skeleton.stroke({ color, width, cap: "round", join: "round" }); }
    for (const [x, y] of bones.flat()) skeleton.circle(x, y, 6).fill(0xffffff).circle(x, y, 3.6).fill(0x2b1628);
  }
  function place(dt: number, wind: number): void {
    puppet.clock += dt;
    bones = kind.place(puppet, animator, dt, wind);
    if (boss) burn();
    // The shadow stays on the ground and gets smaller under a leap
    const high = clamp(((kind.high ?? 0) - animator.pose.y) / 420, 0, 1); shadow.position.x = animator.pose.x * unit; shadow.scale.set(unit * (1.04 - high * 0.4), unit); shadow.alpha = 1 - high * 0.45;
    if (skeleton.visible) drawBones();
  }
  place(0, 0);
  return {
    root, body, shadow, animator, aura: null,
    update(dt, wind = 0) { animator.update(dt); place(dt * animator.rate, wind); },
    seek(name, time) { animator.seek(name, time); puppet.settle(); place(0, 0); place(1 / 60, 0); },
    showBones(on) { skeleton.visible = on; if (on) drawBones(); },
    setHeat(level) { heat = level; painted = -1; },
    loadFaces: async () => {}, gaze() {}, light() {}, blade: () => null,
    destroy() { root.destroy({ children: true }); giveBack(); },
  };
}
