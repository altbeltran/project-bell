import { existsSync, readFileSync, readdirSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { DISCIPLINES, ENCOUNTERS, ITEMS, MISSIONS, PLACES, actionsFor, playerFighter, setupEncounter } from "@bell/content";
import type { Place } from "@bell/content";
import { ELEMENTS, applyAction, chooseAction, createBattle } from "@bell/engine";
import type { BattleSetup, Element, FighterState } from "@bell/engine";
import { seededRng } from "@bell/engine/testing";
import { foeBody } from "../src/art/cast.ts";
import { JUTSU_SIGN, itemArt } from "../src/art/icons.ts";
import { layersOf } from "../src/stage/places.ts";
import { disciplineOf, displayNames, numberIn, sameAgain, sentence, showEvent, untouched } from "../src/playback.ts";

/** Everything the player can see move while events play. */
const visible = (fighters: readonly FighterState[]) =>
  fighters.map((f) => ({ id: f.id, hp: f.hp, shield: f.shield, ring: f.ring, heat: f.heat, poise: f.poise, broken: f.broken > 0, combo: f.combo, rallied: f.rallied, announced: f.announced, statuses: f.statuses.map((s) => s.id).sort() }));

const fights = Array.from({ length: 200 }, (_, seed): { setup: BattleSetup; seed: number } => {
  const elements: [Element, Element] = [ELEMENTS[seed % 5]!, ELEMENTS[(seed + 1 + (seed % 4)) % 5]!];
  return { seed, setup: setupEncounter(ENCOUNTERS[seed % ENCOUNTERS.length]!, { discipline: DISCIPLINES[seed % 4]!, elements }, "Test", (n) => (seed * 7) % n) };
});

describe("playback", () => {
  it("ends every turn showing exactly what the server says, over 200 whole fights", () => {
    for (const { setup, seed } of fights) {
      const rng = seededRng(seed), opening = createBattle(setup, rng);
      let state = opening.state, shown = opening.events.reduce(showEvent, untouched(setup));
      expect(visible(shown)).toEqual(visible(state.fighters));
      while (state.winner === null) {
        const step = applyAction(setup, state, chooseAction(setup, state, rng), rng);
        shown = step.events.reduce(showEvent, shown);
        state = step.state;
        expect(visible(shown), `seed ${seed}, action ${state.seq}`).toEqual(visible(state.fighters));
      }
    }
  });
  it("describes events without gaps", () => {
    for (const { setup, seed } of fights.slice(0, 40)) {
      const rng = seededRng(seed), names = displayNames(setup);
      let { state } = createBattle(setup, rng);
      while (state.winner === null) {
        const step = applyAction(setup, state, chooseAction(setup, state, rng), rng);
        state = step.state;
        for (const e of step.events) expect(sentence(setup, names, e) ?? "").not.toMatch(/undefined|NaN|\[object/);
      }
    }
  });
});

describe("names", () => {
  it("tells apart enemies of the same kind", () => {
    const setup = setupEncounter(ENCOUNTERS.find((e) => e.id === "moth-lanterns")!, { discipline: "edge", elements: ["ember", "tide"] }, "Test", () => 0);
    expect(Object.values(displayNames(setup)).map(numberIn)).toEqual([null, "1", "2", "3"]);
  });
  it("recognises every fighter, and can start the same fight again", () => {
    for (const discipline of DISCIPLINES) expect(disciplineOf(playerFighter({ discipline, elements: ["ember", "tide"] }, "Test"))).toBe(discipline);
    for (const { setup, seed } of fights) {
      const encounter = ENCOUNTERS[seed % ENCOUNTERS.length]!;
      expect(sameAgain(encounter.id, setup)).toMatchObject({ encounter: encounter.id, discipline: DISCIPLINES[seed % 4], elements: setup.fighters[0]!.elements });
    }
  });
  it("has a picture for every foe in the game", () => {
    const foes = [...MISSIONS.flatMap((m) => m.stages.flatMap((s) => s.foes())), ...fights.flatMap(({ setup }) => setup.fighters.filter((f) => f.side === 1))];
    for (const f of foes) {
      const body = foeBody(f.id, disciplineOf(f));
      // Only a sparring partner may have the look that stands in for unknown foes
      if (f.id !== "rival") expect(body, f.id).not.toEqual(foeBody("nobody", disciplineOf(f)));
      expect("person" in body ? body.person.tool : body.creature).not.toBe("none");
    }
  });
});

describe("pictures", () => {
  const scenes = new URL("../public/art/scenes/", import.meta.url), places = Object.keys(PLACES) as Place[];
  it("has a poster and all the layers of a battlefield for every place", () => {
    for (const place of places) {
      const layers = layersOf(place).map(([, layer]) => layer);
      expect(layers.filter((l) => l !== "fire" && l !== "storm"), place).toEqual(["far", "ground", "front"]);
      for (const file of [place, ...layersOf(place).map(([f]) => f)]) expect(existsSync(new URL(`${file}.svg`, scenes)), file).toBe(true);
    }
    // And no painted layer that nobody ever sees
    const shown = new Set(places.flatMap((p) => layersOf(p).map(([f]) => `${f}.svg`)));
    expect(readdirSync(scenes).filter((f) => f.startsWith("field-") && !shown.has(f))).toEqual([]);
  });
  it("shows every place of the story on the map", () => {
    const map = readFileSync(new URL("../src/ui/WorldMap.tsx", import.meta.url), "utf8"), pins = map.slice(map.indexOf("const PINS"), map.indexOf("const nameOf"));
    for (const place of new Set(MISSIONS.flatMap((m) => m.stages.map((s) => s.place)))) expect(pins, place).toMatch(new RegExp(`["{\\s,]${place}"?: \\[`));
  });
  it("has a sign for every jutsu and a drawing for every item", () => {
    for (const d of DISCIPLINES) for (const e of ELEMENTS) for (const a of actionsFor(d, [e, ELEMENTS.find((x) => x !== e)!])) expect(JUTSU_SIGN[a.id], a.id).toBeTruthy();
    const drawings = ITEMS.map((i) => itemArt(i.id));
    for (const [i, art] of drawings.entries()) expect(art, ITEMS[i]!.id).toContain("<path");
    expect(new Set(drawings).size).toBe(ITEMS.length);
  });
});
