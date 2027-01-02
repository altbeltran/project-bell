import { TAU, blob, dice, fill, hole, inside, into, mix, out, part, polar, rock, shard, times } from "./brush.ts";
import type { Book, Ink, P, Tones } from "./brush.ts";

// Earth: slow to start and heavy to land. Slabs with a lit side and a dark one, and dust that stays longest.

const DUST = { deep: "#c9ab7d", base: "#e6d0a4", light: "#f8ebcb" };
/** Dust in round clouds. It thins out from below and from behind, until only the lit edges are left. */
export function cloud(c: Ink, list: readonly { x: number; y: number; r: number }[], gone = 0, tones = DUST) {
  const all = (q: number, up: number) => { const p = new Path2D(); for (const { x, y, r } of list) if (r * q > 1) { p.moveTo(x + r * q, y - up * r); p.arc(x, y - up * r, r * q, 0, TAU); } return p; };
  fill(c, tones.deep, all(1, 0)); fill(c, tones.base, all(0.84, 0.12)); fill(c, tones.light, all(0.5, 0.3));
  if (gone > 0) for (const [i, { x, y, r }] of list.entries()) { const s = i % 2 ? 1 : -1, off = r * mix(1.25, 0.1, gone); hole(c, blob(times(7, (j) => polar((j / 7) * TAU + i, r * mix(0.5, 1.4, gone) * (j % 2 ? 0.9 : 1), x + s * off * 0.55, y + off)))); }
}
/** A slab that stands in the ground, leaning by `lean`. */
function slab(c: Ink, t: Tones, x: number, y: number, w: number, h: number, lean: number) {
  if (h < 5) return;
  const tip: P = [x + lean, y - h], l: P = [x - w * 0.5, y], r: P = [x + w * 0.5, y], sl: P = [x - w * 0.36 + lean * 0.62, y - h * 0.66], sr: P = [x + w * 0.34 + lean * 0.7, y - h * 0.72], m: P = [x + w * 0.06 + lean * 0.6, y - h * 0.58];
  fill(c, t.base, shard([l, sl, tip, sr, r])); fill(c, t.light, shard([sl, tip, m, [x - w * 0.12, y], l])); fill(c, t.deep, shard([tip, sr, r, [x + w * 0.1, y], m]));
  inside(c, () => fill(c, t.core, shard([sl, tip, [tip[0] - w * 0.02, tip[1] + h * 0.14], [sl[0] + w * 0.1, sl[1] + h * 0.05]])));
}

