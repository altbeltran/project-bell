import { ImageSource, Rectangle, Texture } from "pixi.js";
import { bookOf } from "../fx/books.ts";
import type { Key, Tone } from "../fx/books.ts";
import { TONES } from "../fx/brush.ts";
import type { Book } from "../fx/brush.ts";
import { pen, plan, print } from "../fx/press.ts";
import type { Make, Plan } from "../fx/press.ts";
import type { Order, Print } from "../fx/worker.ts";

const make: Make = (w, h) => Object.assign(document.createElement("canvas"), { width: w, height: h });

/** The frames of one effect, ready to be shown. */
export interface Sheet { book: Book; density: number; source: ImageSource; frames: readonly Texture[] }

/** All effects that this fight can need. They are drawn one after the other in the background, and what is needed first comes first. */
export class Library {
  private readonly sheets = new Map<Key, Sheet>();
  private readonly prints = new Map<Key, { image: ImageBitmap | HTMLCanvasElement; plan: Plan }>();
  private readonly waiting = new Map<Key, (() => void)[]>();
  private queue: Key[];
  private worker: Worker | null = null;
  private busy: Key | null = null;
  private closed = false;

  private readonly density: number;
  private readonly send: (t: Texture) => void;

  constructor(density: number, keys: Iterable<Key>, send: (t: Texture) => void) {
    this.density = density;
    this.send = send;
    this.queue = [...new Set(keys)];
    // Without a worker that can draw, the sheets are drawn here, a few frames at a time
    if (typeof OffscreenCanvas === "undefined" || typeof Worker === "undefined") return;
    try {
      this.worker = new Worker(new URL("../fx/worker.ts", import.meta.url), { type: "module" });
      this.worker.onmessage = ({ data }: MessageEvent<Print>) => { this.busy = null; if (this.closed) data.image.close(); else { this.keep(data.key, data.image, data.plan); this.next(); } };
      this.worker.onerror = () => { this.worker?.terminate(); this.worker = null; if (this.busy) this.queue.unshift(this.busy); this.busy = null; };
    } catch { this.worker = null; }
  }

  /** Draws everything and hands it to the graphics chip, one sheet whenever `quiet` says that nobody would notice. */
  async fill(quiet: () => Promise<void>): Promise<void> {
    this.next();
    while (!this.closed && (this.queue.length || this.busy || this.prints.size)) {
      await quiet();
      if (this.closed) return;
      const [key] = this.prints.keys();
      if (key) this.open(key);
      else if (!this.worker && this.queue.length) await this.byHand(this.queue.shift()!, quiet);
    }
  }

  /** These are needed now. Resolves when all of them can be shown. */
  async hurry(keys: readonly Key[]): Promise<void> {
    const missing = keys.filter((k) => !this.sheets.has(k) && !this.prints.has(k));
    if (!missing.length || this.closed) return;
    this.queue = [...missing.filter((k) => k !== this.busy), ...this.queue.filter((k) => !missing.includes(k))];
    this.next();
    await Promise.all(missing.map((k) => new Promise<void>((done) => this.waiting.set(k, [...(this.waiting.get(k) ?? []), done]))));
  }

  get(key: Key): Sheet | null {
    if (this.prints.has(key)) this.open(key);
    return this.sheets.get(key) ?? null;
  }

  destroy() {
    this.closed = true;
    this.worker?.terminate();
    for (const list of this.waiting.values()) for (const done of list) done();
    for (const { image } of this.prints.values()) if ("close" in image) image.close();
    for (const { frames, source } of this.sheets.values()) {
      const image: object = source.resource;
      for (const t of frames) if (!t.destroyed) t.destroy();
      if (!source.destroyed) source.destroy();
      if ("close" in image) (image as ImageBitmap).close(); else Object.assign(image, { width: 0, height: 0 });
    }
    this.sheets.clear(); this.prints.clear();
  }

  private next() {
    if (this.busy || !this.worker || this.closed) return;
    this.busy = this.queue.shift() ?? null;
    if (this.busy) this.worker.postMessage({ key: this.busy, density: this.density } satisfies Order);
  }
  private keep(key: Key, image: ImageBitmap | HTMLCanvasElement, plan: Plan) {
    this.prints.set(key, { image, plan });
    for (const done of this.waiting.get(key) ?? []) done();
    this.waiting.delete(key);
  }
  private async byHand(key: Key, quiet: () => Promise<void>) {
    const book = bookOf(key), tones = TONES[key.split("/")[0] as Tone], all = plan(book, tones, this.density, make), sheet = make(all.w, all.h) as HTMLCanvasElement;
    for (let i = 0; i < book.frames && !this.closed; i += 2) { print(pen(sheet), book, tones, this.density, make, all, i, 2); await quiet(); }
    if (!this.closed) this.keep(key, sheet, all);
  }
  /** Cuts a sheet into its frames. */
  private open(key: Key) {
    const { image, plan: { cells } } = this.prints.get(key)!, book = bookOf(key), whole = new Rectangle(0, 0, book.box[2] * this.density, book.box[3] * this.density);
    // The colours have been multiplied with their transparency already, both by the canvas and by the picture made from it
    const source = new ImageSource({ resource: image, alphaMode: "getContext" in image ? "premultiply-alpha-on-upload" : "premultiplied-alpha" });
    this.prints.delete(key);
    this.sheets.set(key, { book, density: this.density, source, frames: cells.map((c) => new Texture({ source, frame: new Rectangle(c.x, c.y, c.w, c.h), orig: whole, trim: new Rectangle(c.left, c.top, c.w, c.h) })) });
    this.send(this.sheets.get(key)!.frames[0]!);
  }
}
