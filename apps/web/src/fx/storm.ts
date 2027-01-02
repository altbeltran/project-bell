import { TAU, bolt, dice, drops, fill, inside, mix, out, part, polar, shard, star, times } from "./brush.ts";
import type { Book, Ink, P, Tones } from "./brush.ts";

// Lightning: there at once, gone at once, and different in every frame. Only hard corners.

/** One bolt in three tones, with a few branches. */
function strike(c: Ink, t: Tones, from: P, to: P, w: number, seed: number, wild = 0.15, corners = 7, branches = 2) {
  const all = [[1, t.deep], [0.6, t.base], [0.3, t.core]] as const;
  const { at } = bolt(from, to, w, dice(seed), wild, corners), l = Math.hypot(to[0] - from[0], to[1] - from[1]), a = Math.atan2(to[1] - from[1], to[0] - from[0]);
  const roll = dice(seed + 5), limbs = times(branches, (i) => { const p = at[1 + Math.floor(roll(0, corners - 2))]!; return [p, polar(a + (i % 2 ? 1 : -1) * roll(0.4, 0.9), l * roll(0.2, 0.36), p[0], p[1])] as const; });
  for (const [q, color] of all) { for (const [i, [p, e]] of limbs.entries()) fill(c, color, bolt(p, e, w * 0.62 * q, dice(seed + 20 + i), 0.2, 4).path); fill(c, color, bolt(from, to, w * q, dice(seed), wild, corners).path); }
}

