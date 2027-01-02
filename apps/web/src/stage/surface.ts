import { Application, Container, Texture, TexturePool, Ticker } from "pixi.js";

// Memory for moving pictures. A phone closes a page that takes too much of it, in the middle of a game and without a word, and
// it is slow to take back what a closed screen has left behind. So every surface is opened and closed here.
//
// A surface is never thrown away. To make a new one, the browser starts the graphics chip anew and translates every shader
// again, which held up each way back to the village by more than half a second. So a closed surface waits, as small as a
// single dot and without anything on it, and the next screen goes on with it.

interface Surface { readonly smooth: boolean; /** The browser has taken the graphics away, as a phone does in its sleep. */ lost: boolean; onLost: () => void }
const surfaces = new WeakMap<Application, Surface>();
/** Whoever is not in use: at most one with smoothing, and one without. It cannot be changed afterwards. */
const waiting = new Map<boolean, Application>();

/** Opens the surface that a screen draws on. */
export async function openSurface(width: number, height: number, resolution: number): Promise<Application> {
  // Smoothing holds every dot four times over. Where the dots are as small as on a good phone, nobody sees a difference
  const smooth = resolution < 2.5, ready = waiting.get(smooth);
  if (ready) { waiting.delete(smooth); ready.renderer.resize(width, height, resolution); ready.ticker.start(); return ready; }
  const app = new Application(), about: Surface = { smooth, lost: false, onLost: () => {} };
  await app.init({ width, height, resolution, autoDensity: true, backgroundAlpha: 0, preference: "webgl", antialias: smooth });
  surfaces.set(app, about);
  app.canvas.addEventListener("webglcontextlost", () => {
    about.lost = true;
    if (waiting.get(smooth) === app) { waiting.delete(smooth); app.destroy({ removeView: true }); } else about.onLost();
  });
  return app;
}
/** What to do when the graphics are taken away while somebody draws. */
export const whenLost = (app: Application, then: () => void): void => { surfaces.get(app)!.onLost = then; };

/** Closes it, with everything on it. Nothing of the screen before may be left: neither its pictures nor what it does for every frame. */
export function closeSurface(app: Application, all: { texture?: boolean } = {}): void {
  const about = surfaces.get(app)!, { stage, ticker } = app;
  about.onLost = () => {};
  app.ticker = new Ticker(); ticker.destroy();
  app.stage = new Container(); stage.destroy({ children: true, ...all });
  app.canvas.remove(); app.canvas.style.cursor = "";
  // A surface of a single dot gives its memory back at once. It has to become one while the graphics are still there
  if (about.lost || waiting.has(about.smooth)) { app.canvas.width = app.canvas.height = 1; app.destroy({ removeView: true }); return; }
  app.renderer.resize(1, 1, 1);
  TexturePool.clear();
  waiting.set(about.smooth, app);
}

/** A texture of something that was drawn by hand. When it goes, so does the memory of the drawing. */
export function textureOf(canvas: HTMLCanvasElement): Texture {
  const texture = Texture.from(canvas, true);
  texture.source.once("destroy", () => { canvas.width = canvas.height = 0; });
  return texture;
}
