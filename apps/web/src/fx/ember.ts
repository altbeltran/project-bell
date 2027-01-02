import { TAU, dice, drops, fill, hole, inside, lick, mix, out, part, polar, star, stroke, tail, times, tongue, blob } from "./brush.ts";
import type { Book, Ink, P, Tones } from "./brush.ts";

// Fire: round and heavy below, sharp above. It is never still, it rises, and it goes out from the inside.

/** A wall of tongues that stand next to each other, in three tones. */
function blaze(c: Ink, t: Tones, list: readonly { x: number; y: number; w: number; h: number; lean: number }[]) {
  for (const [size, tall, color] of [[1, 1, t.deep], [0.8, 0.84, t.base], [0.52, 0.62, t.light], [0.24, 0.36, t.core]] as const) for (const f of list) if (f.h * tall > 6) fill(c, color, tongue(f.x, f.y, f.w * size, f.h * tall, f.lean * tall));
}
const sparks = (c: Ink, t: Tones, k: number, seed: number, n: number, reach: number, x = 0, y = 0) => {
  const roll = dice(seed);
  drops(c, t.light, times(n, () => { const a = roll(-Math.PI, 0), d = roll(0.5, 1) * reach * out(k), r = roll(3, 7); return [x + Math.cos(a) * d, y + Math.sin(a) * d - 40 * k * k, r * (1 - k)] as const; }));
};

