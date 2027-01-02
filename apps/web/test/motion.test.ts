import { describe, expect, it } from "vitest";
import { APPEARANCE, DEFAULT_APPEARANCE } from "@bell/content";
import { drawFace, drawParts, drawPerson, playerLook, PARTS } from "../src/art/person.ts";
import { BONES, HIPS } from "../src/art/rig.ts";
import { Animator } from "../src/motion/animator.ts";
import { BALL, RAD, bendCloth, bendLimb, bendToes, evenly, gridOf, turned } from "../src/motion/bend.ts";
import { HELD, bladeAt, gripOf, holdOn } from "../src/motion/blade.ts";
import { BLOCK, SHARED, STANCE, STYLES, STYLE_OF, beastMoves, movesFor, movesOf } from "../src/motion/clips.ts";
import type { ClipName, Move, StyleName } from "../src/motion/clips.ts";
import { SKILL_CLIPS } from "../src/motion/clips/skills.ts";
import { SCENES } from "../src/motion/clips/ultimates.ts";
import { CHANNELS, sample } from "../src/motion/pose.ts";
import type { Clip, Compiled, Pose } from "../src/motion/pose.ts";
import { GROUND, ankleOf, solve } from "../src/motion/skeleton.ts";
import { Chain } from "../src/motion/spring.ts";

const NAMES = Object.keys(SHARED) as ClipName[], MANNERS = Object.keys(STYLES) as StyleName[], STEP = 1 / 240, COMPILED = movesOf("sword");
/** Every movement of every way to fight, with a name for the report. */
const ALL = MANNERS.flatMap((style) => (Object.keys(movesOf(style)) as Move[]).map((name) => ({ style, name, clip: movesOf(style)[name]!, what: `${name} (${style})` })));
const marked = (clip: Clip, mark: string) => clip.marks?.some((m) => m.mark === mark) ?? false;
const moments = (clip: Clip) => Array.from({ length: Math.round(clip.length / STEP) + 1 }, (_, i) => Math.min(clip.length, i * STEP));
const near = (a: Pose, b: Pose, by: number, what: string) => { for (const c of CHANNELS) if (Math.abs(a[c] - b[c]) > by) expect.fail(`${what}: ${c} is ${a[c]} and not ${b[c]}`); };
/** Thousands of moments are looked at. Only a wrong one is worth a report. */
const holds = (ok: boolean, what: () => string) => { if (!ok) expect.fail(what()); };
/** The part of the foot that rests on the ground: the ball when the heel is up, otherwise the heel. */
const contact = (p: Pose, side: "near" | "far", ball = (side === "near" ? p.heelN : p.heelF) >= 0) => {
  const [foot, lift, heel] = side === "near" ? [p.footN, p.liftN, p.heelN] : [p.footF, p.liftF, p.heelF], [x, y] = ankleOf(foot, lift, heel, side), [bx, by] = turned(ball ? 52 : -20, BONES.sole, heel * RAD);
  return { x: x + bx, y: y + by, lift };
};

