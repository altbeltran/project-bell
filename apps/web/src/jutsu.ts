// Every jutsu and every attack of a foe on the real stage, to be watched slowly. Open /jutsu.html while developing.
// Nothing is counted here: the numbers are made up. ?who=hound or ?sheet=hound/pounce shows what foes do. ?sheet=quickdraw&n=12 puts moments of one jutsu side by side, &element=tide chooses what a
// weapon art is attuned to, &place=storm-rods where they stand, &near starts with the blow, &foe=moth-lanterns who is struck, &calm the version without shaking and flashes.
import { DEFAULT_APPEARANCE, DISCIPLINES, DISCIPLINE_INFO, ELEMENT_NAMES, ENCOUNTERS, MISSIONS, PLACES, actionsFor, isArt, missionFight, playerFighter } from "@bell/content";
import type { Discipline, Place } from "@bell/content";
import { ELEMENTS } from "@bell/engine";
import type { ActionDef, BattleEvent, BattleSetup, Element, FighterSetup } from "@bell/engine";
import { foeBody } from "./art/cast.ts";
import { playerLook } from "./art/person.ts";
import { sound } from "./audio/sound.ts";
import { layersOf, settle } from "./stage/places.ts";
import { Stage } from "./stage/stage.ts";
import "@fontsource/potta-one/latin-400.css";
import "@fontsource/zen-kaku-gothic-new/latin-700.css";
import "./theme.css";
import "./battle.css";
import "./motion.css";

const query = new URLSearchParams(location.search);
interface Choice { id: string; discipline: Discipline; elements: readonly [Element, Element]; /** Set if it is the foe who attacks. */ foe?: FighterSetup }
const other = (e: Element): Element => (e === "ember" ? "tide" : "ember");
const jutsuOf = (d: Discipline, e: Element) => actionsFor(d, [e, other(e)]).filter((j) => j.kind === "jutsu");
const artsOf = (d: Discipline) => jutsuOf(d, "ember").filter((j) => isArt(j.id)), giftsOf = (e: Element) => jutsuOf("edge", e).filter((j) => !isArt(j.id) && j.element === e);
/** Everything that anybody can do, in the order of the books: weapon arts first, then the elements. */
const ALL = [...DISCIPLINES.flatMap(artsOf), ...ELEMENTS.flatMap(giftsOf)];
/** Everybody of whom there is only one kind. Rivals fight like players. */
const FOES = [...new Map(MISSIONS.flatMap((m) => m.stages.flatMap((_, i) => missionFight(m, i, playerFighter({ discipline: "edge", elements: ["ember", "tide"] }, "You")).fighters)).filter((f) => f.side === 1 && f.id !== "rei").map((f) => [f.id.replace(/-\d+$/, ""), f] as const)).entries()].map(([kind, f]): FighterSetup => ({ ...f, id: kind }));
const attacksOf = (f: FighterSetup) => f.actions.filter((a) => a.kind !== "guard" && a.kind !== "charge");
/** Somebody who knows this jutsu. */
function knower(id: string, as: Discipline, element: Element): Choice {
  const [kind] = id.split("/"), foe = id.includes("/") ? FOES.find((f) => f.id === kind) : undefined;
  if (foe) return { id, discipline: as, elements: [element, other(element)], foe };
  const discipline = DISCIPLINES.find((d) => artsOf(d).some((j) => j.id === id)) ?? as, e = isArt(id) ? element : (ELEMENTS.find((e) => giftsOf(e).some((j) => j.id === id)) ?? element);
  return { id, discipline, elements: [e, other(e)] };
}

