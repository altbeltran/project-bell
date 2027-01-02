import { Texture } from "pixi.js";
import type { Application } from "pixi.js";

// Memory for moving pictures. A phone closes a page that takes too much of it, in the middle of a game and without a word, and
// it is slow to take back what a closed screen has left behind. So every surface is opened and closed here.

/** Opens the surface that a screen draws on. */
export const openSurface = (app: Application, width: number, height: number, resolution: number): Promise<void> => app.init({
  width, height, resolution, autoDensity: true, backgroundAlpha: 0, preference: "webgl",
  // Smoothing holds every dot four times over. Where the dots are as small as on a good phone, nobody sees a difference
  antialias: resolution < 2.5,
});

/** Closes it. A surface of a single dot is given back at once. It has to become one while the graphics are still there. */
export function closeSurface(app: Application, all: { texture?: boolean } = {}): void {
  app.canvas.width = app.canvas.height = 1;
  app.destroy({ removeView: true }, { children: true, ...all });
}

/** A texture of something that was drawn by hand. When it goes, so does the memory of the drawing. */
export function textureOf(canvas: HTMLCanvasElement): Texture {
  const texture = Texture.from(canvas, true);
  texture.source.once("destroy", () => { canvas.width = canvas.height = 0; });
  return texture;
}