describe("the clips", () => {
  it("begin and end in the stance, circles close, and whoever falls stays down", () => {
    for (const { style, name, clip, what } of ALL) {
      const first = sample(clip, 0), last = sample({ ...clip, loop: undefined } as unknown as Compiled, clip.length), stance = { ...STANCE, ...STYLES[style].stance };
      if (clip.loop) { near(first, last, 1e-6, what); continue; }
      if (name === "brace") { near(first, sample(movesOf(style).block, 0), 1.01, what); near(last, first, 1e-6, what); continue; }
      near(first, stance, 1e-6, what);
      if (!clip.hold) near(last, stance, 1e-6, what);
    }
    near(sample(COMPILED.idle, 0), { ...STANCE, breath: -1 }, 1e-6, "idle");
    expect(BLOCK.armN).toBeGreaterThan(30);
  });
  it("never let a foot slide: while it is on the ground, it moves with the ground and nothing else", () => {
    for (const { clip, what } of ALL) for (const side of ["near", "far"] as const) {
      const speed = clip.speed ?? 0; let last = { ...sample(clip, 0) }, was = 0;
      for (const t of moments(clip).slice(1)) {
        const p = sample(clip, t), ball = (side === "near" ? p.heelN : p.heelF) >= 0, now = contact(p, side, ball), before = contact(last, side, ball);
        if (now.lift < 0.01 && before.lift < 0.01) holds(Math.abs(now.x - before.x + speed * (t - was)) < 0.9, () => `${what}, ${side} foot slides at ${t.toFixed(3)}: ${now.x - before.x}`);
        last = p; was = t;
      }
    }
  });
  it("cross the field only while both feet are in the air", () => {
    for (const { name, clip, what } of ALL) if (name === "dash" || name === "jump" || (marked(clip, "leap") && marked(clip, "impact"))) {
      const at = (mark: string) => clip.marks!.find((m) => m.mark === mark)!.t, leap = at("leap"), land = at("land");
      expect(land - leap, what).toBeGreaterThan(0.2);
      for (const t of moments(clip)) if (t > leap + 0.012 && t < land - 0.012) { const p = sample(clip, t); holds(p.liftN > 1 && p.liftF > 1, () => `${what} has a foot on the ground at ${t.toFixed(3)}`); }
    }
  });
  it("keep feet on or above the ground, within reach of the legs", () => {
    for (const { clip, what } of ALL) for (const t of moments(clip)) {
      const p = sample(clip, t), b = solve(p, "lithe");
      holds(b.reach < 1, () => `${what}: a leg is too short at ${t.toFixed(3)}, ${b.reach}`);
      for (const side of ["near", "far"] as const) holds(contact(p, side).y < GROUND + 1, () => `${what}: ${side} foot in the ground at ${t.toFixed(3)}, ${contact(p, side).y}`);
    }
  });
  it("bend knees and elbows only the way they can", () => {
    for (const { clip, what } of ALL) for (const t of moments(clip)) {
      const p = sample(clip, t), b = solve(p, "broad");
      for (const leg of [b.legN, b.legF]) { const knee = (leg.upper - leg.lower) / RAD; holds(knee > -0.5 && knee < 150, () => `${what}: knee ${knee} at ${t.toFixed(3)}`); }
      for (const elbow of [p.elbowN, p.elbowF]) holds(elbow >= 0 && elbow < 140, () => `${what}: elbow ${elbow} at ${t.toFixed(3)}`);
    }
  });
  it("keep every weapon out of the ground, and the first sword without looking shorter", () => {
    for (const tool of Object.keys(HELD) as (keyof typeof HELD)[]) for (const frame of APPEARANCE.frame) for (const name of Object.keys(movesFor(tool)) as Move[]) {
      const look = { ...playerLook(DEFAULT_APPEARANCE, "edge", []), frame, tool }, clip = movesFor(tool)[name]!, grips = { near: gripOf(look, "near").angle, far: gripOf(look, "far").angle };
      for (const t of moments(clip)) for (const side of ["near", "far"] as const) {
        const b = solve(sample(clip, t), frame), blade = bladeAt(tool, side === "near" ? b.armN : b.armF, grips[side], side); if (!blade) continue;
        // Whoever lies there has let go of it, and it lies on the ground as well
        const low = name === "defeat" ? 26 : 1;
        holds(blade.to[1] < GROUND + low, () => `${tool}, ${frame}, ${name}: ${side} point in the ground at ${t.toFixed(3)}, ${blade.to[1]}`);
        if (tool === "edge" && name !== "defeat") holds(blade.size > 0.94, () => `${name} makes the sword look short at ${t.toFixed(3)}: ${blade.size}`);
      }
    }
  });
  it("keep both hands above the ground, whatever the build", () => {
    for (const { name, clip, what } of ALL) for (const frame of APPEARANCE.frame) for (const t of moments(clip)) { const b = solve(sample(clip, t), frame); for (const l of [b.armN, b.armF]) holds(l.end[1] < GROUND - (name === "defeat" ? -20 : 14), () => `${what}, ${frame}: hand at ${l.end[1]} at ${t.toFixed(3)}`); }
  });
  it("keep both hands on a staff and a hammer in the stance, behind the guard and in the blow", () => {
    for (const tool of ["staff", "hammer"] as const) for (const [name, times] of [["idle", [0, 0.8, 1.6, 2.4]], ["block", [0, 0.9]], tool === "staff" ? ["strike", [0.4]] : ["anvil-drop", [0.2, 0.3]]] as [Move, number[]][]) for (const t of times) {
      const look = { ...playerLook(DEFAULT_APPEARANCE, "edge", []), tool }, p = sample(movesFor(tool)[name]!, t), b = solve(p, "lithe"), shaft = bladeAt(tool, b.armN, gripOf(look, "near").angle)!.shaft!, hand = holdOn(b.armF, shaft, p.grip), at = shaft[p.grip < 0 ? 1 : 0];
      expect(Math.hypot(hand.end[0] - at[0], hand.end[1] - at[1]), `${tool}, ${name} at ${t}`).toBeLessThan(8);
    }
  });
  it("mark blows and steps inside the clip, in order", () => {
    for (const { name, clip, what } of ALL) {
      const { marks = [], faces = [], trail, length } = clip, times = marks.map((m) => m.t);
      expect(times, what).toEqual([...times].sort((a, b) => a - b));
      for (const t of [...times, ...faces.map((f) => f.from), ...(clip.hold ? [] : faces.map((f) => f.to)), ...(trail ?? [])]) holds(t >= 0 && t <= length, () => `${what}: ${t} is outside`);
      const count = (mark: string) => marks.filter((m) => m.mark === mark).length;
      if (["strike", "second", "third", "special"].includes(name)) expect(count("impact"), what).toBe(1);
      // Whatever lands before the blow that counts also lands before it in time
      if (count("graze") && count("impact")) expect(Math.max(...marks.filter((m) => m.mark === "graze").map((m) => m.t)), what).toBeLessThan(marks.find((m) => m.mark === "impact")!.t - 0.1);
      if (name in SKILL_CLIPS) { expect(count("release") + count("impact"), what).toBeGreaterThan(0); continue; }
      if (name === "cast" || name === "cast-heavy" || name === "seal") expect(count("release"), what).toBe(1);
      // An attack that only one foe has ends either in a blow or in something that is sent off
      if (!(name in SHARED) && !(name in SCENES) && name !== "ready") expect(count("release") + count("impact"), what).toBe(1);
    }
  });
  it("move at a speed that a body can have, except in a blow", () => {
    for (const { clip, what } of ALL) { const all = moments(clip).map((t) => solve(sample(clip, t), "lithe").neck); for (let i = 1; i < all.length; i++) holds(Math.hypot(all[i]![0] - all[i - 1]![0], all[i]![1] - all[i - 1]![1]) < 20, () => `${what}: the head jumps at ${(i * STEP).toFixed(3)}`); }
  });
  it("give every weapon a stance of its own, and every beast the same list of movements", () => {
    const stances = MANNERS.map((m) => JSON.stringify(STYLES[m].stance)), blows = MANNERS.map((m) => JSON.stringify(movesOf(m).strike.keys));
    expect(new Set(stances).size).toBe(MANNERS.length); expect(new Set(blows).size).toBe(MANNERS.length);
    expect(new Set(Object.values(STYLE_OF))).toEqual(new Set(MANNERS));
    for (const id of ["hound", "moth", "sentinel", "kiln-mother"] as const) {
      const moves = beastMoves(id);
      expect(Object.keys(moves)).toEqual(expect.arrayContaining(NAMES));
      for (const [name, mark] of [["strike", "impact"], ["special", "impact"], ["cast", "release"], ["cast-heavy", "release"], ["seal", "release"], ["dash", "land"], ["jump", "land"]] as const) expect(moves[name].marks!.some((m) => m.mark === mark), `${id} ${name}`).toBe(true);
    }
  });
});

