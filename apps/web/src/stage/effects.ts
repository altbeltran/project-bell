import type { Graphics } from "pixi.js";
import type { Element } from "@bell/engine";

// Small things that are drawn anew all the time, because they follow somebody or fill the picture: lines of speed,
// shields, and pieces that fly off. Everything that looks like an element is drawn as film, in `src/fx`.

/** For lights, rings and words. The tones of the drawn effects are in `fx/brush.ts`. */
export const COLOR: Record<Element, number> = { ember: 0xff6a2a, thorn: 0x4fd08a, stone: 0xc99a5c, storm: 0x9a7bff, tide: 0x2fb4ea };
export const INK = 0x2b1628, WHITE = 0xfffaf0;

/** `k` runs from 0 to 1. */
export type Paint = (g: Graphics, k: number) => void;
export interface Spot {
  x: number;
  y: number;
  /** The ground under this place. */
  feet: number;
  /** Stage scale, so that effects fit the figures. */
  s: number;
}

const rand = (a: number, b: number) => a + Math.random() * (b - a);
const many = <T>(n: number, make: (i: number) => T): T[] => Array.from({ length: n }, (_, i) => make(i));
/** Lines of speed behind somebody who closes the distance in one step. */
export function rush(from: Spot, to: Spot, color: number): Paint {
  const lines = many(8, () => ({ y: rand(-95, 80), a: rand(0, 0.3), w: rand(2, 6) }));
  return (g, k) => {
    for (const l of lines) {
      const head = Math.min(1, k * 1.7 + l.a), tail = Math.max(0, k * 1.5 - 0.35 + l.a * 0.5), y = from.y + l.y * from.s, fall = to.feet - from.feet;
      if (tail < head) g.moveTo(from.x + (to.x - from.x) * tail, y + fall * tail).lineTo(from.x + (to.x - from.x) * head, y + fall * head).stroke({ width: l.w * (1 - k) + 0.5, color: l.w > 4 ? color : WHITE, alpha: 0.75 * (1 - k), cap: "round" });
    }
  };
}

/**
 * What a shield looks like while it holds: rocks for those who command Earth, paper wards for everybody else.
 */
export function ward(g: Graphics, at: Spot, tall: number, time: number, element: Element | null) {
  const rx = 74 * at.s, stone = element === "stone", n = stone ? 6 : 7;
  g.ellipse(at.x, at.y, rx, tall * 0.6).fill({ color: element ? COLOR[element] : 0x9fd4ff, alpha: 0.13 }).stroke({ width: 3, color: WHITE, alpha: 0.6 + Math.sin(time * 3) * 0.2 });
  for (let i = 0; i < n; i++) {
    const a = time * 1.3 + (i / n) * Math.PI * 2, x = at.x + Math.cos(a) * rx * 1.05, y = at.y + Math.sin(a) * tall * 0.13 + Math.sin(time * 2 + i * 2) * 5 * at.s, near = 0.75 + 0.25 * Math.sin(a), w = 9 * at.s * near * (0.35 + 0.65 * Math.abs(Math.sin(a))), h = 17 * at.s * near;
    if (stone) {
      const r = 14 * at.s * near;
      g.poly([x - r, y + r * 0.3, x - r * 0.5, y - r * 0.9, x + r * 0.5, y - r, x + r, y - r * 0.1, x + r * 0.5, y + r * 0.9, x - r * 0.5, y + r * 0.8]).fill(0xb08a58).stroke({ width: 2.5 * at.s, color: INK, join: "round" }).poly([x - r * 0.4, y - r * 0.7, x + r * 0.4, y - r * 0.8, x + r * 0.7, y - r * 0.1, x, y - r * 0.2]).fill({ color: 0xf0d8a8, alpha: 0.8 });
    } else g.poly([x - w * 0.8, y - h * 1.2, x + w * 0.8, y - h * 1.2, x + w * 0.8, y + h * 1.2, x - w * 0.8, y + h * 1.2]).fill(0xffd75e).stroke({ width: 2.5 * at.s, color: INK, join: "round" })
      // The bell of the village, and a line of writing under it
      .poly([x - w * 0.5, y - h * 0.2, x - w * 0.34, y - h * 0.7, x, y - h * 0.9, x + w * 0.34, y - h * 0.7, x + w * 0.5, y - h * 0.2]).fill(0xc2321f).moveTo(x, y + h * 0.1).lineTo(x, y + h * 0.95).moveTo(x - w * 0.45, y + h * 0.3).lineTo(x + w * 0.45, y + h * 0.3).moveTo(x - w * 0.4, y + h * 0.65).lineTo(x + w * 0.4, y + h * 0.65).stroke({ width: 1.8 * at.s, color: 0xc2321f });
  }
}

/** Lines that rush towards the point of a blow from every edge of the picture, as in a printed comic. Drawn once, around (0, 0): it grows and fades by itself. */
export function focus(g: Graphics, w: number, h: number): Graphics {
  const far = Math.hypot(w, h), n = 64;
  for (const light of [false, true]) {
    for (let i = 0; i < n; i++) {
      if ((i % 4 === 0) !== light) continue;
      const a = (i / n) * Math.PI * 2 + rand(-0.04, 0.04), wide = rand(0.006, 0.03), near = h * rand(0.34, 0.62), p = (a: number, q: number): [number, number] => [Math.cos(a) * q * 1.25, Math.sin(a) * q];
      g.poly([...p(a, near), ...p(a - wide, far), ...p(a + wide, far)]);
    }
    g.fill({ color: light ? WHITE : INK, alpha: light ? 0.5 : 0.62 });
  }
  return g;
}

/** The small pieces that fly off when an element strikes. White, so that a tint gives them their colour. */
export type Shape = "dot" | "flame" | "drop" | "bolt" | "rock" | "leaf";
export const SHAPES: Record<Shape, (g: Graphics) => Graphics> = {
  dot: (g) => g.circle(8, 8, 8).fill(0xffffff),
  flame: (g) => g.moveTo(12, 2).quadraticCurveTo(24, 14, 20, 24).quadraticCurveTo(12, 34, 4, 24).quadraticCurveTo(1, 16, 12, 2).fill(0xffffff).stroke({ width: 3, color: INK, join: "round" }),
  drop: (g) => g.moveTo(10, 2).quadraticCurveTo(20, 16, 18, 22).quadraticCurveTo(10, 32, 2, 22).quadraticCurveTo(0, 16, 10, 2).fill(0xffffff).stroke({ width: 3, color: INK, join: "round" }),
  bolt: (g) => g.poly([14, 2, 3, 18, 11, 18, 6, 34, 22, 13, 13, 13, 19, 2]).fill(0xffffff).stroke({ width: 3, color: INK, join: "round" }),
  rock: (g) => g.poly([3, 14, 8, 3, 21, 2, 28, 12, 22, 24, 8, 23]).fill(0xffffff).stroke({ width: 3, color: INK, join: "round" }),
  leaf: (g) => g.moveTo(2, 12).quadraticCurveTo(14, -4, 32, 12).quadraticCurveTo(16, 24, 2, 12).fill(0xffffff).stroke({ width: 3, color: INK, join: "round" }),
};
export const DEBRIS: Record<Element, Shape> = { ember: "flame", tide: "drop", storm: "bolt", stone: "rock", thorn: "leaf" };
