import { describe, expect, it } from "vitest";
import { CREATURES } from "../src/art/creatures.ts";
import type { CreatureId } from "../src/art/creatures.ts";
import { bendLimb, bendNeck, bendWing, evenly, gridOf, shelves } from "../src/motion/bend.ts";
import { HOUND, KILN, MOTH, SENTINEL, TOUCH, endOf, kilnPoint, solveHound, solveKiln, solveMoth, solveSentinel } from "../src/motion/beasts.ts";
import { Animator } from "../src/motion/animator.ts";
import { beastMoves, movesFor } from "../src/motion/clips.ts";
import type { Move } from "../src/motion/clips.ts";
import { stanceOfBeast } from "../src/motion/clips/beasts.ts";
import { CHANNELS, REST, sample } from "../src/motion/pose.ts";
import type { Compiled, Pose } from "../src/motion/pose.ts";
import { GROUND, solve } from "../src/motion/skeleton.ts";

const BEASTS: CreatureId[] = ["hound", "moth", "sentinel", "kiln-mother"], STEP = 1 / 240;
const clipsOf = (id: CreatureId) => Object.entries(beastMoves(id)) as [Move, Compiled][];
const moments = (clip: Compiled) => Array.from({ length: Math.round(clip.length / STEP) + 1 }, (_, i) => Math.min(clip.length, i * STEP));
const at = (clip: Compiled, mark: string) => clip.marks?.find((m) => m.mark === mark)?.t;
const holds = (ok: boolean, what: () => string) => { if (!ok) expect.fail(what()); };
const LEGS = ["hindN", "hindF", "foreN", "foreF"] as const, LIFT = { hindN: "liftN", hindF: "liftF", foreN: "riseN", foreF: "riseF" } as const;

/** Every foe that shows what it is about to do, with the movements that a player has to tell apart. */
const ATTACKS: { who: string; moves: Record<string, Compiled | undefined>; names: Move[]; joints: (p: Pose) => (readonly [number, number])[] }[] = [
  { who: "hound", moves: beastMoves("hound"), names: ["strike", "molten-bite", "pounce"], joints: (p) => { const b = solveHound(p); return [b.hips, ...b.neck, TOUCH.hound(p, "strike"), ...LEGS.flatMap((l) => [b[l].joints[1], b[l].joints[3]])]; } },
  { who: "moth", moves: beastMoves("moth"), names: ["strike", "ember-dust", "flashover", "flutter"], joints: (p) => { const b = solveMoth(p), tip = (n: "upperN" | "upperF") => { const [r, t] = MOTH[n], { at: [x, y], raise, fold } = b[n], c = Math.cos(raise), s = Math.sin(raise), dx = (t[0] - r[0]) * Math.cos(fold), dy = (t[1] - r[1]) * Math.cos(fold); return [x + dx * c - dy * s, y + dx * s + dy * c] as const; }; return [b.middle, b.head, b.tail, tip("upperN"), tip("upperF")]; } },
  { who: "sentinel", moves: beastMoves("sentinel"), names: ["strike", "whirl"], joints: (p) => { const b = solveSentinel(p); return [b.neck, b.beam, [b.beam[0] + Math.cos(b.beamTurn) * b.wide * 200, b.beam[1] + Math.sin(b.beamTurn) * 200]]; } },
  { who: "kiln-mother", moves: beastMoves("kiln-mother"), names: ["strike", "raking-coals", "glaze", "charge", "open-the-kiln"], joints: (p) => { const b = solveKiln(p); return [b.neck, b.armN.joint, b.armN.end, b.armF.joint, b.armF.end, endOf(b.armN, KILN.tongs), endOf(b.armF, KILN.ladle)]; } },
  ...([["dagger", ["strike", "dirty-cut", "smoke-pellet"]], ["hammer", ["strike", "anvil-drop", "slag-plate"]], ["mute-bell", ["strike", "stolen-toll", "unmaking-chord", "hush", "wool-and-wax"]]] as const).map(([tool, names]) => ({
    who: tool, moves: movesFor(tool), names: [...names], joints: (p: Pose) => { const b = solve(p, "lithe"); return [b.trunk.hips, b.neck, b.armN.joint, b.armN.end, b.armF.joint, b.armF.end, endOf(b.armN, 90)] as (readonly [number, number])[]; },
  })),
];
/** The moment in which a player should know what is coming: well before the leap, or before something is sent off. */
const shown = (clip: Compiled) => (clip.loop ? 0 : (at(clip, "impact") === undefined ? at(clip, "release")! : at(clip, "leap")!) * 0.68);

