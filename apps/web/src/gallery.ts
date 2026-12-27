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
if (!only || only === "scenes") for (const name of ["rooftops", "village", "hall", "training-yard", "ash-road", "forge", "lantern-valley", "kiln-heart"]) { const img = new Image(620); img.src = `/art/scenes/${name}.svg`; img.title = name; document.body.append(img); }
if (!only || only === "brand") for (const name of ["logo", "wordmark", "emblem", "emblem-light", "icon"]) { const img = new Image(name === "logo" ? 760 : name === "wordmark" ? 560 : 160); img.src = `/art/brand/${name}.svg`; document.body.append(img); }
if (!only || only === "icons") {
  const paint: Record<string, string> = { p: 'fill="#f3e9d5"', t: 'fill="#ff7a3d"', d: 'fill="#1b1730"', s: 'fill="none" stroke="#f3e9d5" stroke-width="3.4" stroke-linecap="round"', u: 'fill="none" stroke="#ff7a3d" stroke-width="3.2" stroke-linecap="round"', n: 'fill="none" stroke="#1b1730" stroke-width="1.6"' };
  for (const [name, sign] of [...Object.entries(JUTSU_SIGN), ...Object.entries(SIGN)]) picture(name, `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 48 48">${sign.split("|").map((x) => `<path d="${x.slice(2)}" ${paint[x[0]!]}/>`).join("")}</svg>`, 72);
  for (const item of ITEMS) picture(item.name, itemArt(item.id), 100);
}
