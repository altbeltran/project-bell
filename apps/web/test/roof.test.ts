import { describe, expect, it } from "vitest";
import { APPEARANCE, DEFAULT_APPEARANCE } from "@bell/content";
import { ELEMENTS } from "@bell/engine";
import { AURAS, AURA_OF } from "../src/art/auras.ts";
import { playerLook } from "../src/art/person.ts";
import { BONES } from "../src/art/rig.ts";
import { RAD, turned } from "../src/motion/bend.ts";
import { HELD, bladeAt, gripOf } from "../src/motion/blade.ts";
import { SHARED } from "../src/motion/clips.ts";
import { MIRROR_CLIPS, mirrorMoves } from "../src/motion/clips/mirror.ts";
import { ROOF_CLIPS, roofMoves, standing } from "../src/motion/clips/roof.ts";
import type { Move } from "../src/motion/clips/shared.ts";
import { CHANNELS, sample } from "../src/motion/pose.ts";
import type { Compiled } from "../src/motion/pose.ts";
import { GROUND, ankleOf, solve } from "../src/motion/skeleton.ts";
import { COURSES, HOME, RUN_SPEED, TALL, lasts, momentOf } from "../src/stage/course.ts";
import type { CourseId, Moment } from "../src/stage/course.ts";

const STEP = 1 / 120, WAYS = Object.keys(COURSES) as CourseId[];
const over = (id: CourseId) => Array.from({ length: Math.ceil(lasts(COURSES[id]) / STEP) + 1 }, (_, i) => momentOf(COURSES[id], i * STEP));
/** The middle of the body. */
const middle = (m: Moment) => [m.x + Math.sin(m.turn) * m.tall * 0.49, m.y - Math.cos(m.turn) * m.tall * 0.49] as const;
/** What one can run on, as it is painted: from, to, and how high. */
const ROOFS = [[1462, 1577, 576], [1296, 1386, 538], [60, 242, 627], [340, 520, 644], [610, 770, 655], [790, 1640, 806]] as const;

describe("the ways over the roofs", () => {
  it("have no gap anywhere: nobody is suddenly somewhere else, turned, or larger", () => {
    for (const id of WAYS) {
      const all = over(id);
      all.slice(1).forEach((m, i) => {
        const was = all[i]!, [x, y] = middle(m), [a, b] = middle(was), turn = Math.abs(Math.atan2(Math.sin(m.turn - was.turn), Math.cos(m.turn - was.turn)));
        if (Math.hypot(x - a, y - b) > m.tall * 0.13 + 4) expect.fail(`${id} jumps ${Math.hypot(x - a, y - b).toFixed(1)} at ${(i * STEP).toFixed(2)}`);
        if (turn > 0.24) expect.fail(`${id} turns ${turn.toFixed(2)} at ${(i * STEP).toFixed(2)}`);
        if (m.tall / was.tall > 1.05) expect.fail(`${id} grows too fast at ${(i * STEP).toFixed(2)}`);
      });
    }
  });
  it("lead over what is painted there", () => {
    for (const id of WAYS) for (const m of over(id)) if (m.clip === "run" && Math.abs(Math.sin(m.turn)) < 0.1 && m.x < 1600) expect(ROOFS.some(([a, b, y]) => m.x >= a && m.x <= b && Math.abs(m.y - y) < 4), `${id} runs through the air at ${Math.round(m.x)}, ${Math.round(m.y)}`).toBe(true);
  });
  it("end upright in front of the viewer, or out of sight", () => {
    for (const id of ["left", "right"] as const) { const m = momentOf(COURSES[id], 99); expect([m.x, m.y, m.tall, m.face].map((v) => Math.round(v * 100) / 100), id).toEqual([HOME.x, HOME.y, HOME.tall, 1]); expect(Math.cos(m.turn), id).toBeCloseTo(1, 6); }
    expect(momentOf(COURSES.away, 99).x).toBeGreaterThan(1600 + HOME.tall * 0.4);
    expect(momentOf(COURSES.backflip, 99).y).toBeCloseTo(HOME.y, 6);
    for (const id of ["left", "right"] as const) expect(lasts(COURSES[id]), id).toBeLessThan(6);
  });
  it("take every step as far as the legs go, so that no foot slides", () => {
    expect(RUN_SPEED).toBe(SHARED.run.speed);
    for (const id of WAYS) { const all = over(id); all.slice(1).forEach((m, i) => { const was = all[i]!; if (m.clip !== "run" || m.leg !== was.leg || m.k === 1) return; const ground = Math.hypot(m.x - was.x, m.y - was.y) / STEP, legs = (RUN_SPEED * m.rate * m.tall) / TALL; expect(Math.abs(ground / legs - 1), id).toBeLessThan(0.05); }); }
  });
});

