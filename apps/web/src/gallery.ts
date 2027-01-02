// Every drawing in the game on one page, for whoever works on the art. ?show=sounds has every sound. Open /gallery.html while developing.
// It is not part of the published game.
import { APPEARANCE, APPEARANCE_KEYS, ARCHETYPES, DEFAULT_APPEARANCE, DISCIPLINES, EVERYTHING, ITEMS, dressAs, partOf, pieceOf, randomAppearance } from "@bell/content";
import type { Appearance } from "@bell/content";
import { ELEMENTS } from "@bell/engine";
import { HUMAN_FOES, VILLAGERS } from "./art/cast.ts";
import { CREATURES } from "./art/creatures.ts";
import { LAYERS, drawPerson, playerLook, portraitOf } from "./art/person.ts";
import type { PersonLook } from "./art/person.ts";
import { JUTSU_SIGN, SIGN, itemArt } from "./art/icons.ts";
import { dataUrl, svg } from "./art/pen.ts";
import { pictureOf } from "./art/showcase.ts";
import { ALL as EFFECTS, bookOf } from "./fx/books.ts";
import type { Tone } from "./fx/books.ts";
import { TONES } from "./fx/brush.ts";
import { single } from "./fx/press.ts";

document.body.style.cssText = "margin:0;padding:12px;background:#241d38;color:#f3e9d5;font:14px system-ui;display:flex;flex-wrap:wrap;gap:8px";
const only = new URLSearchParams(location.search).get("show");
const picture = (name: string, source: string, width: number) => {
  const figure = document.createElement("figure"), img = new Image(width);
  figure.style.cssText = "margin:0;text-align:center;background:#2f2748";
  img.src = dataUrl(source);
  figure.append(img, Object.assign(document.createElement("figcaption"), { textContent: name }));
  document.body.append(figure);
};
const person = (look: PersonLook, view?: string) => { const l = drawPerson(look); return svg(LAYERS.map((k) => l[k]).join(""), view); };
const FACE = "164 36 165 165";

