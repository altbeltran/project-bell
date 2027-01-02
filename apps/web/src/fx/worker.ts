import { bookOf } from "./books.ts";
import type { Key, Tone } from "./books.ts";
import { TONES } from "./brush.ts";
import { pen, plan, print } from "./press.ts";
import type { Make, Plan } from "./press.ts";

// Draws the sheets of a fight away from the fight itself.

export interface Order { key: Key; density: number }
export interface Print { key: Key; image: ImageBitmap; plan: Plan }

const make: Make = (w, h) => new OffscreenCanvas(w, h);

self.onmessage = ({ data: { key, density } }: MessageEvent<Order>) => {
  const book = bookOf(key), tones = TONES[key.split("/")[0] as Tone], all = plan(book, tones, density, make), sheet = new OffscreenCanvas(all.w, all.h);
  print(pen(sheet), book, tones, density, make, all);
  const image = sheet.transferToImageBitmap();
  (self as unknown as { postMessage(m: Print, move: Transferable[]): void }).postMessage({ key, image, plan: all }, [image]);
};
