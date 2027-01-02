import { describe, expect, it } from "vitest";
import { DISCIPLINES, ENCOUNTERS, FORMATS, PARTNERS, playerFighter, sparringTeam, teamFight } from "@bell/content";
import type { Discipline } from "@bell/content";
import { StartTeamBattle } from "@bell/contracts";
import { ELEMENTS, applyAction, chooseAction, createBattle } from "@bell/engine";
import type { BattleSetup, Element } from "@bell/engine";
import { seededRng } from "@bell/engine/testing";
import { bodyOf, partnerLook } from "../src/art/cast.ts";
import { displayNames, sameTeam, sentence, showEvent, untouched } from "../src/playback.ts";
import { depth, formation, sizeOf } from "../src/stage/formation.ts";
import { change, gateOf, mayStepBack, resize, roomAfter, shuffled } from "../src/team.ts";
import type { Plan } from "../src/team.ts";

const dice = (seed: number) => { const rng = seededRng(seed); let i = 0; return (n: number) => rng.combat(i++) % n; };
const own: { discipline: Discipline; elements: [Element, Element]; allies: [] } = { discipline: "edge", elements: ["ember", "tide"], allies: [] };
const fits = (plan: Plan) => expect(StartTeamBattle.safeParse(plan).error, JSON.stringify(plan)).toBeUndefined();

describe("the gates of the arena", () => {
  it("opens on fights between players, and knows the old address of team fights", () => {
    expect([undefined, "", "anything", "ai", "teams", "practice"].map(gateOf)).toEqual(["pvp", "pvp", "pvp", "ai", "ai", "practice"]);
  });
  it("leads back through the gate by which the fight began", () => {
    const back = (id: string) => gateOf(roomAfter(id).split("/")[1]);
    for (const f of FORMATS) expect(back(f.id), f.id).toBe("ai");
    for (const e of ENCOUNTERS) expect(back(e.id), e.id).toBe("practice");
  });
});

describe("places in a team", () => {
  type Box = readonly [left: number, top: number, right: number, bottom: number];
  const over = (a: Box, b: Box) => Math.min(a[2], b[2]) > Math.max(a[0], b[0]) && Math.min(a[3], b[3]) > Math.max(a[1], b[1]);
  // Everybody in front, or some of them behind: each way that a team can stand
  const ways = [2, 3, 4, 5].flatMap((n) => Array.from({ length: n }, (_, i): [front: number, back: number] => [i + 1, n - i - 1]));
  const stand = (front: number, back: number, side: 0 | 1) => Array.from({ length: front + back }, (_, i) => ({ id: `${side}${i}`, side, row: i < front ? "front" as const : "back" as const }));

  it.each(ways)("%i in front and %i behind: no name on a face, on another name or under the buttons, on any phone", (front, back) => {
    for (const [w, h] of [[568, 320], [640, 360], [667, 375], [740, 360], [844, 390], [932, 430]] as const) {
      const places = formation([...stand(front, back, 0), ...stand(front, back, 1)], true), n = front + back;
      for (const side of [0, 1] as const) {
        const all = stand(front, back, side).map(({ id }) => {
          const [x, y] = places[id]!, tall = Math.min(h * 0.245, w * 0.17) * sizeOf(n) * depth(y), at = x * w, feet = y * h;
          return { face: [at - tall * 0.09, feet - tall * 0.95, at + tall * 0.09, feet - tall * 0.8] as Box, name: [at - 27, feet + 6, at + 27, feet + 30] as Box };
        });
        const half = w <= 700 ? 130 : 155, buttons: Box = [w / 2 - half, h * 0.71, w / 2 + half, h];
        for (const [i, a] of all.entries()) {
          expect(a.name[0], "at the edge").toBeGreaterThanOrEqual(0); expect(a.name[2], "at the edge").toBeLessThanOrEqual(w);
          expect(a.name[3], "over the turn bar").toBeLessThan(h * 0.89);
          expect(over(a.name, buttons), `${w}: name ${i} and the buttons`).toBe(false);
          for (const [j, b] of all.entries()) if (i !== j) { expect(over(a.name, b.face), `${w}: name ${i}, face ${j}`).toBe(false); expect(over(a.name, b.name), `${w}: names ${i} and ${j}`).toBe(false); }
        }
      }
    }
  });
  it("show your side on the left, and whoever is behind stands behind", () => {
    const places = formation([...stand(2, 3, 0), ...stand(2, 3, 1)], false);
    for (const [id, [x]] of Object.entries(places)) expect(x < 0.5, id).toBe(id.startsWith("0"));
    for (let i = 0; i < 5; i++) { const [l, r] = [places[`0${i}`]!, places[`1${i}`]!]; expect([l[0], l[1]]).toEqual([expect.closeTo(1 - r[0]), r[1]]); }
  });
  it("leave one against a few where they always stood", () => {
    const few = (n: number) => [{ id: "you", side: 0 as const }, ...Array.from({ length: n }, (_, i) => ({ id: `f${i}`, side: 1 as const }))];
    expect(formation(few(1), false)).toEqual({ you: [0.235, 0.63], f0: [0.765, 0.63] });
    expect(formation(few(3), true)).toEqual({ you: [0.2, 0.63], f0: [0.76, 0.635], f1: [0.835, 0.48], f2: [0.92, 0.66] });
  });
});