describe("the animator", () => {
  it("lets any clip interrupt any other at any moment without a jump", () => {
    for (const one of NAMES) for (const two of NAMES) for (const at of [0.05, 0.2, 0.37]) {
      const a = new Animator(COMPILED, "idle");
      a.play(one); a.update(at);
      const before = { ...a.pose };
      a.play(two);
      near(before, a.pose, 1e-6, `${one} to ${two}`);
    }
  });
  it("goes back to the stance, and tells every mark once", () => {
    for (const rate of [1 / 30, 1 / 60, 1 / 144]) {
      const a = new Animator(COMPILED, "idle"), heard: string[] = [];
      a.onMark = (mark, clip) => heard.push(`${clip} ${mark}`);
      a.play("special");
      for (let t = 0; t < 2.2; t += rate) a.update(rate);
      expect(a.playing).toBe("idle");
      expect(heard).toEqual(COMPILED.special.marks!.map((m) => `special ${m.mark}`));
    }
  });
  it("steps to a new place instead of sliding there", () => {
    const a = new Animator(COMPILED, "idle"); a.play("run"); a.update(0.13); a.play("idle", { fade: 0.12 });
    let high = 0; for (let i = 0; i < 10; i++) { a.update(0.012); high = Math.max(high, a.pose.liftN, a.pose.liftF); }
    expect(high).toBeGreaterThan(8);
  });
  it("shows the face that belongs to the moment, and blinks when there is none", () => {
    const a = new Animator(COMPILED, "idle"), seen = new Set<string | null>();
    for (let i = 0; i < 600; i++) { a.update(1 / 60); seen.add(a.face); }
    expect(seen).toEqual(new Set([null, "blink"]));
    a.play("hit"); a.update(0.1); expect(a.face).toBe("hurt");
  });
  it("lets others wait for a mark, and never makes them wait for ever", async () => {
    const a = new Animator(COMPILED, "idle"), heard: string[] = [], run = (s: number) => { for (let t = 0; t < s; t += 1 / 60) a.update(1 / 60); }, after = async (name: string, wait: Promise<void>) => { await wait; heard.push(name); };
    a.play("strike"); void after("impact", a.until("impact")); void after("end", a.until());
    run(0.3); await null; await null; expect(heard).toEqual([]);
    run(0.1); await null; await null; expect(heard).toEqual(["impact"]);
    run(0.6); await null; await null; expect(heard).toEqual(["impact", "end"]);
    // Interrupted before the blow
    a.play("strike"); void after("struck", a.until("impact")); run(0.1); a.play("hit"); await null; await null; expect(heard.at(-1)).toBe("struck");
    // A mark that the clip does not have, and a circle that has no end
    a.play("dodge"); void after("none", a.until("impact")); run(1.1); await null; await null; expect(heard.at(-1)).toBe("none");
    a.play("run"); void after("circle", a.until()); await null; await null; expect(heard.at(-1)).toBe("circle");
    a.play("defeat"); void after("down", a.until()); run(1.2); await null; await null; expect(heard.at(-1)).toBe("down"); expect(a.playing).toBe("defeat");
    // Closing the fight
    a.play("strike"); void after("closed", a.until("impact")); a.letGo(); await null; await null; expect(heard.at(-1)).toBe("closed");
  });
  it("goes back to the guard for as long as it is up", () => {
    const a = new Animator(COMPILED, "idle"), run = (s: number) => { for (let t = 0; t < s; t += 1 / 60) a.update(1 / 60); };
    a.rest("block"); expect(a.playing).toBe("block"); run(0.5);
    a.play("brace"); a.rest("block"); expect(a.playing).toBe("brace"); run(0.5); expect(a.playing).toBe("block");
    a.play("strike"); a.rest("idle"); expect(a.playing).toBe("strike"); run(1); expect(a.playing).toBe("idle");
  });
  it("lets an arm that swings swing on when something else begins, and comes to where it should be", () => {
    for (const [first, at, then] of [["run", 0.21, "idle"], ["dash", 0.27, "strike"], ["jump", 0.2, "idle"], ["cast", 0.35, "hit"]] as const) {
      const a = new Animator(COMPILED, "idle"), dt = 1 / 240, fade = 0.14; a.play(first, { fade: 0 }); for (let t = 0; t < at; t += dt) a.update(dt);
      const one = { ...a.pose }; a.update(dt); const two = { ...a.pose }; a.play(then, { fade }); near(a.pose, two, 1e-6, `${first} to ${then}`); a.update(dt);
      // Faster than that nobody is thrown, and feet stay where they are
      for (const c of ["chest", "armN", "elbowN", "armF"] as const) { const was = (two[c] - one[c]) / dt, is = (a.pose[c] - two[c]) / dt; if (Math.abs(was) < 600) expect(Math.abs(is - was), `${first} to ${then}: ${c} goes from ${was.toFixed(0)} to ${is.toFixed(0)}`).toBeLessThan(160); }
      for (let t = 0; t < fade; t += dt) a.update(dt);
      near(a.pose, sample(COMPILED[then]!, a.time), 1e-6, then);
    }
  });
  it("waits on its toes, and never for longer than it is told to", () => { const a = new Animator(COMPILED, "idle"); a.rest("ready", 0.2); expect(a.playing).toBe("ready"); a.play("strike"); a.rest("idle"); for (let t = 0; t < 2; t += 1 / 60) a.update(1 / 60); expect(a.playing).toBe("idle"); });
});

