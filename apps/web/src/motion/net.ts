import { Mesh, MeshGeometry, Rectangle, Sprite, Texture } from "pixi.js";
import { dataUrl, svg } from "../art/pen.ts";
import type { Point } from "../art/pen.ts";
import { evenly, gridOf, shelves } from "./bend.ts";
import type { Grid } from "./bend.ts";
import { textureOf } from "../stage/surface.ts";

// Drawings as the graphics chip takes them: flat pictures, some of them on a net of points that can be bent. People and
// beasts are both made of these.

type View = readonly [x: number, y: number, width: number, height: number];

/** Turns a drawing into dots that are sharp at the size it will be shown. `zoom` is pixels for each unit of the grid. */
export async function printOf(art: string, view: View, zoom: number): Promise<HTMLCanvasElement> {
  const image = new Image();
  image.src = dataUrl(svg(art, view.join(" "), zoom));
  await image.decode();
  const canvas = document.createElement("canvas");
  canvas.width = Math.ceil(view[2] * zoom); canvas.height = Math.ceil(view[3] * zoom);
  // In ordinary memory: on the graphics chip it would be there twice, here and as the texture
  canvas.getContext("2d", { willReadFrequently: true })!.drawImage(image, 0, 0, canvas.width, canvas.height);
  return canvas;
}
/** The dots as a texture. With `stays` they are still there when the texture is not, for the next one. */
export function pressed(print: HTMLCanvasElement, stays = false): Texture {
  const texture = stays ? Texture.from(print, true) : textureOf(print);
  // Bent cloth is pressed together in one direction. Without these its edges would turn into teeth
  texture.source.autoGenerateMipmaps = true; texture.source.style.maxAnisotropy = 8;
  return texture;
}
export const raster = async (art: string, view: View, zoom: number): Promise<Texture> => pressed(await printOf(art, view, zoom));

/** Many drawings as one picture. That is much quicker than one picture for each of them. */
export async function rasterSheet(pieces: Readonly<Record<string, { art: string; view: View }>>, zoom: number): Promise<{ textures: Record<string, Texture>; destroy(): void }> {
  const { width, height, at } = shelves(Object.fromEntries(Object.entries(pieces).map(([name, p]) => [name, p.view])));
  const all = Object.entries(pieces).map(([name, { art, view }]) => `<svg x="${at[name]![0]}" y="${at[name]![1]}" width="${view[2]}" height="${view[3]}" viewBox="${view.join(" ")}">${art}</svg>`).join("");
  const sheet = await raster(all, [0, 0, width, height], zoom);
  const textures = Object.fromEntries(Object.entries(pieces).map(([name, { view }]) => [name, new Texture({ source: sheet.source, frame: new Rectangle(at[name]![0] * zoom, at[name]![1] * zoom, view[2] * zoom, view[3] * zoom) })]));
  return { textures, destroy() { for (const t of Object.values(textures)) t.destroy(); sheet.destroy(true); } };
}

export interface Net { mesh: Mesh; grid: Grid }
/** A picture on a net with lines at each of `cols` and `rows`. */
export function netOf(texture: Texture, view: View, cols: readonly number[], rows: readonly number[]): Net {
  const grid = gridOf(view, cols, rows), geometry = new MeshGeometry({ positions: grid.points.slice(), uvs: grid.uvs, indices: grid.indices }), mesh = new Mesh({ geometry, texture });
  // A mesh does not take its points with it when it goes. The surface is used again, so they would stay in the graphics chip for good
  mesh.once("destroyed", () => geometry.destroy(true));
  return { mesh, grid };
}
/** Moves the points of a net. `bend` gets them as they were drawn and writes where they are now. */
export function bendNet(net: Net | undefined, bend: (from: Float32Array, to: Float32Array) => void): void {
  if (!net) return;
  const buffer = (net.mesh.geometry as MeshGeometry).getBuffer("aPosition");
  bend(net.grid.points, buffer.data as Float32Array); buffer.update();
}
/** A picture that only turns, around `at`. */
export function heldAt(texture: Texture, view: View, at: Point): Sprite {
  const s = new Sprite(texture);
  s.anchor.set((at[0] - view[0]) / view[2], (at[1] - view[1]) / view[3]); s.scale.set(view[2] / texture.width);
  return s;
}
/** Heights in the net of a limb: many around its joints, few along its bones. */
export const limbRows = (top: number, bottom: number, joints: readonly (readonly [number, number])[]) =>
  [...new Set([top, bottom, ...joints.flatMap(([y, r]) => evenly(y - r, y + r, 10)), ...evenly(top, bottom, 8)].filter((y) => y >= top && y <= bottom).map((y) => Math.round(y)))].sort((a, b) => a - b);
