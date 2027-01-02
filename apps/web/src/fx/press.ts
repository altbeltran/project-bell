import type { Book, Ink, Tones } from "./brush.ts";

// Turns the frames of an effect into one sheet. Every frame is painted and gets a line around it. Most frames are small,
// so each takes only the room that it needs.

export type Canvas = OffscreenCanvas | HTMLCanvasElement;
export type Make = (w: number, h: number) => Canvas;
type Box = readonly [x: number, y: number, w: number, h: number];
/** Where a frame lies on the sheet, and where that piece belongs in the whole picture. All in pixels. */
export interface Cell { x: number; y: number; w: number; h: number; left: number; top: number }
export interface Plan { w: number; h: number; cells: readonly Cell[] }

/** No side of a sheet may be longer. Some phones cannot show more. */
export const LONGEST = 2048;
const LINE = 3.4;
/** Draws on the processor. The graphics chip would be a little faster, but it has a fight to show meanwhile. */
export const pen = (c: Canvas): Ink => c.getContext("2d", { willReadFrequently: true }) as Ink;
const moment = (book: Book, i: number) => (book.loop ? i / book.frames : i / (book.frames - 1 || 1));

/** How much of its room every frame uses, found out on a very small picture. */
function measure(book: Book, t: Tones, make: Make): Box[] {
  const small = 0.2, [x, y, w, h] = book.box, wide = Math.ceil(w * small), high = Math.ceil(h * small), c = pen(make(wide, high)), spare = (book.line ?? LINE) + 1.5 / small;
  return Array.from({ length: book.frames }, (_, i): Box => {
    c.setTransform(1, 0, 0, 1, 0, 0); c.clearRect(0, 0, wide, high); c.setTransform(small, 0, 0, small, -x * small, -y * small);
    c.save(); book.veil?.(c, moment(book, i), t, i); c.restore(); c.save(); book.draw(c, moment(book, i), t, i); c.restore();
    const { data } = c.getImageData(0, 0, wide, high);
    let [l, o, r, u] = [wide, high, -1, -1];
    for (let n = 0, p = 3; p < data.length; n++, p += 4) if (data[p]! > 8) { const px = n % wide, py = (n / wide) | 0; if (px < l) l = px; if (px > r) r = px; if (py < o) o = py; if (py > u) u = py; }
    if (r < 0) return [0, 0, 0, 0];
    const from: [number, number] = [Math.max(0, l / small - spare), Math.max(0, o / small - spare)], to: [number, number] = [Math.min(w, (r + 1) / small + spare), Math.min(h, (u + 1) / small + spare)];
    return [from[0], from[1], to[0] - from[0], to[1] - from[1]];
  });
}
/** Puts pieces on shelves, the tallest first. */
export function shelve(boxes: readonly Box[], density: number): Plan {
  const cells = boxes.map(([x, y, w, h]): Cell => { const left = Math.floor(x * density), top = Math.floor(y * density); return { x: 0, y: 0, left, top, w: Math.max(1, Math.ceil((x + w) * density) - left), h: Math.max(1, Math.ceil((y + h) * density) - top) }; });
  const widest = Math.max(...cells.map((c) => c.w)) + 1, room = cells.reduce((sum, c) => sum + (c.w + 1) * (c.h + 1), 0);
  const lay = (wide: number): number => { let x = 0, y = 0, shelf = 0; for (const c of [...cells].sort((a, b) => b.h - a.h)) { if (x + c.w + 1 > wide) { x = 0; y += shelf; shelf = 0; } c.x = x; c.y = y; x += c.w + 1; shelf = Math.max(shelf, c.h + 1); } return y + shelf; };
  // Of a few widths, the one that wastes least
  const tries = [1, 1.15, 1.3, 1.5, 1.8, 2.2].map((q) => Math.min(LONGEST, Math.max(widest, Math.ceil(Math.sqrt(room) * q)))).map((wide) => ({ wide, high: lay(wide) })).sort((a, b) => a.wide * a.high * (a.high > LONGEST ? 9 : 1) - b.wide * b.high * (b.high > LONGEST ? 9 : 1)), best = tries[0]!;
  return { w: best.wide, h: lay(best.wide), cells };
}
export const plan = (book: Book, t: Tones, density: number, make: Make): Plan => shelve(measure(book, t, make), density);

/** Prints the frames from `from` on, `count` of them, onto the sheet. */
export function print(sheet: Ink, book: Book, t: Tones, density: number, make: Make, { cells }: Plan, from = 0, count = book.frames): void {
  const some = cells.slice(from, from + count), w = Math.max(...some.map((c) => c.w)), h = Math.max(...some.map((c) => c.h)), paint = make(w, h), shade = make(w, h), p = pen(paint), s = pen(shade), r = (book.line ?? LINE) * density;
  for (const [n, c] of some.entries()) {
    const i = from + n, k = moment(book, i), dx = -book.box[0] * density - c.left, dy = -book.box[1] * density - c.top;
    p.setTransform(1, 0, 0, 1, 0, 0); p.clearRect(0, 0, w, h);
    p.setTransform(density, 0, 0, density, dx, dy);
    p.save(); book.draw(p, k, t, i); p.restore();
    sheet.save(); sheet.beginPath(); sheet.rect(c.x, c.y, c.w, c.h); sheet.clip();
    if (book.veil) { sheet.save(); sheet.translate(c.x + dx, c.y + dy); sheet.scale(density, density); book.veil(sheet, k, t, i); sheet.restore(); }
    if (r > 0) {
      s.globalCompositeOperation = "copy"; s.drawImage(paint, 0, 0);
      s.globalCompositeOperation = "source-in"; s.fillStyle = t.ink; s.fillRect(0, 0, w, h);
      for (let j = 0; j < 12; j++) sheet.drawImage(shade, c.x + Math.cos((j / 12) * Math.PI * 2) * r, c.y + Math.sin((j / 12) * Math.PI * 2) * r);
    }
    sheet.drawImage(paint, c.x, c.y);
    sheet.restore();
  }
}
/** One frame as a picture of its own, for the gallery. */
export function single(book: Book, t: Tones, density: number, i: number, make: Make): Canvas {
  const w = Math.ceil(book.box[2] * density), h = Math.ceil(book.box[3] * density), c = make(w, h);
  print(pen(c), book, t, density, make, { w, h, cells: Array.from({ length: book.frames }, () => ({ x: 0, y: 0, w, h, left: 0, top: 0 })) }, i, 1);
  return c;
}
