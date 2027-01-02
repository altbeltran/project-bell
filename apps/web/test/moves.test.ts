import { describe, expect, it } from "vitest";
import { DISCIPLINES, ENCOUNTERS, MISSIONS, missionFight, playerFighter, setupEncounter } from "@bell/content";
import { ELEMENTS, actionOf, applyAction, chooseAction, createBattle, setupOf } from "@bell/engine";
import type { BattleEvent, BattleSetup, Element } from "@bell/engine";
import { seededRng } from "@bell/engine/testing";
import { foeBody } from "../src/art/cast.ts";
import type { Body } from "../src/art/cast.ts";
import { playerLook } from "../src/art/person.ts";
import { DEFAULT_APPEARANCE } from "@bell/content";
import { beastMoves, movesFor } from "../src/motion/clips.ts";
import { SHARED } from "../src/motion/clips.ts";
import type { ClipName, Move } from "../src/motion/clips.ts";
import type { Mark } from "../src/motion/pose.ts";
import { disciplineOf } from "../src/playback.ts";
import { REPLIES, evades, stanceOf, wayOf } from "../src/stage/moves.ts";

/** Practice and missions, every discipline with every pair of elements. */
const pairs = ELEMENTS.flatMap((a) => ELEMENTS.filter((b) => b !== a).map((b): [Element, Element] => [a, b]));
const setups = DISCIPLINES.flatMap((discipline) => pairs.flatMap((elements, n): BattleSetup[] => {
  const build = { discipline, elements };
  return [
    ...ENCOUNTERS.map((e) => setupEncounter(e, build, "Test", (of) => n % of)),
    ...MISSIONS.flatMap((m) => m.stages.map((_, i) => missionFight(m, i, playerFighter(build, "Test")))),
  ];
}));
const bodyOf = (setup: BattleSetup, id: string): Body => {
  const f = setupOf(setup, id), discipline = disciplineOf(f);
  return f.side === 0 ? { person: playerLook(DEFAULT_APPEARANCE, discipline!, f.elements, 2) } : foeBody(f.id, discipline, f.elements);
};
const clipsOf = (body: Body) => ("person" in body ? movesFor(body.person.tool) : beastMoves(body.creature));
const marksOf = (body: Body, clip: Move) => (clipsOf(body)[clip]?.marks ?? []).map((m) => m.mark);
/** What the stage waits for in each of these movements. A mark that never comes would end the blow without a sound. */
const NEEDED: Partial<Record<ClipName, Mark[]>> = { dash: ["leap", "land"], jump: ["leap", "land"], strike: ["swing", "impact"], special: ["leap", "swing", "impact"], cast: ["release"], "cast-heavy": ["release"], seal: ["release"], defeat: ["land"] };

/** Every event of a whole fight, as the screen receives it. */
function fight(setup: BattleSetup, seed: number): BattleEvent[] {
  const rng = seededRng(seed), opening = createBattle(setup, rng), all = [...opening.events];
  let state = opening.state;
  while (state.winner === null) { const step = applyAction(setup, state, chooseAction(setup, state, rng), rng); all.push(...step.events); state = step.state; }
  return all;
}
const fights = Array.from({ length: 120 }, (_, seed) => { const setup = setups[(seed * 97) % setups.length]!; return { setup, events: fight(setup, seed) }; });