export const stone: Record<"burst" | "rise" | "sweep" | "orb" | "cling" | "cut", Book> = {
  burst: {
    box: [-185, -150, 350, 380], frames: 9, fps: 15,
    draw(c, k, t, i) {
      const roll = dice(310), far = out(k);
      if (i === 0) { for (const [q, color] of [[1, t.light], [0.62, t.core]] as const) fill(c, color, shard(times(18, (j) => polar((j / 18) * TAU, (j % 2 ? 52 : 118) * q * (0.8 + 0.3 * ((j * 7) % 3) / 2))))); return; }
      cloud(c, times(9, (j) => { const a = (j / 9) * TAU, [x, y] = polar(a, 96 * far * roll(0.75, 1.1)); return { x, y: y - 10 * k, r: roll(40, 58) * (0.6 + far * 0.55) * (1 - part(k, 0.6, 1) * 0.6) }; }), part(k, 0.32, 0.95));
      for (let j = 0; j < 14; j++) { const a = (j / 14) * TAU + roll(-0.2, 0.2), d = roll(110, 190) * far, r = roll(9, 24) * (1 - part(k, 0.66, 1)); rock(c, t, Math.cos(a) * d, Math.sin(a) * d * 0.92 + 130 * k * k - 20 * k, r, roll(-3, 3) * k * 3, 320 + j); }
    },
  },
  rise: {
    box: [-185, -255, 380, 305], frames: 10, fps: 15,
    draw(c, k, t) {
      const down = into(part(k, 0.62, 1));
      const list = [[-104, 46, 92, -40], [106, 50, 104, 44], [-62, 58, 158, -26], [66, 60, 170, 30], [-22, 54, 206, -10], [26, 70, 246, 8], [-78, 40, 66, -26], [86, 42, 72, 26], [4, 58, 118, -2]] as const;
      cloud(c, times(8, (j) => ({ x: (j - 3.5) * 36 * (0.7 + 0.5 * out(k)), y: 14 - (j % 2) * 12 - 16 * out(k), r: (22 + (j % 3) * 8) * (0.5 + 0.7 * out(k)) * (1 - part(k, 0.8, 1) * 0.4) })), part(k, 0.45, 1));
      list.forEach(([x, w, h, lean], j) => { const up = part(k, 0.02 + (Math.abs(x) / 106) * 0.13, 0.2 + (Math.abs(x) / 106) * 0.13), tall = h * (up >= 1 ? 1 : 1.1 * out(up)) * (1 - down * (0.7 + (j % 3) * 0.15)); slab(c, t, x, 22, w * (1 - down * 0.3), tall, lean * (tall / h)); });
      const roll = dice(340); for (let j = 0; j < 11; j++) { const x = roll(-130, 130), v = roll(110, 260); rock(c, t, x * (0.6 + 0.6 * k), Math.min(20, 10 - v * out(k * 1.4) + 330 * k * k), roll(6, 14) * (1 - part(k, 0.75, 1)), k * 8 * roll(-1, 1), 350 + j); }
    },
  },
  sweep: {
    box: [-230, -125, 465, 190], frames: 6, fps: 15, loop: true,
    draw(c, k, t) {
      // The ground breaks open further and further ahead: every slab is one step behind the next
      cloud(c, times(9, (j) => ({ x: -190 + j * 34 - 20 * k, y: 12 - 7 * Math.sin(k * TAU + j), r: 16 + j * 2.4 })));
      for (let j = 6; j >= 0; j--) { const q = (j + k) / 7, x = mix(168, -190, q), h = 168 * Math.sin(Math.PI * Math.min(1, (1 - q) * 0.25 + (1 - q) ** 0.6 * 0.42 + 0.06)) * (1 - q * 0.45); slab(c, t, x, 26, 74 - q * 22, h, 46 * (1 - q)); }
      cloud(c, times(5, (j) => ({ x: 104 + j * 24, y: 18 - 9 * Math.sin(k * TAU + j * 2), r: 20 + (j % 2) * 9 })), 0);
      const roll = dice(370); for (let j = 0; j < 9; j++) { const q = (k + j / 9) % 1, x = mix(150, 20, roll()), v = roll(0.6, 1); rock(c, t, x - 90 * q, Math.min(20, -40 - 230 * v * q + 250 * q * q), roll(7, 13) * (1 - q * 0.5), q * 6, 380 + j); }
    },
  },
  orb: {
    box: [-125, -55, 205, 115], frames: 6, fps: 15, loop: true,
    draw(c, k, t) {
      cloud(c, times(4, (j) => ({ x: -34 - j * 22 - 6 * Math.sin(k * TAU + j), y: (j % 2 ? 9 : -9) * (1 + 0.4 * Math.sin(k * TAU + j * 2)), r: 24 - j * 4.4 })), 0);
      rock(c, t, 22, 0, 45, (Math.floor(k * 6) / 6) * TAU, 390);
      for (let j = 0; j < 3; j++) rock(c, t, -40 - j * 24, (j - 1) * 34, 8 - j, k * 9 + j, 392 + j);
    },
  },
  cling: {
    box: [-125, -265, 250, 315], frames: 8, fps: 12, loop: true,
    draw(c, k, t) {
      cloud(c, times(7, (j) => ({ x: (j - 3) * 34, y: 12 - 5 * Math.sin(k * TAU + j * 2), r: 15 + (j % 3) * 5 })));
      // Stones that the ground has let go of
      times(9, (j) => { const s = j % 2 ? 1 : -1, y = -30 - j * 26 + 10 * Math.sin(k * TAU + j * 1.3); return [s * (74 + 24 * Math.sin(j * 2.1)), y, 9 + ((j * 5) % 4) * 4, j] as const; }).forEach(([x, y, r, j]) => rock(c, t, x, y, r, 0.4 * Math.sin(k * TAU + j) + j, 400 + j));
    },
  },
  cut: {
    box: [-140, -230, 330, 485], frames: 6, fps: 18,
    draw(c, k, t) {
      const head = mix(-1.15, 1.3, out(part(k, 0, 0.45))), end = mix(-2.15, 0.62, part(k, 0.3, 1) ** 1.3), thin = 1 - 0.75 * part(k, 0.6, 1), n = 8;
      // Chiselled: a row of splinters, each with its own light
      for (let j = 0; j < n; j++) {
        const q0 = j / n, q1 = (j + 1) / n, a = mix(end, head, q0), b = mix(end, head, q1), w = (q: number) => 78 * thin * Math.sin(Math.PI * q ** 1.2) ** 0.8, roll = dice(420 + j);
        const A = polar(a, 158 + w(q0) * 0.5, -40, 0), B = polar(mix(a, b, 0.6), 164 + w(q1) * 0.5 + roll(8, 30) * Math.sin(Math.PI * q1), -40, 0), C = polar(b, 156 + w(q1) * 0.45, -40, 0), D = polar(b, 156 - w(q1) * 0.45, -40, 0), E = polar(a, 156 - w(q0) * 0.45, -40, 0), M = polar(mix(a, b, 0.5), 152, -40, 0);
        fill(c, t.base, shard([A, B, C, D, E])); fill(c, j % 2 ? t.light : t.core, shard([A, B, M, E])); fill(c, t.deep, shard([M, C, D]));
      }
      const roll = dice(440); for (let j = 0; j < 9; j++) { const a = roll(-1.5, 1.2), [x, y] = polar(a, 172 + 56 * out(k) * roll(0.3, 1), -40, 0); rock(c, t, x, y + 60 * k * k, roll(5, 12) * (1 - k * 0.8), k * 5, 450 + j); }
    },
  },
};
