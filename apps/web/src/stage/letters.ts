import { RESONANCES, STATUS_NAMES } from "@bell/content";
import { Container, Rectangle, Sprite, Texture } from "pixi.js";
import { INK } from "./effects.ts";
import { textureOf } from "./surface.ts";

// Numbers and words over the fighters. Every letter is drawn once, before the first blow, and words are put together from
// them. Painting a new picture for each word took longer than two frames on a phone, in the middle of a blow.

const FONT = "'Potta One'", SMALL = 46, LARGE = 92, NUMBERS = "0123456789!";
/** One strip of letters: a row of large ones, or two of small ones. Browsers draw a strip when it goes to the graphics chip, and all letters in one picture would make everything stand still for too long. */
const WIDE = 1024, HIGH = 172;
/** What is usually written over a fighter. Any other letter is added when it is first needed. */
const WORDS = ["Dodged! Miss Shield broken Turn delayed Preparing: Poise broken! Attack stopped +-chakra blocked (0123456789) Strong Weak element", ...Object.values(STATUS_NAMES), ...Object.values(RESONANCES).map((r) => r.name)];
/** Outline and light reach so far beyond the letter, in parts of its size. */
const LINE = 0.22, SHINE = 0.35;

type Coat = "fill" | "line" | "shine";
interface Glyph { texture: Texture; left: number; top: number }
interface Strip { pen: CanvasRenderingContext2D; texture: Texture }
interface Place { strip: Strip; c: string; size: number; coat: Coat; x: number; y: number; w: number; h: number; pad: number }
const lettersOf = (words: readonly string[]) => [...new Set(words.join("").replaceAll(" ", ""))];

export class Letters {
  private readonly strips: Strip[] = [];
  private readonly glyphs = new Map<string, Glyph>();
  private readonly big: ReadonlySet<string>;
  private readonly at = { x: 0, y: 0, row: 0 };

  /** `titles` are written large, and so are numbers. */
  constructor(titles: readonly string[]) {
    this.big = new Set(lettersOf([NUMBERS, ...titles]));
    // Numbers first: they are needed first
    for (const coat of ["line", "fill"] as const) for (const c of this.big) this.draw(this.place(c, LARGE, coat));
    for (const coat of ["line", "fill", "shine"] as const) for (const c of lettersOf(WORDS)) this.draw(this.place(c, SMALL, coat));
  }

  /** To be handed to the graphics chip one after another. A word that is needed sooner brings its own along. */
  get textures(): Texture[] { return this.strips.map((s) => s.texture); }

  private strip(): Strip {
    // Kept in ordinary memory: a picture on the graphics chip would first have to be fetched back from there
    const canvas = document.createElement("canvas"); canvas.width = WIDE; canvas.height = HIGH;
    const pen = canvas.getContext("2d", { willReadFrequently: true })!, strip = { pen, texture: textureOf(canvas) };
    pen.lineJoin = "round";
    this.strips.push(strip);
    Object.assign(this.at, { x: 0, y: 0, row: 0 });
    return strip;
  }

  private get pen(): CanvasRenderingContext2D { return (this.strips.at(-1) ?? this.strip()).pen; }

  private place(c: string, size: number, coat: Coat): Place {
    this.pen.font = `${size}px ${FONT}`;
    const { at } = this, pad = Math.ceil(size * (coat === "shine" ? SHINE : LINE) * 0.5) + 3, w = Math.ceil(this.pen.measureText(c).width) + pad * 2, h = Math.ceil(size * 1.24) + pad * 2;
    if (at.x + w > WIDE) { at.x = 0; at.y += at.row; at.row = 0; }
    if (at.y + h > HIGH) this.strip();
    const p = { strip: this.strips.at(-1)!, c, size, coat, x: at.x, y: at.y, w, h, pad };
    at.x += w; at.row = Math.max(at.row, h);
    return p;
  }

  private draw({ strip: { pen, texture }, c, size, coat, x, y, w, h, pad }: Place): Glyph {
    const top = pad + size * 0.96;
    pen.font = `${size}px ${FONT}`;
    if (coat === "fill") { pen.fillStyle = "#ffffff"; pen.fillText(c, x + pad, y + top); }
    else {
      pen.strokeStyle = coat === "line" ? `#${INK.toString(16).padStart(6, "0")}` : "rgb(255 243 214 / 0.88)";
      pen.lineWidth = size * (coat === "line" ? LINE : SHINE);
      pen.strokeText(c, x + pad, y + top);
    }
    const glyph = { texture: new Texture({ source: texture.source, frame: new Rectangle(x, y, w, h) }), left: pad, top };
    this.glyphs.set(`${size}${coat}${c}`, glyph);
    return glyph;
  }

  private glyph(c: string, size: number, coat: Coat): Glyph {
    const known = this.glyphs.get(`${size}${coat}${c}`); if (known) return known;
    const p = this.place(c, size, coat), glyph = this.draw(p);
    p.strip.texture.source.update();
    return glyph;
  }

  /** A line of text around its own middle. `shining` puts light behind it, for words that warn. */
  write(text: string, size: number, color: number, shining = false): { view: Container; width: number } {
    const view = new Container(), from = !shining && [...text].every((c) => c === " " || this.big.has(c)) ? LARGE : SMALL, k = size / from;
    const wide = (words: string) => { this.pen.font = `${from}px ${FONT}`; return this.pen.measureText(words).width * k; }, width = wide(text), starts = [...text].map((_, i) => wide(text.slice(0, i)));
    // All outlines lie under all letters, or each letter would cut into the one before
    for (const coat of shining ? (["shine", "line", "fill"] as const) : (["line", "fill"] as const)) for (const [i, c] of [...text].entries()) {
      if (c === " ") continue;
      const glyph = this.glyph(c, from, coat), s = new Sprite(glyph.texture);
      s.scale.set(k);
      s.position.set(starts[i]! - width / 2 - glyph.left * k, size * 0.36 - glyph.top * k);
      if (coat === "fill") s.tint = color;
      view.addChild(s);
    }
    return { view, width };
  }

  destroy(): void { for (const g of this.glyphs.values()) g.texture.destroy(); for (const s of this.strips) s.texture.destroy(true); }
}
