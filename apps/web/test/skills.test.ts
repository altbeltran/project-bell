import { describe, expect, it } from "vitest";
import { DISCIPLINES, ENCOUNTERS, actionsFor } from "@bell/content";
import type { Discipline } from "@bell/content";
import { ELEMENTS } from "@bell/engine";
import type { ActionDef } from "@bell/engine";
import type { Body } from "../src/art/cast.ts";
import { movesFor } from "../src/motion/clips.ts";
import type { Move } from "../src/motion/clips.ts";
import { LOOKS } from "../src/stage/looks.ts";
import { wayOf } from "../src/stage/moves.ts";
import type { Fate } from "../src/stage/moves.ts";
import { STAGED, Skill, planOf, playSkill } from "../src/stage/skills.ts";
import { FOES, field, person } from "./help/field.ts";

const can = (body: Body) => (clip: Move) => "person" in body && movesFor(body.person.tool)[clip] !== undefined;
/** Every jutsu that a player can learn, each with somebody who can do it. */
const learned = new Map<string, { def: ActionDef; as: Discipline }>();
for (const as of DISCIPLINES) for (const one of ELEMENTS) for (const two of ELEMENTS) if (one !== two) for (const def of actionsFor(as, [one, two])) if (!learned.has(def.id)) learned.set(def.id, { def, as });
const jutsu = [...learned.values()].filter(({ def }) => !["strike", "charge", "guard", "ultimate"].includes(def.kind));
const strike = learned.get("strike")!.def;

function play(def: ActionDef, by: Body, { against = person("edge"), fate = "hit" as Fate, brief = false, calm = false, left = false, turn = 0 } = {}) {
  const f = field(by, { against, calm, left }), me = def.target === "self", said: string[] = [];
  const c = new Skill(f.stage, f.a, me ? f.a : f.t, def, fate, brief, "blade", { call: () => { said.push("call"); }, shout: () => { said.push("shout"); } });
  const plan = planOf(def, by, can(by), turn); if (!plan) throw new Error(`${def.id} has no scene`);
  return { ...f, c, said, done: playSkill(c, plan) };
}
const blows = (heard: readonly string[]) => heard.filter((n) => n === "hit").length;

describe("how jutsu are carried out", () => {
  it("has a scene for every jutsu that a player can learn, and for nothing else", () => {
    expect(jutsu.length).toBeGreaterThan(24);
    expect([...STAGED].sort()).toEqual(jutsu.map(({ def }) => def.id).sort());
    for (const id of STAGED) expect(LOOKS[id], id).toBeDefined();
  });
  it("leaves beasts, and attacks that only one foe has, to their own movements", () => {
    for (const [name, foe] of FOES) if (!("person" in foe)) for (const { def } of jutsu) expect(planOf(def, foe, () => true, 0), name).toBeNull();
    for (const e of ENCOUNTERS) for (const f of e.enemies({ discipline: "edge", elements: ["ember", "tide"] } as never, () => 0)) for (const d of f.actions) if (wayOf(d, person("edge")).kind !== "dash" && !STAGED.includes(d.id)) expect(planOf(d, person("edge"), () => true, 0), d.id).toBeNull();
  });
  for (const { def, as } of jutsu) it(`is played to its end and leaves nothing behind: ${def.name}`, async () => {
    for (const [name, against] of FOES) for (const fate of def.target === "self" ? ["hit"] as const : ["hit", "evade", "miss"] as const) for (const [brief, calm, left] of name === "a person" ? [[false, false, false], [true, false, true], [false, true, false]] as const : [[false, false, false]] as const) {
      const f = play(def, person(as), { against, fate, brief, calm, left }), what = `${name}, ${fate}${brief ? ", brief" : ""}${calm ? ", calm" : ""}`, ms = await f.run(f.done);
      // Long enough to be seen, and short enough to be seen a hundred times
      expect(ms, what).toBeGreaterThan(calm || brief ? 150 : 300); expect(ms, what).toBeLessThan(1150); expect(f.said, what).toEqual(["call", "shout"]);
      // Nobody is seen to be hit whom the fight has not hit. Whoever gets out of the way does so once, before it is over
      if (fate !== "hit") { expect(blows(f.heard), what).toBe(0); expect([f.c.t.high, f.c.t.figure.animator.playing === "tossed"], what).toEqual([0, false]); }
      expect(f.heard.filter((n) => n === "sidestep").length, what).toBe(fate === "evade" ? 1 : 0);
      f.c.leave(); await f.run(1700); expect(f.traces(), what).toEqual([]);
    }
  });
  it("can be left at any moment, when the window changes or the fight is closed", async () => {
    for (const { def, as } of jutsu) for (let at = 40; at < 1100; at += 210) {
      const one = play(def, person(as)); await one.run(at); one.c.end(true); await one.run(one.done); await one.run(900); expect(one.traces(), `${def.id} after ${at} ms`).toEqual([]);
      const two = play(def, person(as)); await two.run(at); two.close(); two.c.end(); await expect(two.run(two.done)).resolves.toBeLessThan(50);
    }
  });
  it("gives everybody back to the fight when it is left on the way home", async () => {
    for (const { def, as } of jutsu) { const f = play(def, person(as)); await f.run(f.done); f.c.leave(); await f.run(150); f.c.end(true); await f.run(900); expect(f.traces(), def.id).toEqual([]); expect([f.a.returning, f.t.settled], def.id).toEqual([null, null]); }
  });
});

describe("the blow with the weapon", () => {
  it("is never the same twice in a row, whatever somebody holds", async () => {
    for (const as of DISCIPLINES) for (const weapon of [undefined, "kunai", "short-sword", "katana", "staff", "twin-blades"]) {
      const clips: string[] = [], by = person(as, weapon);
      for (let turn = 0; turn < 4; turn++) { const f = play(strike, by, { turn }); const ms = await f.run(f.done); clips.push(f.a.figure.animator.playing); expect(ms, `${as} with ${weapon}`).toBeLessThan(900); f.c.leave(); await f.run(1500); expect(f.traces(), `${as} with ${weapon}`).toEqual([]); }
      expect(clips, `${as} with ${weapon}`).toEqual(["strike", "second", "third", "strike"]);
    }
  });
  it("only touches whoever it hits", async () => { for (const fate of ["evade", "miss"] as const) for (const as of DISCIPLINES) for (let turn = 0; turn < 3; turn++) { const f = play(strike, person(as), { turn, fate }); await f.run(f.done); expect(blows(f.heard)).toBe(0); } });
});
