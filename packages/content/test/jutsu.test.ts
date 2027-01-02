import { describe, expect, it } from "vitest";
import { DISCIPLINES, ENCOUNTERS, actionsFor, describe as text, isArt } from "@bell/content";
import { ELEMENTS, applyAction, createBattle } from "@bell/engine";
import type { ActionDef, BattleSetup, BattleState, Element, Rng } from "@bell/engine";

/** Always the same roll: every attack lands, none is critical, and luck is exactly 100%. */
const even: Rng = { combat: () => 94, ai: () => 0 };
const ATTACK = 300, DEFENCE = 50, HP = 100_000;
const part = (value: number, percent: number) => Math.floor((value * percent) / 100);

/** Every action in the game: all builds, and every enemy. */
const every = new Map<string, ActionDef>();
for (const d of DISCIPLINES) for (const e of ELEMENTS) for (const a of actionsFor(d, [e, ELEMENTS.find((x) => x !== e)!])) every.set(a.id, a);
for (const e of ENCOUNTERS.filter((x) => x.mode === "pve")) for (const f of e.enemies({ discipline: "edge", elements: ["ember", "tide"] }, () => 0)) for (const a of f.actions) every.set(`${f.id.replace(/-\d$/, "")}: ${a.id}`, a);

describe("where a jutsu comes from", () => {
  it("counts four arts of the discipline and two gifts of each element in every build", () => {
    for (const d of DISCIPLINES) for (const a of ELEMENTS) for (const b of ELEMENTS.filter((x) => x !== a)) {
      const jutsu = actionsFor(d, [a, b]).filter((x) => x.kind === "jutsu"), gifts = jutsu.filter((x) => !isArt(x.id));
      expect(jutsu.length - gifts.length).toBe(4);
      // The fight shows the gifts in this order: the first element on the left, the second on the right
      expect(gifts.map((x) => x.element)).toEqual([a, a, b, b]);
    }
  });
});

function use(def: ActionDef, prepare: (s: BattleState) => void = () => {}) {
  const stats = { hp: HP, attack: ATTACK, defence: DEFENCE, speed: 100, crit: 10 };
  // The target shares the jutsu's element, so that neither has an advantage
  const elements: Element[] = [def.element ?? "ember"];
  const setup: BattleSetup = { mode: "pve", fighters: [
    { id: "user", name: "User", side: 0, controller: "player", elements, stats, actions: [def] },
    { id: "foe", name: "Foe", side: 1, controller: "ai", elements, stats, actions: [def] },
  ] };
  const { state } = createBattle(setup, even);
  const [user] = state.fighters;
  Object.assign(user!, { chakra: 60, gauge: 100, announced: def.kind === "heavy" ? def.id : null });
  prepare(state);
  const before = structuredClone(state);
  const step = applyAction(setup, state, { actor: "user", action: def.id, target: def.target === "self" ? "user" : "foe" }, even);
  const of = (s: BattleState, id: string) => s.fighters.find((f) => f.id === id)!;
  return { events: step.events, user: of(step.state, "user"), foe: of(step.state, "foe"), was: of(before, "user"), hit: step.events.find((e) => e.type === "hit") };
}
const plain = (def: ActionDef) => Math.floor((part(ATTACK, def.power) * 100) / (100 + DEFENCE));

describe.each([...every])("%s", (_name, def) => {
  const r = use(def);

  it("costs what it says", () => {
    expect(r.user.chakra).toBe(Math.min(100, 60 - def.chakra));
    expect(r.user.cooldowns[def.id] ?? 0).toBe(def.cooldown ? def.cooldown + 1 : 0);
    expect(r.user.readyAt - r.was.readyAt).toBe(def.time);
    expect(r.user.gauge).toBe(def.kind === "ultimate" ? 0 : 100);
  });

  it("does what it says", () => {
    if (def.power > 0) expect(r.hit).toMatchObject({ target: "foe", amount: plain(def), crit: false, matchup: null });
    else expect(r.hit).toBeUndefined();

    for (const e of def.effects) {
      if (e.type === "status") {
        const target = e.on === "self" ? r.user : r.foe, overTime = e.status === "bleed" || e.status === "burn";
        expect(r.events).toContainEqual({ type: "status", target: target.id, status: e.status, turns: e.turns });
        // The foe's turn has just begun, which uses up one of the turns on them
        expect(target.statuses).toContainEqual({ id: e.status, turns: e.turns - (e.on === "self" ? 0 : 1), amount: overTime ? part(ATTACK, e.amount) : e.amount });
      } else if (e.type === "shield") expect(r.user.shield).toBe(part(ATTACK, e.percent));
      else if (e.type === "ring") expect(r.foe.ring).toBe(def.element);
      else if (e.type === "delay") expect(r.events).toContainEqual({ type: "delay", target: "foe", amount: e.amount });
      else if (e.type === "announce") expect(r.user.announced).toBe(e.action);
      else if (e.type === "exploit") {
        const weak = use(def, (s) => { s.fighters[1]!.statuses.push({ id: "slow", turns: 3, amount: 1 }); });
        expect(weak.hit).toMatchObject({ amount: part(plain(def), 100 + e.percent) });
      } else if (e.type === "detonate") {
        expect(r.events.some((x) => x.type === "resonance")).toBe(false);
        const rung = use(def, (s) => { s.fighters[1]!.ring = def.element; });
        expect(rung.events).toContainEqual({ type: "resonance", target: "foe", resonance: "overtone", from: def.element, into: def.element });
        expect(rung.hit).toMatchObject({ amount: part(plain(def), 125) });
        expect(rung.foe.ring).toBeNull();
      }
    }
    // Nothing happens that the data does not mention
    const allowed = new Set<string>(["action", "turn", "dot", "statusEnd", ...(def.power > 0 ? ["hit"] : []), ...def.effects.map((e) => e.type)]);
    expect(r.events.map((e) => e.type).filter((t) => !allowed.has(t))).toEqual([]);
  });

  it("explains itself", () => {
    const words = text(def);
    if (def.power > 0) expect(words).toContain(`${def.power}%`);
    for (const e of def.effects) if (e.type === "shield" || e.type === "exploit") expect(words).toContain(`${e.percent}%`); else if (e.type === "status") expect(words).toContain(`${e.amount}%`);
  });
});

it("covers all 26 jutsu, the basics and every enemy move", () => {
  expect([...every.values()].filter((a) => a.kind === "jutsu").length).toBeGreaterThanOrEqual(26);
  expect(["strike", "dodge", "charge", "final-toll"].every((id) => every.has(id))).toBe(true);
});
