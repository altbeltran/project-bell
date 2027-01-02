// Every movement of the hero, to be watched slowly and in any clothes. Open /motion.html while developing.
// ?sheet=strike&n=10 puts moments of one clip side by side, ?poses=strike:0.2,dodge:0.55&all=outfit everybody in the
// same moments. ?auras shows all auras around the hero, &power=2 as they flare up. &as=veil chooses the discipline, &who=smith or &who=hound somebody else. It is not part of the published game.
import "pixi.js/unsafe-eval";
import { APPEARANCE, DEFAULT_APPEARANCE, DISCIPLINES, DISCIPLINE_INFO, pieceOf } from "@bell/content";
import type { Appearance, AppearanceKey, Discipline } from "@bell/content";
import { Application, Container, Graphics, Sprite, Text } from "pixi.js";
import { HUMAN_FOES } from "./art/cast.ts";
import type { Body } from "./art/cast.ts";
import { CREATURES, CREATURE_SIZE } from "./art/creatures.ts";
import type { CreatureId } from "./art/creatures.ts";
import { AURAS } from "./art/auras.ts";
import type { AuraId } from "./art/auras.ts";
import { playerLook } from "./art/person.ts";
import type { PersonLook } from "./art/person.ts";
import { sound } from "./audio/sound.ts";
import { createActor } from "./motion/actor.ts";
import type { Actor } from "./motion/actor.ts";
import { SHARED, beastMoves } from "./motion/clips.ts";
import { roofMoves as movesFor } from "./motion/clips/roof.ts";
import type { ClipName, Move } from "./motion/clips.ts";
import { createBeast } from "./motion/creature.ts";
import type { Clip } from "./motion/pose.ts";
import type { Key } from "./fx/books.ts";
import { Aura } from "./stage/aura.ts";
import { createFigure } from "./stage/figures.ts";
import { Library } from "./stage/library.ts";

const query = new URLSearchParams(location.search), clipOf = (body: Body, name: Move): Clip => ("person" in body ? movesFor(body.person.tool) : beastMoves(body.creature))[name] ?? SHARED.idle;
const worn: Appearance = { ...DEFAULT_APPEARANCE, ...Object.fromEntries([...query].filter(([key, id]) => key in DEFAULT_APPEARANCE && pieceOf(key as AppearanceKey, id))) };
let discipline = (query.get("as") ?? "edge") as Discipline;
let who = query.get("who") ?? "hero";
const dressed = (look = worn): Body => (who in CREATURES ? { creature: who as CreatureId } : { person: (HUMAN_FOES as Partial<Record<string, PersonLook>>)[who] ?? playerLook(look, discipline, ["ember", "tide"], 2) });
const create = (body: Body, unit: number, zoom: number): Promise<Actor> => { const k = "person" in body ? 1 : CREATURE_SIZE[body.creature]; return "person" in body ? createActor(body.person, unit, zoom, movesFor(body.person.tool)) : createBeast(body.creature, unit * k, zoom * k); };

/** Pictures side by side, for judging poses and for finding pieces that do not fit them. */
async function sheet(): Promise<void> {
  const number = (key: string, or: number) => Number(query.get(key) ?? or), name = (query.get("sheet") ?? "idle") as Move, whole = clipOf(dressed(), name), long = whole.length, n = number("n", 10), from = number("from", 0), to = number("to", long);
  const moments = query.get("poses")?.split(",").map((p) => p.split(":")).map(([c, t]) => [c as Move, Number(t)] as const) ?? Array.from({ length: n }, (_, i) => [name, from + ((to - from) * i) / (whole.loop ? n : Math.max(1, n - 1))] as const);
  const all = query.get("all") as AppearanceKey | null, people = all ? (query.get("ids")?.split(",") ?? APPEARANCE[all]).map((id) => ({ ...worn, [all]: id }) as Appearance) : [worn];
  const shown = people.flatMap((look) => moments.map((m) => [look, ...m] as const)), cols = number("cols", query.has("poses") ? moments.length : 5), w = number("w", 300), h = number("h", 420), unit = number("unit", 0.5);
  const app = new Application();
  document.body.style.background = "#cdbfa6";
  await app.init({ width: w * cols, height: h * Math.ceil(shown.length / cols), background: 0xcdbfa6, antialias: true, preference: "webgl" });
  document.body.append(app.canvas);
  await Promise.all(shown.map(async ([look, name, at], i) => {
    const as = dressed(look), actor = await create(as, unit, unit * 1.5), clip = clipOf(as, name), x = (i % cols) * w, y = Math.floor(i / cols) * h;
    await actor.loadFaces(); actor.animator.play(name, { fade: 0 }); actor.showBones(query.has("bones"));
    // Played from the start, so that hair and cloth are where they would be
    for (let left = at + (clip.loop ? clip.length * 3 : 0); left > 1e-6; left -= 1 / 60) { const dt = Math.min(1 / 60, left); if (actor.animator.time + dt < clip.length || clip.loop || clip.hold) actor.update(dt, -(clip.speed ?? 0)); }
    actor.root.position.set(x + w * number("ax", 0.45), y + h - 30);
    const label = new Text({ text: `${all ? pieceOf(all, look[all])!.name : name}  ${at.toFixed(2)} s`, style: { fontSize: 13, fill: 0x221122 } }), pane = new Container(), edge = new Graphics().rect(x, y, w, h).fill(0xffffff); label.position.set(x + 6, y + 6);
    pane.addChild(new Graphics().rect(x, y + h - 30, w, 1.5).fill(0x8a7a66).rect(x + w - 1, y, 1, h).fill(0x9a8a78), actor.root, label, edge); pane.mask = edge;
    app.stage.addChild(pane);
  }));
  document.title = "Ready";
}

