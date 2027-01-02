import { Container, Texture } from "pixi.js";
import { DEFAULT_APPEARANCE } from "@bell/content";
import type { Discipline } from "@bell/content";
import type { Body } from "../../src/art/cast.ts";
import { playerLook } from "../../src/art/person.ts";
import { Animator } from "../../src/motion/animator.ts";
import { beastMoves, movesFor } from "../../src/motion/clips.ts";
import type { Move } from "../../src/motion/clips.ts";
import type { Actor, Stage } from "../../src/stage/stage.ts";

/** Somebody of this discipline, with the weapon in their hand that they like best, or another one. */
export const person = (d: Discipline, weapon?: string): Body => ({ person: playerLook({ ...DEFAULT_APPEARANCE, ...(weapon && { weapon }) } as typeof DEFAULT_APPEARANCE, d, ["ember", "tide"]) });
export const FOES: readonly [string, Body][] = [["a person", person("edge")], ["a hound", { creature: "hound" }], ["a moth", { creature: "moth" }], ["the Kiln Mother", { creature: "kiln-mother" }]];

/** A field without a picture: everything that a scene asks for is there, and time goes by when the test says so. `frame` is called whenever a picture would be drawn. */
export function field(as: Body, { against = person("edge"), calm = false, left = false, frame = (_: number): void => {} } = {}) {
  const heard: string[] = [], tweens: { at: number; long: number; step: (k: number) => void; done: () => void }[] = [], lens = { x: 0, y: 0, zoom: 1 }, shown = { night: false, aside: false, hushed: false }, lit = new Set<string>();
  const actor = (id: string, look: Body, x: number): Actor => {
    const great = "creature" in look && look.creature === "kiln-mother", root = new Container(), body = new Container(), animator = new Animator<Move>("person" in look ? movesFor(look.person.tool) : beastMoves(look.creature), "idle");
    body.position.set(-80, -230); root.addChild(body); root.position.set(x, 300); root.scale.set(x < 400 ? 0.5 : -0.5, 0.5); root.zIndex = 300;
    return { id, look, side: x < 400 ? 0 : 1, elements: ["ember"], home: { x, y: 300, scale: 0.5 }, shield: 0, bracing: false, charging: false, down: false, path: null, returning: null, settled: null, was: x, rest: [-80, -230], high: 0, turned: 0, blows: 0, figure: { root, body, animator, height: great ? 400 : 205, unit: 0.336, flies: false, reach: () => 90, seek: () => {}, blade: () => null, light: (color: number | null) => { if (color === null) lit.delete(id); else lit.add(id); } } } as unknown as Actor;
  };
  const a = actor("a", as, left ? 640 : 200), t = actor("t", against, left ? 200 : 640), other = actor("o", person("veil"), 120), all = [a, t, other];
  const world = new Container(), people = new Container(), effects = new Container(), over = new Container(); world.addChild(new Container(), people, effects, over); people.addChild(...all.map((x) => x.figure.root));
  const tween = (long: number, step: (k: number) => void) => new Promise<void>((done) => { tweens.push({ at: 0, long: calm ? long * 0.6 : long, step, done }); }), nothing = () => {}; let shows = true;
  const stage = {
    wide: 844, high: 390, calm, gone: false, sharpness: 1, world, people, effects, over, skills: new Set(), books: { get: () => undefined }, tween, wait: (ms: number) => tween(ms, nothing),
    heard: (_: unknown, name: string) => { heard.push(name); }, sidestep: (x: Actor) => { heard.push("sidestep"); x.figure.animator.play("dodge", { fade: 0.05 }); },
    leapTo: (x: Actor, clip: Move, to: number, y: number, play: object) => { x.figure.animator.play(clip, play); const path = (x.path = { to } as unknown as Actor["path"]); void x.figure.animator.until("land").then(() => { if (!stage.gone && x.path === path) { x.figure.root.position.set(to, y); x.path = null; } }); },
    back: async (x: Actor) => { await tween(260, nothing); if (!stage.gone) x.figure.root.position.set(x.home.x, x.home.y); },
    others: (but: readonly Actor[]) => all.filter((x) => !but.includes(x)), settle: nothing, call: () => true, cry: nothing, moment: () => true, show: nothing, spark: nothing, burst: nothing, shake: nothing, dust: nothing, afterimages: nothing, debris: nothing, redden: nothing, picture: nothing, focus: nothing, streak: nothing, doubles: nothing, leaveScene: () => { shows = false; },
    cutIn: () => tween(510, nothing), print: (_: Actor, texture: unknown) => ({ texture: texture ?? Texture.EMPTY, size: 300 }), centre: (x: Actor) => ({ x: x.figure.root.x, y: x.figure.root.y - 51 }),
    point: (x: number, y: number, zoom: number) => { Object.assign(lens, { x, y, zoom }); }, onNight: (on: boolean) => { shown.night = on; }, aside: (on: boolean) => { shown.aside = on; }, hushed: (on: boolean) => { shown.hushed = on; },
  }; let ms = 0;
  /** Lets time go by until something has happened, and says how long that took. */
  const run = async (until: Promise<unknown> | number): Promise<number> => {
    let over = false; const from = ms; if (typeof until !== "number") void until.then(() => { over = true; });
    for (let i = 0; i < 900; i++) {
      await new Promise((r) => setImmediate(r)); if (over || (typeof until === "number" && ms - from >= until)) return ms - from;
      const step = 1000 / 60; ms += step;
      for (const x of all) x.figure.animator.update(step / 1000 / (calm ? 0.6 : 1));
      for (const w of [...tweens]) { w.at += step; w.step(Math.min(1, w.at / w.long)); if (w.at >= w.long) { tweens.splice(tweens.indexOf(w), 1); w.done(); } }
      if (shows && !stage.gone) frame(step / 1000);
    }
    throw new Error("It never ends");
  };
  /** Nobody looks at the fight any more. */
  const close = () => { stage.gone = true; for (const x of all) x.figure.animator.letGo(); for (const w of tweens.splice(0)) w.done(); };
  /** What is left behind, in words. */
  const traces = (): string[] => [
    ...all.flatMap(({ id, home, figure: { root, body, animator } }) => [root.alpha === 1 ? "" : `${id} is see-through`, animator.rate === 1 ? "" : `${id} is slow`, Math.abs(body.y + 230) < 0.01 ? "" : `${id} is in the air`, Math.abs(body.rotation) < 1e-6 ? "" : `${id} is turned`, Math.abs(root.x - home.x) < 0.01 ? "" : `${id} is somewhere else`, Math.sign(root.scale.x) === (home.x < 400 ? 1 : -1) ? "" : `${id} looks away`]),
    ...[...lit].map((id) => `${id} still glows`), stage.skills.size ? "a jutsu that never ends" : "", ...Object.entries(shown).map(([k, on]) => (on ? `still ${k}` : "")),
    people.children.length === all.length && !effects.children.length && !over.children.length && world.children.length === 4 ? "" : `${people.children.length - all.length + effects.children.length + over.children.length + world.children.length - 4} drawings`,
  ].filter(Boolean);
  return { stage: stage as unknown as Stage, a, t, heard, run, close, traces, shown, lens };
}