describe("bending", () => {
  const view = [142, 370, 160, 350] as const, top = HIPS.near, rows = evenly(370, 720, 70), grid = gridOf(view, [142, top[0], 302], rows), bind = { top, bones: [BONES.thigh, BONES.shin], round: [30, 14] };
  const bent = (upper: number, lower: number, tip = lower) => { const to = new Float32Array(grid.points.length); bendLimb(grid.points, to, bind, top, [upper, lower, tip]); return to; };
  it("leaves a straight limb exactly as it was drawn", () => { bent(0, 0).forEach((v, i) => expect(v).toBeCloseTo(grid.points[i]!, 3)); });
  it("has no gap and no jump anywhere along the limb, however far it bends", () => {
    for (let a = -30; a <= 110; a += 20) for (let b = 0; b <= 140; b += 20) {
      const to = bent(a * RAD, (a - b) * RAD, 0);
      for (let r = 1; r < rows.length; r++) { const i = (r * 3 + 1) * 2, j = i - 6; expect(Math.hypot(to[i]! - to[j]!, to[i + 1]! - to[j + 1]!), `${a}, ${b}, row ${r}`).toBeLessThan(8.5); }
    }
  });
  it("keeps a sleeve or a trouser leg wide in the bend", () => {
    const to = bent(0.9, -0.9);
    for (let r = 0; r < rows.length; r++) { const i = r * 6; expect(Math.hypot(to[i + 4]! - to[i]!, to[i + 5]! - to[i + 1]!)).toBeGreaterThan(160 * 0.86); }
  });
  it("closes the inside of an elbow: no row crosses another one beside the fold, and the fold reaches the corner", () => {
    // Beyond this, the halves lie on each other for a stretch, as a forearm does on an upper arm
    for (const degrees of [30, 60, 80, 100]) {
      const half = 18, rows = evenly(96, 144, 20), from = new Float32Array(rows.flatMap((y) => [0, y, half, y])), to = new Float32Array(from.length);
      bendLimb(from, to, { top: [0, 0], bones: [120, 120], round: [24], half: [half] }, [0, 0], [0, degrees * RAD]);
      const inner = rows.map((_, i) => [to[i * 4 + 2]!, to[i * 4 + 3]!] as const), corner = [half, 120 - half * Math.tan((degrees * RAD) / 2)] as const;
      // The two straight edges of the limb meet in one corner, and the row in the middle ends there
      expect(Math.hypot(inner[10]![0] - corner[0], inner[10]![1] - corner[1]), `${degrees}°`).toBeLessThan(3);
      // No row of the upper arm ends behind the line between the two halves, and no row of the forearm before it
      const a = (degrees * RAD) / 2, past = ([x, y]: readonly [number, number]) => x * Math.sin(a) + (y - 120) * Math.cos(a);
      inner.forEach((q, i) => { if (i < 10) expect(past(q), `${degrees}°, row ${i}`).toBeLessThan(0.6); if (i > 10) expect(past(q), `${degrees}°, row ${i}`).toBeGreaterThan(-0.6); });
    }
  });
  it("keeps the toes on the ground while the heel rises, and leaves a flat foot alone", () => {
    const sole = evenly(-20, 75, 19).flatMap((x) => [x, 50]), from = new Float32Array(sole);
    for (const degrees of [0, -10, -25, -40]) {
      const tip = degrees * RAD, to = new Float32Array(from.length), ball = turned(BALL[0], BALL[1], -tip), end = [0, 700 - ball[1]] as const;
      for (let v = 0; v < from.length; v += 2) { const [x, y] = turned(from[v]!, from[v + 1]!, -tip); to[v] = end[0] + x; to[v + 1] = end[1] + y; }
      const before = [...to]; bendToes(from, to, [0, 0], [end[0], end[1]], tip, 700);
      if (!degrees) expect([...to]).toEqual(before);
      for (let v = 0; v < from.length; v += 2) { expect(to[v + 1]!, `${degrees}°, ${from[v]}`).toBeLessThan(701); if (from[v]! > BALL[0]) expect(to[v + 1]!, `${degrees}°, ${from[v]}`).toBeGreaterThan(699); }
    }
  });
  it("holds shoulders, neck and hips together in every pose", () => {
    for (const { clip } of ALL) for (const t of moments(clip)) {
      const p = sample(clip, t), b = solve(p, "broad");
      for (const l of [b.armN, b.armF]) holds(Math.hypot(l.root[0] - b.neck[0], l.root[1] - b.neck[1]) < 105, () => `${clip.name}: a shoulder leaves the neck at ${t}`);
      for (const l of [b.legN, b.legF]) holds(Math.abs(Math.hypot(l.root[0] - b.trunk.hips[0], l.root[1] - b.trunk.hips[1]) - Math.hypot(22, l === b.legN ? 0 : 2)) < 1e-4, () => `${clip.name}: a leg leaves the hips at ${t}`);
    }
  });
});