async function open(host: HTMLElement, c: Choice) {
  const build = { discipline: c.discipline, elements: c.elements } as Parameters<typeof playerFighter>[0], enc = ENCOUNTERS.find((e) => e.id === (query.get("foe") ?? "mirror-dojo"))!;
  const you = playerFighter(build, "You"), foes = c.foe ? [c.foe] : enc.enemies(build, () => 0), setup = { seed: 1, mode: enc.mode, fighters: [you, ...foes] } as BattleSetup, rival: Discipline = "edge";
  const stage = await Stage.create(host, [{ id: you.id, look: { person: playerLook(DEFAULT_APPEARANCE, c.discipline, c.elements, 2) }, side: 0, mine: true, elements: c.elements }, ...foes.map((f) => ({ id: f.id, look: foeBody(f.id, rival, f.elements), side: 1 as const, mine: false, elements: f.elements }))], setup);
  if (query.has("calm")) stage.calm = true;
  return { stage, you, foes };
}
/** Who does it, what it is, and whom it is meant for. */
const roles = (c: Choice, you: FighterSetup, foes: readonly FighterSetup[]) => { const by = c.foe ?? you, def = by.actions.find((a) => a.id === c.id.split("/").at(-1))!; return { def, list: events(def, by.id, c.foe ? you.id : foes[0]!.id) }; };
/** What the rules might report, with numbers that only look like it. */
function events(def: ActionDef, you: string, foe: string): BattleEvent[] {
  const on = def.target === "self" ? you : foe, action = { type: "action", actor: you, action: def.id, target: on } as BattleEvent;
  if (def.target === "self") return [action, ...def.effects.flatMap((e): BattleEvent[] => (e.type === "shield" ? [{ type: "shield", target: you, amount: 90, shield: 90 } as unknown as BattleEvent] : []))];
  return [action, { type: "hit", source: you, target: foe, amount: def.power, absorbed: 0, crit: false, matchup: null, hp: 400, shield: 0 } as unknown as BattleEvent];
}

/** Moments of one jutsu side by side. */
async function sheet(): Promise<void> {
  const num = (key: string, or: number) => Number(query.get(key) ?? or), w = num("w", 844), h = num("h", 390), host = document.createElement("div"), c = knower(query.get("sheet")!, (query.get("as") ?? "edge") as Discipline, (query.get("element") ?? "ember") as Element);
  host.style.cssText = `position:absolute;left:-9999px;width:${w}px;height:${h}px`; document.body.append(host); document.body.style.cssText = "overflow:auto;background:#a9b58c";
  const { stage, you, foes } = await open(host, c), { def, list } = roles(c, you, foes);
  // The stage is moved by hand, picture by picture
  const inner = stage as unknown as { app: { ticker: { stop(): void }; renderer: { render(s: unknown): void }; stage: unknown; canvas: HTMLCanvasElement }; books: { hurry(k: readonly string[]): Promise<void> }; frame(ms: number): void; actors: { figure: { finish(): Promise<void> } }[] };
  for (const a of inner.actors) await a.figure.finish();
  await inner.books.hurry((await import("./stage/looks.ts")).sheetsOf(def)); inner.app.ticker.stop();
  const n = num("n", 12), every = num("every", 70), cols = num("cols", 4), zoom = num("zoom", 0.55), [cx, cy, cw, ch] = (query.get("crop") ?? `0,0,${w},${h}`).split(",").map(Number) as [number, number, number, number], out = document.createElement("canvas"), g = out.getContext("2d")!, dpr = inner.app.canvas.width / w;
  out.width = cw * zoom * cols; out.height = Math.ceil(n / cols) * ch * zoom; document.body.append(out); g.fillStyle = "#a9b58c"; g.fillRect(0, 0, out.width, out.height);
  let time = 0, cell = 0, hit = -1;
  void (async () => { for (const [i, e] of list.entries()) { if (i === 1) hit = time; await stage.play(e, list.slice(i + 1)); } })();
  const start = () => (query.has("near") ? (hit < 0 ? Infinity : hit) : 0) + num("from", 0);
  while (cell < n) {
    await new Promise((r) => setTimeout(r));
    if (time >= start() + cell * every - 0.01) {
      inner.app.renderer.render(inner.app.stage);
      const x = (cell % cols) * cw * zoom, y = Math.floor(cell / cols) * ch * zoom;
      g.drawImage(inner.app.canvas, cx * dpr, cy * dpr, cw * dpr, ch * dpr, x, y, cw * zoom, ch * zoom);
      g.fillStyle = "#221122"; g.font = "12px sans-serif"; g.fillText(`${cell ? "" : def.name} ${Math.round(time)} ms${hit >= 0 ? " · hit" : ""}`, x + 4, y + 13); g.strokeStyle = "#0003"; g.strokeRect(x, y, cw * zoom, ch * zoom); cell++;
    }
    inner.frame(1000 / 60); time += 1000 / 60;
  }
  document.title = "Ready";
}