describe("what is seen of a fight", () => {
  it("has a movement for every action of everybody, with every mark that the stage waits for", () => {
    const seen = new Set<string>(), ways = new Set<string>(), own = new Set<string>();
    for (const setup of setups) for (const f of setup.fighters) {
      const body = bodyOf(setup, f.id), who = "person" in body ? body.person.tool : body.creature;
      for (const def of f.actions) {
        if (seen.has(`${who} ${def.id}`)) continue;
        seen.add(`${who} ${def.id}`);
        const way = wayOf(def, body), run: Move[] = way.kind === "dash" ? ["dash", "strike", "jump"] : way.kind === "leap" ? [way.clip, "jump"] : [way.clip];
        if (way.clip in SHARED) ways.add(`${way.kind} ${way.clip}`); else own.add(way.clip);
        for (const clip of run) for (const mark of clip === "jump" ? NEEDED.jump! : way.kind === "leap" ? NEEDED.special! : way.kind === "send" ? NEEDED.cast! : (NEEDED[clip as ClipName] ?? (clip in SHARED ? [] : NEEDED.seal!))) expect(marksOf(body, clip), `${who}, ${def.name}: ${clip} without ${mark}`).toContain(mark);
        // Nobody crosses the field for something that they do to themselves, or hits somebody without a blow
        expect(way.kind === "self", `${who}, ${def.name}`).toBe(def.target === "self" || def.kind === "charge" || def.kind === "windup" || def.kind === "guard");
      }
    }
    expect(seen.size).toBeGreaterThan(60);
    expect([...ways].sort()).toEqual(["dash strike", "leap special", "leap strike", "self block", "self charge", "self dodge", "self seal", "send cast", "send cast-heavy"]);
  });

  it("gives a foe a movement of its own for each of its attacks, and nobody two that begin alike", () => {
    for (const setup of setups) for (const f of setup.fighters) if (f.side === 1 && !["rival", "rei"].includes(f.id)) {
      const body = bodyOf(setup, f.id), clips = f.actions.filter((a) => a.kind !== "guard" && a.kind !== "charge").map((a) => wayOf(a, body).clip);
      expect(new Set(clips).size, f.name).toBe(clips.length);
      for (const clip of clips) expect(clip === "strike" || clip === "charge" || !(clip in SHARED), `${f.name}: ${clip}`).toBe(true);
    }
  });

  it("knows what everybody does at every event, over 120 whole fights", () => {
    const types = new Set<string>();
    for (const { setup, events } of fights) for (const e of events) {
      types.add(e.type);
      const reply = REPLIES[e.type] as ((e: BattleEvent, at: { heavy: boolean; guarding: boolean }) => ClipName) | null | undefined;
      expect(reply, e.type).toBeDefined();
      if (!reply) continue;
      const id = "target" in e ? e.target : "actor" in e ? e.actor : setup.fighters.find((f) => e.type === "end" && f.side === e.winner)?.id;
      if (!id) continue;
      for (const heavy of [true, false]) for (const guarding of [true, false]) {
        const clip = reply(e, { heavy, guarding }), body = bodyOf(setup, id);
        expect(clipsOf(body)[clip], `${e.type}: ${clip}`).toBeDefined();
        for (const mark of NEEDED[clip] ?? []) expect(marksOf(body, clip), `${e.type}: ${clip} without ${mark}`).toContain(mark);
      }
    }
    // The table has no line that no fight ever needs, except for what these 120 may lack
    expect([...types].filter((t) => !(t in REPLIES))).toEqual([]);
    for (const t of ["action", "hit", "miss", "dot", "status", "turn", "defeat", "end", "announce", "poiseBreak", "ring", "resonance", "counter", "poise", "poiseBack", "recover", "rally", "combo"]) expect(types, t).toContain(t);
  });

  it("lets those get out of the way in time who will be missed, and only those", () => {
    let missed = 0, struck = 0;
    for (const { setup, events } of fights) for (const [i, e] of events.entries()) {
      if (e.type !== "action" || actionOf(setupOf(setup, e.actor), e.action).target !== "enemy") continue;
      const rest = events.slice(i + 1), until = rest.findIndex((x) => x.type === "action" || x.type === "turn"), own = until < 0 ? rest : rest.slice(0, until);
      const moves = evades(rest, e.target);
      if (moves) { missed++; expect(own.some((x) => x.type === "hit" && x.target === e.target)).toBe(false); }
      if (own.some((x) => x.type === "hit" && x.target === e.target)) { struck++; expect(moves).toBe(false); }
      if (own.some((x) => x.type === "miss" && x.target === e.target && x.reason === "evade")) expect(moves).toBe(true);
    }
    expect(missed).toBeGreaterThan(5);
    expect(struck).toBeGreaterThan(500);
  });

  it("answers a blow the way it landed", () => {
    const hit = { type: "hit", target: "you", amount: 50, absorbed: 0 } as Extract<BattleEvent, { type: "hit" }>, reply = REPLIES.hit!;
    expect(reply(hit, { heavy: false, guarding: false })).toBe("hit");
    expect(reply(hit, { heavy: true, guarding: false })).toBe("hit-heavy");
    expect(reply(hit, { heavy: true, guarding: true })).toBe("brace");
    expect(reply({ ...hit, amount: 10, absorbed: 90 }, { heavy: true, guarding: false })).toBe("brace");
  });

  it("keeps the stance that belongs to a state, for as long as it lasts", () => {
    expect(stanceOf({ charging: false, bracing: false })).toBe("idle");
    expect(stanceOf({ charging: false, bracing: true })).toBe("block");
    expect(stanceOf({ charging: true, bracing: true })).toBe("charge");
    // A stance is held or breathes, so that it can last for any number of turns
    for (const body of [bodyOf(setups[0]!, "you"), { creature: "hound" }, { creature: "moth" }, { creature: "kiln-mother" }] as Body[]) for (const clip of ["idle", "block", "charge"] as const) expect(clipsOf(body)[clip].loop || clipsOf(body)[clip].hold || clipsOf(body)[clip].length > 0).toBeTruthy();
  });
});