const TOOLS = Object.keys(HELD) as (keyof typeof HELD)[], moments = (length: number) => Array.from({ length: Math.round(length * 120) + 1 }, (_, i) => Math.min(length, i / 120));
/** Feet, knees, elbows and weapons have to be where they can be, with every weapon and build. */
const fits = (moves: (tool: keyof typeof HELD) => Partial<Record<Move, Compiled>>, names: readonly Move[], flying: readonly Move[]) => {
  for (const tool of TOOLS) for (const frame of APPEARANCE.frame) for (const name of names) {
    const clip = moves(tool)[name]!, look = { ...playerLook(DEFAULT_APPEARANCE, "edge", []), frame, tool }, grips = { near: gripOf(look, "near").angle, far: gripOf(look, "far").angle }, grounded = !flying.includes(name);
    for (const t of moments(clip.length)) {
      const p = sample(clip, t), b = solve(p, frame), what = `${name}, ${tool}, ${frame} at ${t.toFixed(2)}`;
      if (b.reach >= 1) expect.fail(`${what}: a leg is too short, ${b.reach}`);
      for (const [foot, lift, heel, side] of [[p.footN, p.liftN, p.heelN, "near"], [p.footF, p.liftF, p.heelF, "far"]] as const) { const y = ankleOf(foot, lift, heel, side)[1] + turned(heel >= 0 ? 52 : -20, BONES.sole, heel * RAD)[1]; if (y > GROUND + 1) expect.fail(`${what}: ${side} foot in the ground, ${y}`); }
      for (const leg of [b.legN, b.legF]) { const knee = (leg.upper - leg.lower) / RAD; if (knee < -0.5 || knee > 156) expect.fail(`${what}: knee ${knee}`); }
      for (const elbow of [p.elbowN, p.elbowF]) if (elbow < 0 || elbow > 140) expect.fail(`${what}: elbow ${elbow}`);
      if (grounded) for (const side of ["near", "far"] as const) { const blade = bladeAt(tool, side === "near" ? b.armN : b.armF, grips[side], side); if (blade && blade.to[1] > GROUND + 6) expect.fail(`${what}: the ${side} point is in the roof, ${blade.to[1]}`); }
    }
  }
};

describe("what it takes to get over them", () => {
  it("keeps feet, knees, elbows and weapons where they can be, with every weapon and build", () => { fits(roofMoves, ROOF_CLIPS, ["vault", "tuck", "drop"]); });
  it("stands still on both feet", () => {
    const { stand } = roofMoves("edge"), first = sample(stand!, 0);
    for (const t of moments(stand!.length)) { const p = sample(stand!, t); for (const c of ["footN", "footF", "liftN", "liftF"] as const) expect(Math.abs(p[c] - first[c])).toBeLessThan(1e-6); }
  });
  it("knows an aura for every element, and only ones that exist", () => {
    for (const e of ELEMENTS) expect(Object.keys(AURAS)).toContain(AURA_OF[e]);
    expect(Object.keys(AURAS).sort()).toEqual(APPEARANCE.aura.filter((a) => a !== "none").sort());
  });
});

describe("what they do while they are being dressed", () => {
  it("is possible with every weapon and build, and nothing but the toes of a hop leaves the ground", () => { fits(mirrorMoves, MIRROR_CLIPS, ["hop"]); });
  it("starts from standing and ends there, so that any two can follow each other", () => {
    for (const tool of TOOLS) { const rest = standing(tool); for (const name of MIRROR_CLIPS) { const clip = mirrorMoves(tool)[name]!; for (const t of [0, clip.length]) { const p = sample(clip, t); for (const c of CHANNELS) if (Math.abs(p[c] - rest[c]) > 0.5) expect.fail(`${name}, ${tool} at ${t}: ${c} is ${p[c]} and not ${rest[c]}`); } } }
  });
  it("is over soon, because the player is waiting to choose", () => { for (const name of MIRROR_CLIPS) expect(mirrorMoves("edge")[name]!.length, name).toBeLessThan(4); });
});