describe("hair and cloth", () => {
  const tie = { knot: [226, 142], end: [150, 330], follow: 0.35, stiff: 130, calm: 10, wind: 6.5 } as const;
  it("come to rest near the shape they were drawn in", () => {
    const c = new Chain(tie); c.settle([226, 142], 0);
    for (let i = 0; i < 40; i++) c.step(1 / 60, [226 + i * 6, 142 - i * 4], 0.4, -900);
    for (let i = 0; i < 240; i++) c.step(1 / 60, [226, 142], 0, 0);
    for (const turn of c.turns) expect(Math.abs(turn)).toBeLessThan(0.16);
  });
  it("trail behind a runner and never fold or fly apart, whatever the body does", () => {
    const c = new Chain(tie); let trail = 0;
    for (let i = 0; i < 300; i++) { c.step(1 / 60, [226, 142 + Math.sin(i * 0.4) * 24], 0.3, -1050); if (i > 60) trail += c.turns[4]! / 240; }
    expect(trail).toBeGreaterThan(0.25);
    for (let i = 0; i < 900; i++) { c.step([1 / 144, 1 / 60, 1 / 20, 0.4][i % 4]!, [226 + Math.sin(i * 2.1) * 300, 142 + Math.cos(i * 1.7) * 300], Math.sin(i) * 1.4, Math.sin(i * 0.7) * 1500); for (let k = 1; k < 5; k++) { expect(Number.isFinite(c.turns[k]!)).toBe(true); expect(Math.abs(c.turns[k]! - c.turns[k - 1]!)).toBeLessThan(0.63); } }
  });
  it("stay where they are tied", () => {
    const from = new Float32Array([226, 142, 210, 120, 150, 330]), to = new Float32Array(6);
    bendCloth(from, to, [226, 142], [150, 330], [300, 200], [0, 0, 0, 0, 0]);
    [300, 200, 284, 178, 224, 388].forEach((v, i) => expect(to[i]).toBeCloseTo(v, 3));
  });
});