/** Somebody different every time, but the same on every visit. */
const someone = (n: number, more: Partial<Appearance> = {}): Appearance => ({ ...randomAppearance(EVERYTHING, (k) => (n = (n * 48271 + 11) % 2147483647) % k), ...more });
if (!only || only === "players") DISCIPLINES.forEach((d, i) => picture(d, person(playerLook({ ...someone(i + 5), outfit: APPEARANCE.outfit[i]! }, d, [ELEMENTS[i]!, ELEMENTS[i + 1]!], (i % 3) + 1)), 300));
if (!only || only === "faces") for (const hair of APPEARANCE.hair) for (let i = 0; i < 3; i++) picture(hair, person(playerLook({ ...someone(hair.length * 7 + i), hair }, "weaver", ["tide", "ember"]), FACE), 190);
// Every piece of the wardrobe on the same two people: ?show=wardrobe, or one place with &place=hair
if (only === "wardrobe") for (const key of APPEARANCE_KEYS) {
  if (key === "voice") continue;
  const place = new URLSearchParams(location.search).get("place"), whole = new URLSearchParams(location.search).has("whole");
  if (place && !place.split(",").includes(key)) continue;
  document.body.append(Object.assign(document.createElement("h2"), { textContent: partOf(key).name, style: "width:100%;margin:8px 0 0" }));
  for (const frame of new URLSearchParams(location.search).get("frame")?.split(",") as Appearance["frame"][] | undefined ?? APPEARANCE.frame) for (const id of APPEARANCE[key]) {
    const base = { ...DEFAULT_APPEARANCE, frame, skin: frame === "broad" ? "copper" : "sand", hair: frame === "broad" ? "cropped" : "ponytail", hairColor: frame === "broad" ? "ink" : "wine" } as const, look = playerLook({ ...base, [key]: id }, "edge", ["tide", "ember"], 2);
    if (whole) picture(id, person(look), Number(new URLSearchParams(location.search).get("size") ?? 250));
    else { const f = document.createElement("figure"), img = new Image(Number(new URLSearchParams(location.search).get("size") ?? 150)); f.style.cssText = "margin:0;text-align:center;background:#d9b484;color:#2b1628"; img.src = pictureOf(look, key, id as never); f.append(img, Object.assign(document.createElement("figcaption"), { textContent: pieceOf(key, id)!.name })); document.body.append(f); }
  }
}
// The eight ready-made ninjas on one person: as they are at the end, or with &level=1 as they begin
if (only === "archetypes") for (const a of ARCHETYPES) {
  const level = Number(new URLSearchParams(location.search).get("level") ?? 99), p = level > 98 ? EVERYTHING : { level, elements: [a.element ?? "ember"], done: () => false, owned: [] };
  picture(a.name, person(playerLook(dressAs(a, { ...DEFAULT_APPEARANCE, frame: a.frame, hair: a.frame === "broad" ? "cropped" : "ponytail" }, p).look, a.discipline ?? "edge", [a.element ?? "ember"], 2)), Number(new URLSearchParams(location.search).get("size") ?? 230));
}
if (only === "crowd") for (let i = 1; i < 25; i++) picture(String(i), person(playerLook(someone(i * 97), DISCIPLINES[i % 4]!, [ELEMENTS[i % 5]!, ELEMENTS[(i + 2) % 5]!], (i % 3) + 1)), 230);
if (!only || only === "cast") for (const [name, look] of Object.entries({ ...VILLAGERS, ...HUMAN_FOES })) picture(name, person(look), 300);
if (!only || only === "portraits") for (const [name, look] of Object.entries({ ...VILLAGERS, ...HUMAN_FOES })) picture(name, portraitOf(look), 240);
if (!only || only === "creatures") for (const [name, make] of Object.entries(CREATURES)) { const c = make(), all = c.still; picture(name, svg(all), 300); picture(`${name} portrait`, svg(all, c.face), 170); }
const scene = new URLSearchParams(location.search).get("scene");
/** Layers are given with a comma between them: ?show=scene&scene=village-sky,village,village-front */
if (scene) { const box = document.createElement("div"); box.style.cssText = "position:relative;width:100vw;aspect-ratio:16/9;margin:-12px"; for (const name of scene.split(",")) { const img = new Image(); img.src = `/art/scenes/${name}.svg`; img.style.cssText = "position:absolute;inset:0;width:100%"; box.append(img); } document.body.append(box); }
if (!only || only === "scenes") for (const name of ["rooftops", "academy", "hall", "archive", "armoury", "outfitter", "training-yard", "ash-road", "withered-wood", "old-dojo", "bandit-camp", "forge", "lantern-valley", "old-temple", "kiln-heart", "first-kilns", "wind-pass", "stillfoot-falls", "storm-rods", "bell-quarry", "map"]) { const img = new Image(620); img.src = `/art/scenes/${name}.svg`; img.title = name; document.body.append(img); }
if (!only || only === "brand") for (const name of ["logo", "name", "emblem", "emblem-light", "icon"]) { const img = new Image(name === "logo" || name === "name" ? 760 : 160); img.src = `/art/brand/${name}.${name === "logo" || name === "name" ? "webp" : "svg"}`; document.body.append(img); }
if (!only || only === "icons") {
  const paint: Record<string, string> = { p: 'fill="#f3e9d5"', t: 'fill="#ff7a3d"', d: 'fill="#1b1730"', s: 'fill="none" stroke="#f3e9d5" stroke-width="3.4" stroke-linecap="round"', u: 'fill="none" stroke="#ff7a3d" stroke-width="3.2" stroke-linecap="round"', n: 'fill="none" stroke="#1b1730" stroke-width="1.6"' };
  for (const [name, sign] of [...Object.entries(JUTSU_SIGN), ...Object.entries(SIGN)]) picture(name, `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 48 48">${sign.split("|").map((x) => `<path d="${x.slice(2)}" ${paint[x[0]!]}/>`).join("")}</svg>`, 72);
  for (const item of ITEMS) picture(item.name, itemArt(item.id), 100);
}
// Every drawn effect, frame by frame: ?show=effects, or some of them with &of=tide/burst,ember/moon and larger with &size=1.
// How they look in a fight is on /jutsu.html
if (only === "effects") {
  const some = new URLSearchParams(location.search), size = Number(some.get("size") ?? 0.42), wanted = some.get("of")?.split(","), make = (w: number, h: number) => Object.assign(document.createElement("canvas"), { width: w, height: h });
  document.body.style.background = "#b9a88c"; document.body.style.color = "#2b1628";
  for (const key of EFFECTS) {
    if (wanted && !wanted.some((w) => key.includes(w))) continue;
    const book = bookOf(key), strip = document.createElement("div"); strip.style.cssText = "width:100%;display:flex;flex-wrap:wrap;gap:1px;align-items:end";
    strip.append(Object.assign(document.createElement("b"), { textContent: `${key}, ${book.frames} frames, ${book.fps} a second${book.loop ? ", again and again" : ""}`, style: "width:100%" }));
    for (let i = 0; i < book.frames; i++) { const cell = single(book, TONES[key.split("/")[0] as Tone], size, i, make) as HTMLCanvasElement; cell.style.background = "#ffffff30"; strip.append(cell); }
    document.body.append(strip);
  }
}
// Every sound and every voice, to listen to one after another: ?show=sounds
if (only === "sounds") {
  const { sound } = await import("./audio/sound.ts"), { SOUNDS } = await import("./audio/sounds.ts"), { CRIES, THROATS, formsOf } = await import("./audio/voice.ts"), { fetchVoice, recorded } = await import("./audio/actors.ts"), edges = ["blade", "blunt", "paper", "claw"];
  const ways: Record<string, unknown[][]> = {
    swing: edges.flatMap((e) => [[e, false], [e, true]]), hit: [...edges.map((e) => [e, null, false, false]), ...ELEMENTS.map((e) => ["blade", e, false, false]), ["blade", null, true, true]],
    strike: ELEMENTS.flatMap((e) => [[e, false], [e, true]]), seal: ELEMENTS.map((e) => [e]), flight: [...ELEMENTS, null].map((e) => [e, true]), cutIn: ELEMENTS.map((e) => [e]), ring: ELEMENTS.map((e) => [e]),
    resonance: [["ember", "tide"], ["storm", "stone"]], sign: ELEMENTS.map((e, n) => [e, n]), fall: [[false], [true]],
  };
  addEventListener("pointerdown", () => sound.unlock());
  const button = (words: string, play: () => void) => {
    const b = Object.assign(document.createElement("button"), { textContent: words, onclick: play });
    b.style.cssText = "font:600 15px system-ui;padding:12px 16px;border-radius:8px;border:1px solid #8d7340;background:#3a2f58;color:#f3e9d5;cursor:pointer";
    document.body.append(b);
  }, title = (words: string) => document.body.append(Object.assign(document.createElement("h2"), { textContent: words, style: "width:100%;margin:8px 0 0" }));
  // Recorded voices have a button for every take, calculated ones one for every cry
  for (const who of Object.keys(THROATS) as (keyof typeof THROATS)[]) {
    const actor = await fetchVoice(who); title(`Voice: ${who}${actor ? "" : " (calculated)"}`);
    for (const cry of CRIES) if (actor) for (let take = 0; take < recorded(who, cry); take++) button(`${cry} ${take + 1}`, () => sound.cry(who, cry, { take })); else if (formsOf(who, cry).length) button(cry, () => sound.cry(who, cry));
  }
  title("Everything else");
  for (const name of Object.keys(SOUNDS)) for (const extra of ways[name] ?? [[]]) button([name, ...extra.map((x) => (x === true ? "heavy" : x === false || x === null ? "" : x))].join(" ").trim(), () => (sound.play as (n: string, ...r: unknown[]) => void).call(sound, name, ...extra));
}
