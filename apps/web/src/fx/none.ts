import { TAU, crescent, dice, drops, fill, inside, mix, out, part, polar, star, stroke, taper, times, tongue } from "./brush.ts";
import type { Book } from "./brush.ts";
import { cloud } from "./stone.ts";

// Blows without an element, and what every blow leaves behind.

export const none: Record<"burst" | "cut" | "dust" | "clash" | "orb" | "aura", Book> = {
  /** A comic-book flash. It stands behind whoever is struck, so that nobody misses how they take it. */
  burst: {
    box: [-190, -170, 360, 345], frames: 6, fps: 15, line: 4,
    draw(c, k, t, i) {
      const size = [0.62, 1, 0.92, 0.7, 0.4, 0][i]!, open = part(k, 0.35, 0.85), roll = dice(5);
      if (size > 0) for (const [q, color] of [[1, t.deep], [0.8, t.base], [0.58, t.light], [0.36, t.core]] as const) fill(c, color, star(12, 150 * size * q, 0.46, dice(5 + (i > 1 ? 1 : 0)), 0, 0, 0.2));
      for (let j = 0; j < 10; j++) { const a = (j / 10) * TAU + roll(-0.2, 0.2), near = mix(96, 150, out(open)), far = mix(150, 184, out(k)) * roll(0.85, 1); if (i > 0 && far - near > 6) fill(c, t.light, stroke([polar(a, near), polar(a, far)], taper(9 * (1 - k * 0.6)))); }
    },
  },
  cut: {
    box: [-130, -190, 280, 350], frames: 5, fps: 18,
    draw(c, k, t) {
      const head = mix(-1.0, 1.35, out(part(k, 0, 0.45))), end = mix(-2.15, 0.7, part(k, 0.3, 1) ** 1.3), thin = 1 - 0.75 * part(k, 0.6, 1), arc = (w: number, r: number) => crescent(r, w * thin, end, head, -40, 0, undefined, 0.62);
      fill(c, t.base, arc(66, 150)); inside(c, () => { fill(c, t.light, arc(46, 146)); fill(c, t.core, arc(28, 142)); });
    },
  },
  /** Kicked up to both sides from under somebody's feet. */
  dust: {
    box: [-140, -55, 300, 100], frames: 8, fps: 15, line: 3,
    draw(c, k) {
      const far = out(k), swell = Math.sin(Math.PI * Math.min(1, k * 0.72 + 0.26));
      const plume = ([[0.3, 4, 24], [0.62, 0, 30], [0.92, -12, 21], [1.08, 8, 13], [0.74, -30, 15]] as const).flatMap(([x, y, r], i) => [-1, 1].map((s) => ({ x: s * (18 + x * 118 * far * (s > 0 ? 1 : 0.88)), y: 8 + (y - (i === 4 ? 14 : 4)) * far, r: r * swell * (s > 0 ? 1 : 0.86) })));
      cloud(c, plume, part(k, 0.3, 0.98), { deep: "#d8bd8f", base: "#eedcb4", light: "#fbf0d4" });
    },
  },
  /** Steel on steel, or a blow that a shield takes. */
  clash: {
    box: [-125, -125, 250, 240], frames: 5, fps: 18, line: 3.4,
    draw(c, k, _t, i) {
      const size = [0.8, 1, 0.66, 0.34, 0][i]!, roll = dice(15);
      if (size > 0) { fill(c, "#7fc4f2", star(8, 112 * size, 0.24, dice(16), 0, 0, 0.4)); fill(c, "#ffffff", star(8, 80 * size, 0.24, dice(16), 0, 0, 0.4)); }
      drops(c, "#ffe27a", times(10, () => { const [x, y] = polar(roll(0, TAU), 118 * out(k) * roll(0.4, 1)); return [x, y + 40 * k * k, 6 * (1 - k)] as const; }));
    },
  },
  /** Strength without an element, thrown. */
  orb: {
    box: [-105, -45, 170, 90], frames: 4, fps: 15, loop: true,
    draw(c, k, t) {
      const beat = (j: number) => Math.sin(k * TAU + j * 2.1);
      for (const [q, color] of [[1, t.base], [0.7, t.light], [0.4, t.core]] as const) { const p = new Path2D(); p.arc(18, 0, 36 * q, 0, TAU); fill(c, color, p); for (let j = 0; j < 3; j++) fill(c, color, stroke([[18, (j - 1) * 18 * q], [-34, (j - 1) * 20 * q + 5 * beat(j)], [-94, (j - 1) * 15 + 8 * beat(j + 1)]], (z) => 24 * q * (1 - z))); }
    },
  },
  /** Chakra that gathers: it burns around somebody and leaves their middle clear. */
  aura: {
    box: [-135, -310, 270, 340], frames: 6, fps: 12, loop: true,
    draw(c, k) {
      const beat = (j: number) => Math.sin(k * TAU + j * 1.8);
      for (const [q, color] of [[1, "#1f8fd6"], [0.72, "#5cc8f5"], [0.4, "#e2f8ff"]] as const) for (let j = 0; j < 9; j++) {
        const x = (j - 4) * 25, side = Math.abs(j - 4) / 4, h = mix(74, 292, side ** 1.5) * (0.88 + 0.12 * beat(j)), lean = -Math.sign(x) * mix(0, 44, side) + 9 * beat(j + 2);
        fill(c, color, tongue(x, 4 + 13 * Math.sqrt(1 - (x / 116) ** 2), 40 * q, h * mix(0.55, 1, q), lean));
      }
      for (let j = 0; j < 8; j++) { const q = (k + j / 8) % 1, s = j % 2 ? 1 : -1; drops(c, "#e2f8ff", [[s * (54 + ((j * 23) % 60)), -30 - q * 280, 7 * Math.sin(Math.PI * q)]]); }
    },
  },
};