describe("the parts", () => {
  it("can be drawn for every hairstyle, outfit, weapon and both builds", () => {
    for (const frame of APPEARANCE.frame) for (const key of ["hair", "outfit", "weapon", "arms", "legs", "shoulders", "back", "neck", "waist", "headwear"] as const) for (const id of APPEARANCE[key]) {
      const parts = drawParts(playerLook({ ...DEFAULT_APPEARANCE, frame, [key]: id }, "edge", ["ember"]));
      expect(Object.keys(parts)).toEqual([...PARTS]);
      expect(Object.values(parts).join(""), `${key} ${id}`).not.toMatch(/undefined|NaN|\[object/);
      for (const part of ["arm", "farArm", "hand", "farHand", "nearLeg", "farLeg", "torso", "head"] as const) expect(parts[part], `${key} ${id}: ${part}`).not.toBe("");
    }
  });
  it("change their face without being drawn anew", () => {
    for (const hair of APPEARANCE.hair) for (const mood of ["shout", "hurt", "joy", "blink", "focus"] as const) {
      const look = { ...playerLook({ ...DEFAULT_APPEARANCE, hair }, "edge", ["ember"]), mood };
      expect(drawFace(look), `${hair}, ${mood}`).toBe(drawParts(look).head);
    }
  });
  it("show the same person as the whole drawing: nothing is lost and nothing is drawn twice", () => {
    // Shapes keep their colours, whatever way the limbs hang
    // The contour is left out, because every part has one of its own
    const paints = (art: string) => (art.replace(/<g class="rim"[^>]*>/g, "").match(/(?:fill|stroke)="#[0-9a-f]{6}"/g) ?? []).sort().join();
    for (const hair of APPEARANCE.hair) for (const back of APPEARANCE.back) for (const weapon of ["own", "twin-blades", "katana", "kunai"] as const) {
      const look = playerLook({ ...DEFAULT_APPEARANCE, hair, back, weapon }, "edge", ["ember", "tide"], 2);
      expect(paints(Object.values(drawParts(look)).join("")), `${hair}, ${back}, ${weapon}`).toBe(paints(Object.values(drawPerson(look)).join("")));
    }
  });
});