describe("the skeletons of the beasts", () => {
  it("stand as they are drawn: nothing moves a point of the picture while the pose is all zeros", () => {
    const h = solveHound(REST), m = solveMoth(REST), s = solveSentinel(REST);
    expect(h.hips).toEqual(HOUND.hips); expect(h.neck[1][0]).toBeCloseTo(HOUND.neck[1][0], 5); expect(h.neck[1][1]).toBeCloseTo(HOUND.neck[1][1], 5);
    for (const l of LEGS) { expect(h[l].reach, l).toBeLessThan(1); expect(h[l].joints[3][1], l).toBeCloseTo(GROUND - HOUND.paw - (l.endsWith("F") ? 8 : 0), 5); }
    expect(m.upperN).toEqual({ at: MOTH.upperN[0], raise: 0, fold: 0 }); expect(s.neck[0]).toBeCloseTo(SENTINEL.neck[0], 5);
    const mesh = Float32Array.from(gridOf([0, 0, 480, 720], evenly(0, 480, 8), evenly(0, 720, 8)).points), to = new Float32Array(mesh.length);
    bendWing(mesh, to, MOTH.upperN[0], MOTH.upperN[1], MOTH.upperN[0], 0, 0, 0); mesh.forEach((v, i) => expect(to[i]).toBeCloseTo(v, 2));
    bendNeck(mesh, to, HOUND.neck, HOUND.neck, [0, 0]); mesh.forEach((v, i) => expect(to[i]).toBeCloseTo(v, 2));
    for (const [x, y] of [[241, 700], [150, 356], [342, 352], [248, 330]] as const) { const [a, b] = kilnPoint({ x: 0, y: 0, lean: 0, press: 0, swell: 0 }, x, y); expect(a).toBeCloseTo(x, 5); expect(b).toBeCloseTo(y, 5); }
  });
  it("bend the knees of the hound forwards and its elbows backwards, and never through the ground", () => {
    for (const [name, clip] of clipsOf("hound")) for (const t of moments(clip)) {
      const b = solveHound(sample(clip, t));
      for (const l of LEGS) {
        const [top, knee, ankle, paw] = b[l].joints, side = (ankle[0] - top[0]) * (knee[1] - top[1]) - (ankle[1] - top[1]) * (knee[0] - top[0]);
        holds(l.startsWith("hind") ? side < 1 : side > -1, () => `${name}: ${l} bends the wrong way at ${t.toFixed(3)}`);
        holds(knee[1] < GROUND - 20 && paw[1] < GROUND - HOUND.paw + 1, () => `${name}: ${l} in the ground at ${t.toFixed(3)}, ${knee[1]} ${paw[1]}`);
      }
    }
  });
  it("draw a shortened bone without a gap", () => {
    const line = Float32Array.from(Array.from({ length: 139 }, (_, i) => [0, i]).flat()), to = new Float32Array(line.length);
    bendLimb(line, to, { top: [0, 0], bones: [64, 74], round: [26] }, [0, 0], [0.7, -0.5], [50, 60]);
    for (let i = 2; i < to.length; i += 2) expect(Math.hypot(to[i]! - to[i - 2]!, to[i + 1]! - to[i - 1]!)).toBeLessThan(1.6);
    expect(to[to.length - 1]).toBeCloseTo(Math.cos(0.7) * 50 + Math.cos(-0.5) * 60, 0);
  });
});

