import { H, Scene, W } from "./brush.ts";
import type { Mood } from "./brush.ts";
import { Town } from "./town.ts";

// What all battlefields have in common. The camera stands far back and a little above: the place itself is a strip along the
// top, and two thirds of the picture are open floor, so that fighters can stand near and far.
//
// Every battlefield is three pictures, which move against each other in the game:
//   far     the sky and what lies in the distance. It covers everything, because the ground is moved in front of it.
//   ground  the floor and what stands at its far edge. Nothing is painted above that edge but the things themselves.
//   front   a few dark things close to the viewer, in front of the fighters. They keep to three places where nobody ever
//           stands and no panel lies: the left edge (x < 160), the upper right corner (x > 1330, y < 300) and the lower
//           right corner (x > 1330, y > 730). It is painted from x = -60 to 1660 and from y = -40 to 940. In a wide window about 50 units are cut off at the top and 110 at the bottom.
// Nothing taller than a stone stands on the ground between y = 400 and y = 760.

export const TOP = 300;
export type Layers = readonly [far: Town, ground: Town, front: Town];
export function layers(seed: number, mood: Mood): Layers {
  const front = new Town(seed + 2000, mood);
  front.bleed = 0.03;
  return [new Town(seed, mood), new Town(seed + 1000, mood), front];
}

const EDGE = `V${H + 20}H-20Z`;
type Spot = readonly [x: number, y: number, size: number, beside?: number];
/** Where stones and grass may lie. Every place leaves some of these out, and moves the others a little. */
const STONES: readonly Spot[] = [[110, 440, 11, 58], [128, 704, 19, 38], [690, 408, 9], [968, 584, 13, 25], [1530, 640, 20, 34], [560, 690, 12], [1120, 812, 24], [430, 838, 25, 42], [1250, 470, 10, 22], [300, 610, 11], [760, 760, 15, 28]];
const TUFTS: readonly Spot[] = [[250, 392, 13], [40, 560, 18], [1210, 404, 13], [1574, 520, 16], [820, 842, 26], [80, 832, 28], [1420, 846, 28], [640, 448, 12], [980, 700, 18], [360, 740, 20], [1500, 420, 14]];

/** Open floor below an edge. Long flat strokes give it depth, and small stones give it scale. */
export function floor(s: Scene, edge: string, near: string, far: string, o: { streak?: string; shine?: string; stones?: string; tufts?: string } = {}): Scene {
  s.path(`${edge}${EDGE}`, s.linear([[0, far], [0.35, near], [1, s.shade(near, 0.16)]]));
  // Marks grow towards the viewer
  for (let y = TOP + 40; y < H; y += 26) {
    const k = (y - TOP) / (H - TOP);
    for (let i = 0; i < 4 - k * 2; i++) {
      const x = s.random(-60, W), l = (90 + s.random(0, 190)) * (0.5 + k), t = 2 + k * 6, d = `M${Math.round(x)} ${y}q${Math.round(l * 0.3)} ${-t.toFixed(1)} ${Math.round(l * 0.6)} 0t${Math.round(l * 0.4)} 1q${Math.round(-l * 0.3)} ${t.toFixed(1)} ${Math.round(-l * 0.6)} ${(t * 0.6).toFixed(1)}Z`;
      s.path(d, i % 3 ? o.streak ?? s.shade(near, 0.3) : o.shine ?? s.lit(near, 0.5), i % 3 ? 0.34 : 0.42);
    }
  }
  const strew = (spots: readonly Spot[], put: (x: number, y: number, size: number) => void) => {
    for (const [px, py, size, beside] of spots) {
      if (s.random() < 0.3) continue;
      const x = px + s.random(-70, 70), y = py + s.random(-14, 14), r = size * s.random(0.8, 1.2);
      put(x, y, r);
      if (beside) put(x + (s.random() < 0.5 ? -beside : beside) * 0.9, y + r * 0.6, r * 0.62);
    }
  };
  if (o.stones) strew(STONES, (x, y, r) => s.cast(x, y, r * 2.4).rock(x, y, r, o.stones!));
  if (o.tufts) strew(TUFTS, (x, y, r) => s.grass(x, y, r, o.tufts!));
  return s;
}

/** The joints of a floor of slabs or boards that run towards the viewer. */
export function slabs(s: Scene, y: number, rows: readonly number[], near: number, far: number, width: number, color: string, opacity: number): Scene {
  let d = "";
  for (let i = -14; i <= 14; i++) d += `M${800 + i * far} ${y}L${800 + i * near} ${H}`;
  for (const r of rows) d += `M-20 ${r}H1640`;
  return s.line(d, width, color, opacity);
}
/** Rings on the floor, seen from the side. */
export const rings = (s: Scene, y: number, flat: number, radii: readonly (readonly [r: number, width: number])[], color: string, opacity: number): Scene =>
  s.group(`translate(800 ${y}) scale(1 ${flat})`, () => { for (const [r, w] of radii) s.line(`M${-r} 0a${r} ${r} 0 1 0 ${r * 2} 0a${r} ${r} 0 1 0 ${-r * 2} 0Z`, w, color, opacity); });

/** Creepers that hang into the picture from above. */
export function vines(s: Scene, x1: number, x2: number, y: number, long: number, count: number, color: string): Scene {
  for (let i = 0; i < count; i++) {
    const x = x1 + ((x2 - x1) * (i + 0.5)) / count + s.random(-8, 8), l = long * s.random(0.45, 1), sway = s.random(-14, 14);
    s.line(`M${Math.round(x)} ${y}q${Math.round(sway)} ${Math.round(l * 0.5)} 0 ${Math.round(l)}`, 3.4, s.shade(color, 0.4));
    for (let j = 1; j < l / 15; j++) { const t = (j * 15) / l, side = j % 2 ? 1 : -1, px = x + 2 * t * (1 - t) * sway, py = y + l * t, r = 11 * (1.15 - t * 0.5); s.path(`M${Math.round(px)} ${Math.round(py)}q${Math.round(side * r * 0.4)} ${Math.round(-r * 0.7)} ${Math.round(side * r * 1.4)} ${Math.round(r * 0.1)}q${Math.round(-side * r * 0.5)} ${Math.round(r * 0.7)} ${Math.round(-side * r * 1.4)} ${Math.round(-r * 0.1)}Z`, j % 3 ? color : s.lit(color, 0.14)); }
  }
  return s;
}