export const ember: Record<"burst" | "rise" | "sweep" | "orb" | "cling" | "cut", Book> = {
  burst: {
    box: [-170, -195, 340, 320], frames: 9, fps: 15,
    draw(c, k, t, i) {
      const roll = dice(11);
      if (i === 0) { fill(c, t.light, star(9, 120, 0.34, roll)); fill(c, t.core, star(9, 84, 0.42, dice(12), 0, 0, 0.2)); return; }
      const grow = out(part(k, 0.05, 0.5)), gone = part(k, 0.45, 1), n = 13;
      const licks = times(n, (j) => ({ a: (j / n) * TAU + roll(-0.16, 0.16), l: roll(0.72, 1.18), w: roll(46, 74), curl: roll(-0.5, 0.5) + 0.25 }));
      const size = (q: number) => mix(62, 138, grow) * q;
      for (const [q, color] of [[1, t.deep], [0.83, t.base], [0.6, t.light], [0.36, t.core]] as const) {
        const cool = q < 0.5 ? 1 - part(k, 0.25, 0.5) : q < 0.7 ? 1 - part(k, 0.45, 0.8) : 1;
        if (cool <= 0.05) continue;
        const path = new Path2D(); path.arc(0, -gone * 26, size(q) * 0.62 * cool, 0, TAU); fill(c, color, path);
        for (const l of licks) fill(c, color, lick(l.a, size(q) * 0.34, size(q) * l.l * (0.96 + 0.1 * Math.sin(i * 2.1 + l.a * 3)) * cool, l.w * q * (1 - gone * 0.55), l.curl + i * 0.05, 0, -gone * 30));
      }
      // It burns away from the middle, and what is left of the ring breaks into flames
      if (gone > 0) {
        const bite = times(9, (j) => polar((j / 9) * TAU + 0.3, size(1) * mix(0.1, 0.98, out(gone)) * roll(0.7, 1.08)));
        hole(c, blob(bite.map(([x, y]): P => [x + 6, y - gone * 16])));
        if (gone > 0.15) for (let j = 0; j < 5; j++) { const a = (j / 5) * TAU + 0.5; hole(c, stroke([polar(a, size(0.5)), polar(a + 0.3, size(1.3))], (q) => 46 * gone * (0.5 + q))); }
      }
      sparks(c, t, k, 14, 12, 176);
    },
  },
  rise: {
    box: [-230, -410, 420, 445], frames: 10, fps: 15,
    draw(c, k, t, i) {
      const up = i === 0 ? 0.42 : out(part(k, 0, 0.4)), gone = part(k, 0.55, 1), roll = dice(21), sway = (y: number) => Math.sin(y * 0.022 - i * 1.15) * 15 * (0.4 + y / 330);
      const tall = 370 * up, foot = tall * gone * 0.92;
      for (const [w, color, top] of [[104, t.deep, 1], [80, t.base, 0.93], [48, t.light, 0.8], [22, t.core, 0.62]] as const) {
        const from = foot, to = tall * top; if (to - from < 20) continue;
        const spine = times(7, (j): P => { const y = mix(from, to, j / 6); return [sway(y), -y]; });
        fill(c, color, stroke(spine, (q) => w * (0.82 + 0.3 * Math.sin(q * 9 - i * 1.4)) * (q < 0.1 && gone > 0 ? q * 10 : 1) * (1 - q ** 3) * (1 - gone * 0.4), new Path2D(), 6));
        // Tongues that break away on both sides
        for (let j = 0; j < 6; j++) { const q = ((j / 6 + i * 0.09) % 1), y = mix(from, to, q), s = j % 2 ? 1 : -1, l = roll(46, 84) * (w / 104) * (1 - q * 0.4); fill(c, color, tongue(sway(y) + s * w * 0.34, -y + 14, 30 * (w / 104) + 5, l, s * 20)); }
      }
      if (gone < 0.6) blaze(c, t, [[-92, 34, 46], [-66, 52, 88], [-34, 44, 70], [0, 60, 120], [36, 48, 84], [70, 56, 104], [97, 32, 52]].map(([x, w, h], j) => ({ x: x!, y: -2 + 17 * Math.sqrt(1 - (x! / 112) ** 2), w: w!, h: h! * up * (1 - gone * 1.6) * (0.78 + 0.3 * Math.sin(i * 2.2 + j * 1.9)), lean: x! * 0.18 + 9 * Math.sin(i * 1.7 + j) })));
      sparks(c, t, k, 24, 12, 230, 0, -120);
    },
  },
  sweep: {
    box: [-230, -170, 450, 225], frames: 6, fps: 15, loop: true,
    draw(c, k, t) {
      // Rolls forwards: high in front, where it curls over, low behind
      const beat = (j: number) => Math.sin(k * TAU + j * 1.7);
      blaze(c, t, times(9, (j) => { const q = j / 8, x = mix(-165, 120, q); return { x, y: 12, w: mix(34, 66, q), h: mix(36, 150, q ** 1.3) * (0.86 + 0.18 * beat(j)), lean: mix(-46, -22, q) + 10 * beat(j + 2) }; }));
      for (const [q, color] of [[1, t.deep], [0.8, t.base], [0.54, t.light], [0.28, t.core]] as const) for (let j = 0; j < 4; j++) fill(c, color, lick(-0.9 + j * 0.42 + 0.08 * beat(j), 18, 112 * q * (0.9 + 0.14 * beat(j * 2)), 60 * q, 0.5, 96, -42));
      drops(c, t.light, times(5, (j) => { const q = (k + j / 5) % 1; return [-60 - q * 120, -60 - q * 80 - (j % 3) * 14, 6 * (1 - q)] as const; }));
    },
  },
  orb: {
    box: [-110, -60, 175, 120], frames: 4, fps: 15, loop: true,
    draw(c, k, t) {
      const beat = (j: number) => Math.sin(k * TAU + j * 2.1);
      for (const [q, color] of [[1, t.deep], [0.8, t.base], [0.54, t.light], [0.3, t.core]] as const) {
        const path = new Path2D(); path.arc(14 + (1 - q) * 14, 0, 40 * q, 0, TAU); fill(c, color, path);
        for (let j = 0; j < 5; j++) fill(c, color, stroke([[14 + (1 - q) * 14, (j - 2) * 11 * q], [-34, (j - 2) * 17 * q + 5 * beat(j)], [-34 - 66 * q * (j % 2 ? 0.72 : 1), (j - 2) * 11 + 10 * beat(j + 1)]], tail(34 * q)));
      }
    },
  },
  cling: {
    box: [-120, -250, 240, 280], frames: 6, fps: 12, loop: true,
    draw(c, k, t) {
      // Only around the edges: whoever stands in it has to stay visible
      const beat = (j: number) => Math.sin(k * TAU + j * 1.9);
      blaze(c, t, times(8, (j) => { const x = (j - 3.5) * 25, low = j % 2 ? 0.66 : 1; return { x, y: 2 + 13 * Math.sqrt(1 - (x / 96) ** 2), w: 26 + 12 * low, h: (46 + Math.abs(j - 3.5) * 28) * low * (0.84 + 0.2 * beat(j)), lean: Math.sign(x) * 12 + 9 * beat(j + 3) }; }));
      for (let j = 0; j < 6; j++) { const q = (k + j / 6) % 1, s = j % 2 ? 1 : -1, x = s * (72 + 16 * Math.sin(j * 2.4 + q * 4)), h = 60 * Math.sin(Math.PI * q); if (h > 9) blaze(c, t, [{ x, y: -70 - q * 170, w: 24 * Math.sin(Math.PI * q) + 6, h, lean: s * -10 }]); }
    },
  },
  cut: {
    box: [-165, -210, 355, 380], frames: 6, fps: 18,
    draw(c, k, t) {
      const head = mix(-1.15, 1.3, out(part(k, 0, 0.45))), end = mix(-2.15, 0.62, part(k, 0.3, 1) ** 1.3), thin = 1 - 0.75 * part(k, 0.6, 1);
      const arc = (r: number, w: number) => stroke(times(9, (j) => polar(mix(end, head, j / 8), r, -40, 0)), (q) => w * thin * Math.sin(Math.PI * q ** 1.6) ** 0.7);
      fill(c, t.deep, arc(150, 74)); fill(c, t.base, arc(147, 58)); inside(c, () => { fill(c, t.light, arc(140, 40)); fill(c, t.core, arc(134, 22)); });
      for (let j = 0; j < 6; j++) { const a = mix(end, head, (j + 0.8) / 6.6), l = 46 * Math.sin(Math.PI * ((j + 0.8) / 6.6)) * (1 - k * 0.4); if (l > 8) for (const [q, color] of [[1, t.deep], [0.7, t.base], [0.4, t.light]] as const) fill(c, color, lick(a, 156, 164 + l * q, 30 * q, -0.24, -40, 0)); }
      sparks(c, t, k, 31, 8, 150, 60, 0);
    },
  },
};