async function yard(): Promise<void> {
  const make = <K extends keyof HTMLElementTagNameMap>(tag: K, more: object = {}, ...inside: (Node | string)[]): HTMLElementTagNameMap[K] => { const e = document.createElement(tag); Object.assign(e, more); e.append(...inside); return e; };
  const host = make("div", { className: "canvas" }), ground = make("div", { id: "yard", className: "stage" }, host), panel = make("div", { id: "moves" }), line = make("div"), text = make("output");
  document.body.append(ground, panel);
  let place: Place = PLACES[query.get("place") as Place] ? (query.get("place") as Place) : "training-yard";
  const picture = ([file, className]: readonly [string, string]) => make("img", { className: `scene ${className}`, src: `/art/scenes/${file}.svg`, alt: "" });
  const paint = () => { const all = layersOf(place).map(picture); ground.replaceChildren(...all.slice(0, -1), host, all.at(-1)!); };
  paint();
  let scene: Awaited<ReturnType<typeof open>> | null = null, now: Choice | null = null, element = (query.get("element") ?? "ember") as Element, as = (query.get("as") ?? "edge") as Discipline, speed = 1, busy = false, noise = false;
  const buttons = new Map<string, HTMLButtonElement>();
  const button = (label: string, act: () => void) => make("button", { type: "button", className: "button small", textContent: label, onclick: () => { sound.unlock(); act(); } });
  const mark = () => { for (const [id, b] of buttons) b.setAttribute("aria-pressed", String(id === now?.id)); for (const b of speeds) b[1].setAttribute("aria-pressed", String(b[0] === speed)); };
  async function play(id: string): Promise<void> {
    if (busy) return;
    busy = true;
    const c = knower(id, as, element);
    if (!scene || !now || c.foe !== now.foe || c.discipline !== now.discipline || c.elements.join() !== now.elements.join()) { scene?.stage.destroy(); scene = null; host.replaceChildren(); scene = await open(host, c); settle(scene.stage, place); }
    now = c; mark();
    const { stage, you, foes } = scene, { def, list } = roles(c, you, foes);
    text.textContent = `${def.name}${def.element ? `, ${ELEMENT_NAMES[def.element]}` : ""}${def.target === "self" ? ", for oneself" : ""}`;
    stage.speed = speed;
    sound.enabled = noise; if (noise) sound.unlock();
    for (const [i, e] of list.entries()) await stage.play(e, list.slice(i + 1));
    await new Promise((r) => setTimeout(r, 900 / speed));
    stage.sync([...[you, ...foes].map((f) => ({ id: f.id, ring: null, shield: 0, statuses: [], announced: null, heat: 0, hp: 1 }))] as never);
    busy = false;
  }
  const speeds = ([[1, "Normal"], [0.5, "½"], [0.25, "¼"], [0.1, "⅒"]] as const).map(([v, name]) => [v, button(name, () => { speed = v; if (scene) scene.stage.speed = v; mark(); })] as const);
  const whose = (kind: string) => { const foe = FOES.find((f) => f.id === kind); return foe ? attacksOf(foe).map((a) => ({ id: `${foe.id}/${a.id}`, name: a.name })) : ALL; };
  const offer = (kind: string) => { buttons.clear(); line.replaceChildren(...whose(kind).map(({ id, name }) => { const b = button(name, () => void play(id)); buttons.set(id, b); return b; })); mark(); };
  const choice = (label: string, all: readonly string[], name: (id: string) => string, value: string, act: (id: string) => void) => { const list = make("select", {}, ...all.map((id) => make("option", { value: id, textContent: name(id), selected: id === value }))); list.onchange = () => act(list.value); return make("label", {}, label, list); };
  const tick = make("input", { type: "checkbox" }); tick.onchange = () => { sound.unlock(); noise = tick.checked; };
  const first = query.get("play") ?? whose(query.get("who") ?? "you")[0]!.id, who = first.includes("/") ? first.split("/")[0]! : "you";
  panel.append(line, make("div", {}, "Speed", ...speeds.map(([, b]) => b), choice("Who", ["you", ...FOES.map((f) => f.id)], (id) => FOES.find((f) => f.id === id)?.name ?? "A shinobi", who, (id) => { offer(id); void play(whose(id)[0]!.id); }), choice("Where", Object.keys(PLACES), (id) => PLACES[id as Place], place, (id) => { place = id as Place; paint(); scene?.stage.destroy(); scene = null; if (now) void play(now.id); }), choice("Weapon arts attuned to", ELEMENTS, (e) => ELEMENT_NAMES[e as Element], element, (e) => { element = e as Element; if (now) void play(now.id); }), choice("Element jutsu shown by", DISCIPLINES, (d) => DISCIPLINE_INFO[d as Discipline].name, as, (d) => { as = d as Discipline; if (now) void play(now.id); }), make("label", {}, tick, "Sound"), text));
  offer(who);
  await play(first);
}

void (query.has("sheet") ? sheet() : yard());