describe("partners", () => {
  it("are all easy to tell apart, whatever they fight with", () => {
    const faces = PARTNERS.map((p) => { const { hair, hairColor, skin, eyes } = partnerLook(p, "edge", ["ember", "tide"]); return { hair: `${hair} ${hairColor}`, face: `${hairColor} ${skin} ${eyes}` }; });
    expect(new Set(faces.map((f) => f.hair)).size).toBe(PARTNERS.length);
    expect(new Set(faces.map((f) => f.face)).size).toBe(PARTNERS.length);
  });
  it("keep their looks, and carry the tool of their discipline", () => {
    const looks = DISCIPLINES.map((d) => partnerLook("Aoi", d, ["storm", "stone"]));
    expect(new Set(looks.map((l) => l.hair)).size).toBe(1);
    expect(looks.map((l) => l.tool)).toEqual([...DISCIPLINES]);
  });
  it("are only the ones that the AI plays: a person with the same name keeps their own face", () => {
    const f = { ...playerFighter(own, "Aoi"), id: "a2", controller: "ai" as const };
    expect(bodyOf(f, "edge")).toEqual({ person: partnerLook("Aoi", "edge", f.elements) });
    expect(bodyOf({ ...f, controller: "player" }, "edge")).not.toEqual(bodyOf(f, "edge"));
  });
});

describe("a team that is being put together", () => {
  it("always is one that the server takes", () => {
    for (let seed = 0; seed < 60; seed++) for (const { id } of FORMATS) {
      const pick = dice(seed);
      let plan = resize({ ...own, discipline: DISCIPLINES[seed % 4]! }, id);
      fits(plan);
      plan = shuffled(plan, pick); fits(plan);
      for (let n = 0; n < 12; n++) {
        const who = pick(plan.allies.length + 1), to = pick(3);
        if (to === 0 && who) plan = change(plan, who, { partner: PARTNERS[pick(PARTNERS.length)]! });
        else if (to === 1) plan = change(plan, who, { discipline: DISCIPLINES[pick(4)]! });
        else plan = change(plan, who, { row: mayStepBack(plan, who) && pick(2) ? "back" : "front" });
        fits(plan);
      }
      for (const { id: other } of FORMATS) fits(resize(plan, other));
    }
  });
  it("changes places when somebody is chosen twice", () => {
    const plan = resize(own, "3v3"), [one, two] = plan.allies.map((a) => a.partner);
    expect(change(plan, 1, { partner: two! }).allies.map((a) => a.partner)).toEqual([two, one]);
  });
  it("keeps the allies that it has when it grows", () => {
    const small = shuffled(resize(own, "3v3"), dice(4)), big = resize(small, "5v5");
    expect(big.allies.slice(0, 2).map((a) => [a.partner, a.discipline, a.elements])).toEqual(small.allies.map((a) => [a.partner, a.discipline, a.elements]));
  });
  it("can be sent again from the fight that it became", () => {
    const plan = shuffled(resize(own, "4v4"), dice(9)), team = [{ ...plan, name: "Test", controller: "player" as const }, ...plan.allies.map(({ partner, ...a }) => ({ ...a, name: partner, controller: "ai" as const }))];
    expect(sameTeam("4v4", teamFight([team, sparringTeam(team, dice(1))]), "a1")).toEqual(plan);
    expect(sameTeam("moth-lanterns", teamFight([team, sparringTeam(team, dice(1))]), "a1")).toBeNull();
  });
});

describe("a team fight on the screen", () => {
  const fight = (size: number, seed: number): BattleSetup => {
    const side = (n: number) => Array.from({ length: size }, (_, i) => ({ name: PARTNERS[n * size + i]!, controller: "ai" as const, discipline: DISCIPLINES[(seed + i * (n + 1)) % 4]!, elements: [ELEMENTS[(seed + i) % 5]!, ELEMENTS[(seed + i + 1 + n) % 5]!] as [Element, Element] }));
    return teamFight([side(0), side(1)]);
  };
  // Played to the end, seen from a seat on each side
  it.each([2, 3, 4, 5])("shows what the server says and tells it without gaps, %i against as many", (size) => {
    for (let seed = 0; seed < 6; seed++) {
      const setup = fight(size, seed), rng = seededRng(seed), seat = seed % 2 ? `b${size}` : "a2", names = displayNames(setup, seat), opening = createBattle(setup, rng);
      expect(Object.values(names).filter((n) => n === "You")).toHaveLength(1);
      expect(names[seat]).toBe("You");
      expect(new Set(Object.values(names)).size).toBe(size * 2);
      let state = opening.state, shown = opening.events.reduce(showEvent, untouched(setup));
      while (state.winner === null) {
        const step = applyAction(setup, state, chooseAction(setup, state, rng), rng);
        shown = step.events.reduce(showEvent, shown); state = step.state;
        expect(shown.map((f) => [f.id, f.hp, f.shield]), `seed ${seed}, action ${state.seq}`).toEqual(state.fighters.map((f) => [f.id, f.hp, f.shield]));
        for (const e of step.events)
          expect(sentence(setup, names, e, seat) ?? "").not.toMatch(/undefined|NaN|\[object|\b[ab]\d\b/);
      }
    }
  });
});