/** Every aura at three moments. */
async function auras(): Promise<void> {
  const kinds = Object.keys(AURAS) as AuraId[], w = 300, h = 460, unit = 0.5, app = new Application();
  await app.init({ width: w * kinds.length, height: h * 2, background: 0xe7b58f, antialias: true, preference: "webgl" }); document.body.append(app.canvas);
  await Promise.all(kinds.flatMap((kind, i) => [0, 1].map(async (row) => {
    const actor = await create(dressed(), unit, unit * 1.5), aura = new Aura(kind), around = [new Container(), new Container()] as const, edge = new Graphics().rect(i * w, row * h, w, h).fill(0xffffff), pane = new Container();
    for (const g of [...around, actor.root]) g.position.set((i + 0.5) * w, (row + 1) * h - 50); for (const g of around) g.scale.set(unit);
    aura.addTo(...around); pane.addChild(around[0], actor.root, around[1], edge); pane.mask = edge; app.stage.addChild(pane);
    app.ticker.add((t) => { aura.power = row ? 1.8 : Number(query.get("power") ?? 0.72); aura.update(t.deltaMS / 1000); actor.update(t.deltaMS / 1000, -130); });
  })));
  document.title = "Ready";
}

async function yard(): Promise<void> {
  await Promise.all([import("@fontsource/potta-one/latin-400.css"), import("@fontsource/zen-kaku-gothic-new/latin-700.css"), import("./theme.css"), import("./motion.css")]);
  const NAMES: Record<ClipName, string> = { idle: "Idle", walk: "Walk", run: "Run", dash: "Dash", jump: "Leap back", strike: "Attack", special: "Special attack", cast: "Cast", "cast-heavy": "Great cast", seal: "Seal", dodge: "Dodge", hit: "Take a hit", "hit-heavy": "Take a heavy hit", block: "Guard", brace: "Hit on guard", charge: "Gather chakra", victory: "Victory", defeat: "Defeat" }, SPEEDS = [[1, "Normal"], [0.5, "½"], [0.25, "¼"], [0.1, "⅒"]] as const;
  const make = <K extends keyof HTMLElementTagNameMap>(tag: K, more: object = {}, ...inside: (Node | string)[]): HTMLElementTagNameMap[K] => { const e = document.createElement(tag); Object.assign(e, more); e.append(...inside); return e; };
  const host = make("div", { id: "yard", className: "still" }), panel = make("div", { id: "moves" }), app = new Application(), world = new Container();
  document.body.append(host, panel);
  await app.init({ resizeTo: host, backgroundAlpha: 0, antialias: true, resolution: Math.min(2, devicePixelRatio), autoDensity: true, preference: "webgl" });
  host.append(app.canvas); app.stage.addChild(world);
  // The dummy takes the blows, with the effects that the game already has
  const dummy = await createFigure({ creature: "sentinel" }, 3), effects: { sprite: Sprite; key: Key; age: number }[] = [], books = new Library(Math.min(1, app.renderer.resolution), ["none/dust", "none/burst", "ember/burst", "ember/rise"], (t) => { app.renderer.texture.initSource(t.source); });
  void books.fill(() => new Promise((done) => setTimeout(done, 30)));
  let actor: Actor | null = null, playing: Move = "idle", rate = 1, held = false, bones = false, noise = false, stop = 0, shaken = 0, x = 0, clock = 0;
  const unit = () => Math.min(app.screen.height * 0.5, 430) / 610, feet = () => app.screen.height * 0.665, start = () => app.screen.width * 0.36;
  const show = (key: Key, x: number, up: number, size: number) => {
    const sheet = books.get(key); if (!sheet) return;
    const sprite = new Sprite(sheet.frames[0]!), [left, top, w, h] = sheet.book.box; sprite.anchor.set(-left / w, -top / h); sprite.position.set(x, feet() - up * unit()); sprite.scale.set((unit() * 2.2 * size) / sheet.density);
    // What strikes the dummy is behind it, so that it can be seen how it takes the blow
    world.addChildAt(sprite, 0); effects.push({ sprite, key, age: 0 });
  };

  async function dress(): Promise<void> {
    const next = await create(dressed(), unit(), Math.min(2, unit() * Math.min(2, devicePixelRatio) * 1.15)), old = actor;
    void next.loadFaces();
    next.animator.onMark = (mark, clip) => {
      const heavy = clip === "special";
      if (mark === "impact") { stop = heavy ? 0.11 : 0.07; shaken = heavy ? 1 : 0.5; dummy.animator.play(heavy ? "hit-heavy" : "hit"); show(heavy ? "ember/burst" : "none/burst", dummy.root.x, 270, heavy ? 1.1 : 0.8); if (heavy) show("ember/rise", dummy.root.x, 0, 1.1); if (noise) sound.play("hit", "blade", heavy ? "ember" : null, heavy, heavy); }
      if (mark === "swing" && noise) sound.play("swing", "blade", heavy);
      if ((mark === "land" || mark === "leap") && clip !== "idle") show("none/dust", x + next.animator.pose.x * unit(), 0, heavy ? 1.1 : 0.8);
    };
    next.animator.play(playing, { fade: 0 }); next.showBones(bones);
    actor = next; world.addChild(next.root); old?.destroy();
  }
  // Steps go across the field. A dash arrives at the dummy, and a leap goes away from it
  const steps = () => playing === "run" || playing === "walk", clip = () => clipOf(dressed(), playing), path = () => ({ dash: [start() - unit() * 520, start()], jump: [start(), start() - unit() * 520] })[playing as string];
  const play = (name: Move) => { playing = name; held = false; x = steps() ? -120 : start(); actor?.animator.play(name); draw(); };

  // ── Controls ──
  const button = (text: string, act: () => void) => make("button", { type: "button", className: "button small", textContent: text, onclick: () => { sound.unlock(); act(); } });
  // What everybody can do, and then what only this one can
  const named = (name: Move) => (name in SHARED ? NAMES[name as ClipName] : `${name[0]!.toUpperCase()}${name.slice(1).replaceAll("-", " ")}`), list = make("div"); let moves: [Move, HTMLElement][] = [];
  const offer = () => { const own = "person" in dressed() ? movesFor((dressed() as { person: PersonLook }).person.tool) : beastMoves(who as CreatureId); moves = (Object.keys(own) as Move[]).map((name) => [name, button(named(name), () => play(name))]); list.replaceChildren(...moves.map(([, b]) => b)); if (!(playing in own)) playing = "idle"; };
  offer();
  const speeds = SPEEDS.map(([v, name]) => [v, button(name, () => { rate = v; held = false; draw(); })] as const);
  const time = make("input", { type: "range", min: "0", max: "1", step: "0.001", oninput: () => { held = true; stop = 0; actor?.seek(playing, Number(time.value) * clip().length); if (steps()) x = start(); draw(); } }), clockFace = make("output"), pause = button("Pause", () => { held = !held; draw(); });
  time.setAttribute("aria-label", "Moment");
  const tick = (text: string, act: (on: boolean) => void) => { const box = make("input", { type: "checkbox" }); box.onchange = () => { sound.unlock(); act(box.checked); }; return make("label", {}, box, text); };
  const styleChoice = () => { const list = make("select", {}, ...DISCIPLINES.map((id) => make("option", { value: id, textContent: DISCIPLINE_INFO[id].name, selected: discipline === id }))); list.onchange = () => { discipline = list.value as Discipline; void dress(); }; return make("label", {}, "Discipline", list); };
  const choice = (text: string, key: "hair" | "outfit" | "frame" | "weapon") => { const list = make("select", {}, ...APPEARANCE[key].map((id) => make("option", { value: id, textContent: pieceOf(key, id)!.name, selected: worn[key] === id }))); list.onchange = () => { Object.assign(worn, { [key]: list.value }); void dress(); }; return make("label", {}, text, list); };
  const whoChoice = () => { const people = [["hero", "A shinobi"], ["bandit", "Road bandit"], ["smith", "Deserter smith"], ["acolyte", "Hushed acolyte"], ["hound", "Slag hound"], ["moth", "Cinder moth"], ["sentinel", "Straw sentinel"], ["kiln-mother", "The Kiln Mother"]] as const, box = make("select", {}, ...people.map(([id, text]) => make("option", { value: id, textContent: text, selected: who === id }))); box.onchange = () => { who = box.value; offer(); x = start(); void dress().then(() => draw()); }; return make("label", {}, "Who", box); };
  panel.append(
    make("div", {}, time, clockFace, pause), list,
    make("div", {}, "Speed", ...speeds.map(([, b]) => b), tick("Bones", (on) => { bones = on; actor?.showBones(on); }), tick("Sound", (on) => { noise = on; }), whoChoice(), choice("Hair", "hair"), choice("Outfit", "outfit"), choice("Build", "frame"), styleChoice(), choice("Weapon", "weapon")),
  );
  const draw = () => { for (const [name, b] of moves) b.setAttribute("aria-pressed", String(name === playing)); for (const [v, b] of speeds) b.setAttribute("aria-pressed", String(v === rate && !held)); pause.textContent = held ? "Go on" : "Pause"; };

  await dress();
  world.addChildAt(dummy.root, 0); x = start(); draw();
  let rest = 0;
  app.ticker.add(({ deltaMS }) => {
    const real = Math.min(0.05, deltaMS / 1000), dt = held ? 0 : real * rate, a = actor!;
    dummy.root.position.set(start() + unit() * 450, feet()); dummy.root.scale.set((unit() * 610) / 205);
    clock += dt; dummy.update(dt, 0, clock); dummy.root.visible = !steps();
    if (stop > 0) stop -= dt;
    else if (dt) {
      const speed = a.animator.clip.speed ?? 0;
      a.update(dt, -speed);
      x += speed * unit() * dt;
      if (x > app.screen.width + 160) x = -160;
      // A finished move waits a moment and starts again
      if (playing !== "idle" && (a.animator.playing === "idle" || (a.animator.clip.hold && a.animator.time > a.animator.clip.length)) && (rest += dt) > 0.7) { rest = 0; a.animator.play(playing); }
    }
    const way = path(), [leap, land] = ["leap", "land"].map((m) => a.animator.clip.marks?.find((q) => q.mark === m)?.t ?? 0) as [number, number], gone = a.animator.playing === playing ? Math.max(0, Math.min(1, (a.animator.time - leap) / (land - leap || 1))) : 1;
    a.root.position.set(steps() ? x : way ? way[0]! + (way[1]! - way[0]!) * gone : start(), feet());
    shaken *= Math.exp(-real * 9); world.position.set(Math.sin(clock * 90) * shaken * 7, Math.cos(clock * 70) * shaken * 5);
    for (const e of [...effects]) { e.age += dt; const { book, frames } = books.get(e.key)!, at = Math.floor(e.age * book.fps); if (at >= book.frames) { e.sprite.destroy(); effects.splice(effects.indexOf(e), 1); } else e.sprite.texture = frames[at]!; }
    if (!held && a.animator.playing === playing) time.value = String(clip().loop ? (a.animator.time % clip().length) / clip().length : Math.min(1, a.animator.time / clip().length));
    clockFace.textContent = `${(Number(time.value) * clip().length).toFixed(2)} of ${clip().length.toFixed(2)} s`;
  });
  // The drawings are made for the size of the window, so a new size needs new ones
  let later = 0; app.renderer.on("resize", () => { clearTimeout(later); later = window.setTimeout(() => { if (!steps()) x = start(); void dress(); }, 250); });
  if (query.get("clip")) play(query.get("clip") as Move);
  document.title = "Motion";
}

if (query.has("auras")) void auras(); else if (query.has("sheet") || query.has("poses")) void sheet(); else void yard();
