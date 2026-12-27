// Every drawing in the game on one page, for whoever works on the art. Open /gallery.html while developing.
// It is not part of the published game.
import { APPEARANCE, DEFAULT_APPEARANCE, DISCIPLINES, ITEMS } from "@bell/content";
import { ELEMENTS } from "@bell/engine";
import { HUMAN_FOES, VILLAGERS } from "./art/cast.ts";
import { CREATURES } from "./art/creatures.ts";
import { LAYERS, drawPerson, playerLook, portraitOf } from "./art/person.ts";
import type { PersonLook } from "./art/person.ts";
import { JUTSU_SIGN, SIGN, itemArt } from "./art/icons.ts";
import { dataUrl, svg } from "./art/pen.ts";
import { castEffect, flight, hitEffect, ward } from "./stage/effects.ts";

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
const FACE = "150 56 200 200";

if (!only || only === "players") DISCIPLINES.forEach((d, i) => picture(d, person(playerLook({ ...DEFAULT_APPEARANCE, outfit: APPEARANCE.outfit[(i + 1) % 4]!, hair: APPEARANCE.hair[i * 2]!, cloth: APPEARANCE.cloth[i]!, frame: APPEARANCE.frame[i % 2]!, hairColor: APPEARANCE.hairColor[i + 1]!, accessory: APPEARANCE.accessory[i + 1]!, headband: APPEARANCE.headband[i]! }, d, [ELEMENTS[i]!, ELEMENTS[i + 1]!], (i % 3) + 1)), 300));
if (!only || only === "faces") for (const hair of APPEARANCE.hair) for (const [i, face] of APPEARANCE.face.entries()) picture(`${hair} ${face}`, person(playerLook({ ...DEFAULT_APPEARANCE, hair, face, skin: APPEARANCE.skin[(i * 2 + hair.length) % 6]!, hairColor: APPEARANCE.hairColor[(hair.length + i) % 8]!, eyes: APPEARANCE.eyes[(i + hair.length) % 6]!, headband: APPEARANCE.headband[(i + hair.length) % 4]!, accessory: APPEARANCE.accessory[(i + hair.length) % 5]! }, "weaver", ["tide", "ember"]), FACE), 190);
if (!only || only === "cast") for (const [name, look] of Object.entries({ ...VILLAGERS, ...HUMAN_FOES })) picture(name, person(look), 300);
if (!only || only === "portraits") for (const [name, look] of Object.entries({ ...VILLAGERS, ...HUMAN_FOES })) picture(name, portraitOf(look), 240);
if (!only || only === "creatures") for (const [name, make] of Object.entries(CREATURES)) { const c = make(), all = c.parts.map((x) => x.art).join(""); picture(name, svg(all), 300); picture(`${name} portrait`, svg(all, c.face), 170); }
const scene = new URLSearchParams(location.search).get("scene");
/** Layers are given with a comma between them: ?show=scene&scene=village-sky,village,village-front */
if (scene) { const box = document.createElement("div"); box.style.cssText = "position:relative;width:100vw;aspect-ratio:16/9;margin:-12px"; for (const name of scene.split(",")) { const img = new Image(); img.src = `/art/scenes/${name}.svg`; img.style.cssText = "position:absolute;inset:0;width:100%"; box.append(img); } document.body.append(box); }
if (!only || only === "scenes") for (const name of ["rooftops", "academy", "hall", "archive", "armoury", "outfitter", "training-yard", "ash-road", "bandit-camp", "forge", "lantern-valley", "old-temple", "kiln-heart", "map"]) { const img = new Image(620); img.src = `/art/scenes/${name}.svg`; img.title = name; document.body.append(img); }
if (!only || only === "brand") for (const name of ["logo", "wordmark", "emblem", "emblem-light", "icon"]) { const img = new Image(name === "logo" ? 760 : name === "wordmark" ? 560 : 160); img.src = `/art/brand/${name}.svg`; document.body.append(img); }
if (!only || only === "icons") {
  const paint: Record<string, string> = { p: 'fill="#f3e9d5"', t: 'fill="#ff7a3d"', d: 'fill="#1b1730"', s: 'fill="none" stroke="#f3e9d5" stroke-width="3.4" stroke-linecap="round"', u: 'fill="none" stroke="#ff7a3d" stroke-width="3.2" stroke-linecap="round"', n: 'fill="none" stroke="#1b1730" stroke-width="1.6"' };
  for (const [name, sign] of [...Object.entries(JUTSU_SIGN), ...Object.entries(SIGN)]) picture(name, `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 48 48">${sign.split("|").map((x) => `<path d="${x.slice(2)}" ${paint[x[0]!]}/>`).join("")}</svg>`, 72);
  for (const item of ITEMS) picture(item.name, itemArt(item.id), 100);
}
// Every element at three moments of its strike, then its projectile, its seal and its ward
if (only === "effects") {
  const { Application, Graphics } = await import("pixi.js"), app = new Application(), w = 210, h = 235;
  await app.init({ width: w * 6, height: h * 6, background: 0xb7a48f, antialias: true, preference: "webgl" });
  document.body.append(app.canvas);
  for (const [row, e] of [...ELEMENTS, null].entries()) for (let col = 0; col < 6; col++) {
    const g = new Graphics(), at = { x: col * w + w / 2, y: row * h + h * 0.55, feet: row * h + h * 0.9, s: 0.95 };
    if (col < 3) hitEffect(e, at, col === 1)(g, [0.16, 0.36, 0.62][col]!);
    else if (col === 3) flight(e, { ...at, x: at.x - 80 }, { ...at, x: at.x + 80 }, true)(g, 0.6);
    else if (col === 4) castEffect(e, at)(g, 0.45);
    else ward(g, at, 190, 0.7, e);
    app.stage.addChild(g);
  }
}