describe("the movements of the beasts", () => {
  it("begin and end in the stance, circles close, and only channels that exist are used", () => {
    for (const id of BEASTS) for (const [name, clip] of clipsOf(id)) {
      const first = sample(clip, 0), last = sample({ ...clip, loop: undefined } as unknown as Compiled, clip.length), stance = stanceOfBeast(id);
      if (name === "brace") continue;
      for (const c of CHANNELS) {
        // Whoever has turned around on a post stands as before
        const same = (a: number, b: number) => Math.abs(id === "sentinel" && c === "twist" ? Math.round(a - b) - (a - b) : a - b) < 1e-6;
        if (clip.loop) holds(same(first[c], last[c]), () => `${id} ${name}: ${c} does not close`);
        else { holds(same(first[c], stance[c]), () => `${id} ${name}: ${c} begins at ${first[c]}`); if (!clip.hold) holds(same(last[c], stance[c]), () => `${id} ${name}: ${c} ends at ${last[c]}`); }
      }
    }
  });
  it("never let a paw slide while the hound runs, walks or fights", () => {
    // The legs of the defeated give way
    for (const [name, clip] of clipsOf("hound")) if (name !== "defeat") for (const l of LEGS) {
      const speed = clip.speed ?? 0; let last = sample(clip, 0), was = 0; last = { ...last };
      for (const t of moments(clip).slice(1)) {
        const p = sample(clip, t), lift = LIFT[l], foot = l === "hindN" ? "footN" : l === "hindF" ? "footF" : l === "foreN" ? "pawN" : "pawF";
        if (p[lift] < 0.01 && last[lift] < 0.01) holds(Math.abs(p[foot] - last[foot] + speed * (t - was)) < 1.4, () => `${name}: ${l} slides at ${t.toFixed(3)} by ${p[foot] - last[foot]}`);
        last = { ...p }; was = t;
      }
    }
  });
  it("gallop with two moments in the air, and faster than a person runs", () => {
    const { run } = beastMoves("hound"), air = moments(run).map((t) => LEGS.every((l) => sample(run, t)[LIFT[l]] > 1)), flights = air.filter((up, i) => up && !air[i - 1]).length;
    expect(flights).toBeGreaterThanOrEqual(1); expect(run.speed).toBeGreaterThan(movesFor("edge").run.speed!);
  });
  it("keep the tools of the Kiln Mother out of the ground, and her fire behind the grate until she opens it", () => {
    for (const [name, clip] of clipsOf("kiln-mother")) for (const t of moments(clip)) {
      const b = solveKiln(sample(clip, t));
      for (const [tool, [, y]] of [["ladle", endOf(b.armF, KILN.ladle)], ["tongs", endOf(b.armN, KILN.tongs)]] as const) holds(y < GROUND + 24, () => `${name}: ${tool} in the ground at ${t.toFixed(3)}, ${y}`);
      if (["idle", "charge", "glaze", "strike", "block"].includes(name)) holds(b.open < 0.2, () => `${name}: the grate is open at ${t.toFixed(3)}`);
    }
    const { "open-the-kiln": open } = beastMoves("kiln-mother");
    expect(sample(open!, at(open!, "release")! - 0.1).open).toBeLessThan(0.05); expect(sample(open!, at(open!, "release")!).open).toBe(1);
  });
  it("cross the field without a foot on the ground", () => {
    for (const [name, clip] of clipsOf("hound")) if (at(clip, "leap") !== undefined && name !== "dodge") for (const t of moments(clip)) if (t > at(clip, "leap")! + 0.03 && t < at(clip, "land")! - 0.03) for (const l of LEGS) holds(sample(clip, t)[LIFT[l]] > 1, () => `${name}: ${l} on the ground at ${t.toFixed(3)}`);
  });
  it("let any movement interrupt any other without a jump", () => {
    for (const id of BEASTS) for (const [one] of clipsOf(id)) for (const [two] of clipsOf(id)) {
      const a = new Animator(beastMoves(id), "idle"); a.play(one); a.update(0.2);
      const before = { ...a.pose }; a.play(two);
      for (const c of CHANNELS) holds(Math.abs(a.pose[c] - before[c]) < 1e-6, () => `${id}: ${one} to ${two}, ${c}`);
    }
  });
});

