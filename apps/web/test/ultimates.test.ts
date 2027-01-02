import { describe, expect, it } from "vitest";
import { DISCIPLINES, ENCOUNTERS, actionsFor, knownActions } from "@bell/content";
import type { Discipline } from "@bell/content";
import { ELEMENTS } from "@bell/engine";
import type { ActionDef, BattleEvent } from "@bell/engine";
import type { Instruments } from "../src/audio/instruments.ts";
import { JUTSU_SOUNDS, MOMENTS, jutsuSound } from "../src/audio/jutsu-sounds.ts";
import { perform } from "../src/audio/sounds.ts";
import type { SoundName } from "../src/audio/sounds.ts";
import { bookOf } from "../src/fx/books.ts";
import { FORMS, LOOKS, cuesOf, formOf, sheetsOfForm } from "../src/stage/looks.ts";
import { fateOf } from "../src/stage/moves.ts";
import type { Fate } from "../src/stage/moves.ts";
import { Scene, playUltimate } from "../src/stage/ultimates.ts";
import { FOES, field, person } from "./help/field.ts";

const ultimate = (d: Discipline): ActionDef => actionsFor(d, ["ember", "tide"]).find((a) => a.kind === "ultimate")!;

/** One of these scenes, on a field without a picture. */
function stageFor(as: Discipline, { against = person("edge"), fate = "hit" as Fate, brief = false, calm = false, left = false } = {}) {
  const f = field(person(as), { against, calm, left, frame: (dt) => scene.frame(dt) }), scene: Scene = new Scene(f.stage, f.a, f.t, ultimate(as), as, fate, brief);
  const traces = () => [...f.traces().filter((x) => x !== "a is somewhere else"), ...(f.lens.zoom === 1 && f.lens.x === 422 && f.lens.y === 195 ? [] : ["the camera is somewhere else"])];
  return { ...f, scene, traces, close: () => { f.close(); scene.end(); } };
}

describe("the great jutsu", () => {
  it("has a form of its own for every discipline, which follows from what somebody has learned", () => {
    for (const d of DISCIPLINES) {
      for (const one of ELEMENTS) for (const two of ELEMENTS) if (one !== two) expect(formOf(actionsFor(d, [one, two]))).toBe(d);
      expect(formOf(knownActions(d, ["storm"], 6))).toBe(d);
    }
    for (const e of ENCOUNTERS) for (let n = 0; n < 4; n++) for (const f of e.enemies({ discipline: "edge", elements: ["ember", "tide"] } as never, (k) => n % k)) if (f.actions.some((x) => x.kind === "ultimate")) expect(DISCIPLINES).toContain(formOf(f.actions));
    expect(new Set(DISCIPLINES.map((d) => FORMS[d].name)).size).toBe(4); expect(new Set(DISCIPLINES.map((d) => JSON.stringify(FORMS[d].gather))).size).toBe(4);
  });
  it("only asks for effects that exist, in the colours of any element", () => { for (const d of DISCIPLINES) for (const e of ELEMENTS) for (const key of sheetsOfForm(d, e)) expect(() => bookOf(key), key).not.toThrow(); });
  it("has no bell in it, neither to be seen nor to be heard", () => {
    // There is a bell in the middle of the great seal as well
    for (const c of [...cuesOf(LOOKS["final-toll"]!), ...DISCIPLINES.flatMap((d) => FORMS[d].gather)]) expect(["bell", "seal"]).not.toContain(c.book);
    for (const d of DISCIPLINES) for (const b of FORMS[d].books) expect(["bell", "seal"]).not.toContain(b);
    const played: string[] = [], listener = new Proxy({ level: 1, side: 0 }, { get: (own, name) => (name in own ? own[name as "level"] : (...x: unknown[]) => { played.push(String(name)); return x; }), set: () => true }) as unknown as Instruments;
    const sounds: [SoundName, ...unknown[]][] = [["unleash"], ["sheathe"], ...ELEMENTS.map((e, n): [SoundName, ...unknown[]] => ["sign", e, n]), ...DISCIPLINES.map((d): [SoundName, ...unknown[]] => ["finalToll", d])];
    for (const [name, ...x] of sounds) (perform as (i: Instruments, n: string, ...x: unknown[]) => void)(listener, name, ...x);
    for (const m of MOMENTS) if (m in JUTSU_SOUNDS["final-toll"]) for (const e of [null, ...ELEMENTS]) jutsuSound("final-toll", m)!(listener, e);
    expect(played.length).toBeGreaterThan(40); expect(played).not.toContain("bell");
  });
  it("knows from the fight whether it lands", () => {
    const e = (type: string, more = {}) => ({ type, source: "a", target: "t", ...more }) as unknown as BattleEvent;
    expect(fateOf([e("resonance"), e("hit")], "t")).toBe("hit"); expect(fateOf([e("miss", { reason: "evade" })], "t")).toBe("evade"); expect(fateOf([e("miss", { reason: "blind" })], "t")).toBe("miss");
    // What happens in the next turn has nothing to do with it
    expect(fateOf([e("turn"), e("miss", { reason: "evade" })], "t")).toBe("hit");
  });
});

describe("the scene of a great jutsu", () => {
  for (const as of DISCIPLINES) it(`is played to its end and leaves nothing behind: ${FORMS[as].name}`, async () => {
    for (const [name, against] of FOES) for (const fate of ["hit", "evade", "miss"] as const) for (const [brief, calm, left] of name === "a person" ? [[false, false, false], [true, false, true], [false, true, false]] as const : [[false, false, false]] as const) {
      const f = stageFor(as, { against, fate, brief, calm, left }), what = `${name}, ${fate}${brief ? ", brief" : ""}${calm ? ", calm" : ""}`, play = playUltimate(f.scene); expect(f.shown.night, what).toBe(true);
      const ms = await f.run(play); expect(ms, what).toBeLessThan(brief || calm ? 2600 : 4000); expect(ms, what).toBeGreaterThan(900);
      expect(f.heard.filter((n) => n === "finalToll").length, what).toBe(1);
      // Nobody is seen to be hit whom the fight has not hit, and nothing else is missing
      const blows = f.heard.filter((n) => n === "hit").length; if (fate === "hit") expect(blows, what).toBeGreaterThan(2); else expect(blows, what).toBe(0);
      await f.run(f.scene.leave()); await f.run(1200); expect(f.traces(), what).toEqual([]);
    }
  });
  it("can be left at any moment, when the window changes or the fight is closed", async () => {
    for (const as of DISCIPLINES) for (let at = 60; at < 3700; at += 240) {
      const one = stageFor(as), play = playUltimate(one.scene); await one.run(at); one.scene.end(true); await one.run(play); await one.run(1400); expect(one.traces(), `${as} after ${at} ms`).toEqual([]); expect(one.a.figure.root.x).toBe(one.a.home.x);
      const two = stageFor(as), other = playUltimate(two.scene); await two.run(at); two.close(); await expect(two.run(other)).resolves.toBeLessThan(50);
    }
  });
});