export const storm: Record<"burst" | "rise" | "sweep" | "orb" | "cling" | "cut", Book> = {
  burst: {
    box: [-185, -185, 360, 375], frames: 7, fps: 15, line: 4,
    draw(c, k, t, i) {
      const flash = [1, 0.86, 0.72, 0.6, 0.42, 0.26, 0][i]!;
      const arms = i === 0 ? 0 : [0, 9, 8, 9, 6, 5, 4][i]!;
      for (let j = 0; j < arms; j++) { const a = (j / arms) * TAU + i * 0.7, r = dice(60 + i * 11 + j), near = part(k, 0.45, 1) * 110; strike(c, t, polar(a, near), polar(a + r(-0.2, 0.2), mix(120, 186, out(k)) * r(0.75, 1.05)), 30 * (1 - k * 0.62), 70 + i * 13 + j, 0.15, 5, 1); }
      if (flash > 0) for (const [q, color] of [[1, t.deep], [0.8, t.light], [0.5, t.core]] as const) fill(c, color, star(11, 128 * flash * q, 0.36, dice(61 + i), 0, 0, i * 0.5));
    },
  },
  rise: {
    box: [-135, -430, 275, 485], frames: 8, fps: 15, line: 4,
    draw(c, k, t, i) {
      // A thin one feels its way down, then the sky follows twice
      const w = [12, 62, 40, 70, 34, 20, 12, 6][i]!, top: P = [[30, -40, -36, 24, 24, -20, 10, 10][i]!, -415];
      if (i !== 7) strike(c, t, top, [0, 6], w, 90 + (i < 3 ? 0 : i), 0.1, 8, i === 1 || i === 3 ? 4 : 2);
      if (i === 1 || i === 3) strike(c, t, [-top[0] * 2.4, -415], [(i - 2) * 40, 6], 24, 120 + i, 0.12, 7, 1);
      const g = [0.3, 1, 0.8, 1.1, 0.7, 0.45, 0.25, 0.12][i]!;
      for (const [q, color] of [[1, t.deep], [0.78, t.light], [0.5, t.core]] as const) fill(c, color, star(13, 132 * g * q, 0.4, dice(95 + i), 0, 8, i, 0.27));
      for (let j = 0; j < (i > 1 ? 5 : 0); j++) { const a = -Math.PI * ((j + 0.5) / 5); strike(c, t, polar(a, 40, 0, 6), polar(a, 60 + 70 * out(k), 0, 6), 13 * (1 - k * 0.7), 130 + i * 7 + j, 0.24, 4, 0); }
    },
  },
  sweep: {
    box: [-215, -160, 460, 265], frames: 5, fps: 15, loop: true, line: 4,
    draw(c, k, t, i) {
      for (let j = 0; j < 3; j++) strike(c, t, [-205, 14 - j * 12], [170 - j * 22, 6 - j * 16], 30 - j * 6, 150 + i * 9 + j, 0.07, 10, 3);
      for (let j = 0; j < 4; j++) { const x = -120 + j * 84 + ((i * 37) % 40), r = dice(170 + i * 5 + j); strike(c, t, [x, 6], [Math.min(200, x + r(-10, 50)), -r(60, 150)], 22, 180 + i * 7 + j, 0.18, 5, 1); }
      for (const [q, color] of [[1, t.deep], [0.76, t.light], [0.46, t.core]] as const) fill(c, color, star(9, 78 * q, 0.38, dice(190 + i), 158, -34, i));
      void k;
    },
  },
  orb: {
    box: [-125, -70, 220, 145], frames: 4, fps: 18, loop: true, line: 4,
    draw(c, k, t, i) {
      for (let j = 0; j < 3; j++) strike(c, t, [0, (j - 1) * 16], [-112, (j - 1) * 34 + ((i * 13) % 17) - 8], 20, 200 + i * 5 + j, 0.16, 5, 0);
      for (const [q, color] of [[1, t.deep], [0.8, t.base], [0.6, t.light], [0.38, t.core]] as const) fill(c, color, star(10, 62 * q, 0.52, dice(210 + i), 18, 0, i * 0.8 + k));
    },
  },
  cling: {
    box: [-130, -275, 260, 315], frames: 6, fps: 12, loop: true, line: 3.4,
    draw(c, _k, t, i) {
      for (let j = 0; j < 3; j++) { const r = dice(230 + i * 7 + j), s = (i + j) % 2 ? 1 : -1, y = -10 - j * 62 + r(-14, 14), x = s * r(58, 74); strike(c, t, [x, y], [x + s * r(4, 34), y - r(92, 132)], 22, 240 + i * 11 + j, 0.17, 5, 1); }
      for (let j = 0; j < 3; j++) { const r = dice(260 + i * 5 + j), a = r(0.1, 3); strike(c, t, [Math.cos(a) * 34, 6 + Math.sin(a) * 9], [Math.cos(a) * 122, 6 + Math.sin(a) * 14], 18, 270 + i * 3 + j, 0.2, 4, 0); }
    },
  },
  cut: {
    box: [-130, -250, 335, 455], frames: 6, fps: 18, line: 4,
    draw(c, k, t, i) {
      const head = mix(-1.15, 1.3, out(part(k, 0, 0.45))), end = mix(-2.15, 0.62, part(k, 0.3, 1) ** 1.3), thin = 1 - 0.75 * part(k, 0.6, 1);
      // The edge is broken, as if the blade had torn the air
      const arc = (r: number, w: number, jag: number): Path2D => { const n = 11, at = (j: number, s: number) => { const q = j / n, roll = dice(280 + i * 3 + j); return polar(mix(end, head, q), r + s * w * thin * 0.5 * Math.sin(Math.PI * q) + (s > 0 ? (j % 2 ? 1 : -0.4) * thin * jag * Math.sin(Math.PI * q) * roll(0.6, 1.2) : 0), -40, 0); }; return shard([...times(n + 1, (j) => at(j, 1)), ...times(n + 1, (j) => at(n - j, -1))]); };
      fill(c, t.deep, arc(148, 64, 34)); fill(c, t.base, arc(144, 44, 24)); inside(c, () => { fill(c, t.light, arc(138, 26, 12)); fill(c, t.core, arc(132, 14, 4)); });
      for (let j = 0; j < 3; j++) { const a = mix(end, head, 0.3 + j * 0.22); if (head - end > 0.6) strike(c, t, polar(a, 172, -40, 0), polar(a + 0.12, 238, -40, 0), 16 * (1 - k), 300 + i * 5 + j, 0.2, 4, 0); }
      drops(c, t.light, times(6, (j) => { const [x, y] = polar(-1.2 + j * 0.45, 180 + 40 * out(k), -40, 0); return [x, y, 5 * (1 - k)] as const; }));
    },
  },
};