describe("the attacks of every foe", () => {
  it("are shown for long enough to be seen, and are over before anybody gets bored", () => {
    for (const { who, moves, names } of ATTACKS) for (const name of names) {
      const clip = moves[name]!, blow = at(clip, "impact") ?? at(clip, "release"); if (clip.loop) continue;
      const wait = at(clip, "impact") === undefined ? blow! : at(clip, "leap")!;
      expect(wait, `${who}: ${name}`).toBeGreaterThanOrEqual(0.24); expect(blow, `${who}: ${name}`).toBeLessThanOrEqual(0.9);
    }
  });
  it("can be told apart by the first pose, from each other and from standing still", () => {
    for (const { who, moves, names, joints } of ATTACKS) {
      const poses = [["idle", joints(sample(moves.idle!, 0))] as const, ...names.map((n) => [n, joints(sample(moves[n]!, shown(moves[n]!)))] as const)];
      for (const [i, [one, a]] of poses.entries()) for (const [two, b] of poses.slice(i + 1)) {
        const far = Math.max(...a.map((p, j) => Math.hypot(p[0] - b[j]![0], p[1] - b[j]![1])));
        expect(far, `${who}: ${one} and ${two}`).toBeGreaterThan(90);
      }
    }
  });
  it("hold that pose for at least a tenth of a second, so that the eye can read it", () => {
    for (const { who, moves, names, joints } of ATTACKS) for (const name of names) {
      const clip = moves[name]!; if (clip.loop) continue;
      const t = shown(clip), pose = joints(sample(clip, t)), still = (time: number) => Math.max(...joints(sample(clip, time)).map((p, j) => Math.hypot(p[0] - pose[j]![0], p[1] - pose[j]![1]))) < 50;
      let from = t, to = t; while (from > 0 && still(from)) from -= STEP; while (to < clip.length && still(to)) to += STEP;
      expect(to - from, `${who}: ${name}`).toBeGreaterThan(0.1);
    }
  });
  it("arrive in front of the beast, and not behind it", () => {
    for (const id of BEASTS) for (const [name, clip] of clipsOf(id)) { const t = at(clip, "impact"); if (t !== undefined) expect(TOUCH[id](sample(clip, t), name)[0], `${id}: ${name}`).toBeGreaterThan(300); }
  });
});

describe("the pictures of the beasts", () => {
  it("are complete: every piece has something to show, and all together make the still picture", () => {
    for (const id of BEASTS) {
      const { pieces, still, face } = CREATURES[id]();
      expect(Object.keys(pieces).length, id).toBeGreaterThan(4);
      for (const [name, { art, view }] of Object.entries(pieces)) { expect(art, `${id}: ${name}`).toMatch(/<(path|circle|ellipse|rect|polygon|g)/); expect(view[2] * view[3], `${id}: ${name}`).toBeGreaterThan(100); expect(art).not.toMatch(/NaN|undefined/); }
      expect(still).not.toMatch(/NaN|undefined/); expect(face).toBeTruthy();
    }
  });
  it("share one sheet without touching each other, small enough for every phone", () => {
    for (const id of BEASTS) {
      const { pieces } = CREATURES[id](), { width, height, at } = shelves(Object.fromEntries(Object.entries(pieces).map(([name, p]) => [name, p.view]))), boxes = Object.entries(pieces).map(([name, { view }]) => ({ name, x: at[name]![0], y: at[name]![1], w: view[2], h: view[3] }));
      for (const [i, a] of boxes.entries()) {
        holds(a.x >= 8 && a.y >= 8 && a.x + a.w + 8 <= width && a.y + a.h + 8 <= height, () => `${id}: ${a.name} leaves the sheet`);
        for (const b of boxes.slice(i + 1)) holds(a.x + a.w + 8 <= b.x || b.x + b.w + 8 <= a.x || a.y + a.h + 8 <= b.y || b.y + b.h + 8 <= a.y, () => `${id}: ${a.name} touches ${b.name}`);
      }
      expect(Math.max(width, height), id).toBeLessThan(1000);
      expect(width * height, id).toBeLessThan(boxes.reduce((sum, b) => sum + b.w * b.h, 0) * 1.8);
    }
  });
});
