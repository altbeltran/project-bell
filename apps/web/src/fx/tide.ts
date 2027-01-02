import { TAU, blob, crescent, dice, drops, fill, hole, inside, into, mix, out, part, polar, stroke, taper, times } from "./brush.ts";
import type { Book, Ink, P, Tones } from "./brush.ts";

// Water: heavy, round and shining. It is thrown up in one piece, tears into drops, and falls back down.

const ball = (x: number, y: number, r: number) => { const p = new Path2D(); p.arc(x, y, Math.max(0, r), 0, TAU); return p; };
/** A spout: thick at its foot, thin in the middle, with a round head. */
const spout = (from: P, mid: P, to: P, w: number, head: number): Path2D[] => [stroke([from, mid, to], (q) => w * (1 - q * 0.72)), ball(to[0], to[1], head)];
/** A drop in flight: round in front, with a long thin end behind it. */
function tear(c: Ink, t: Tones, x: number, y: number, angle: number, r: number, long: number) {
  if (r < 1.5) return;
  const end = polar(angle + Math.PI, long, x, y), body = (q: number, dy: number) => [stroke([[x, y - dy], end], (z) => 2 * r * q * (1 - z) ** 0.9), ball(x, y - dy, r * q)];
  fill(c, t.deep, ...body(1, 0)); fill(c, t.base, ...body(0.78, r * 0.12)); fill(c, t.core, ball(x - r * 0.2, y - r * 0.36, r * 0.3));
}
/** A band of water with a dark lower edge and a shine on top. */
function band(c: Ink, t: Tones, points: readonly P[], width: (q: number) => number, dy = 1) {
  fill(c, t.deep, stroke(points, width));
  fill(c, t.base, stroke(points.map(([x, y]): P => [x, y - 3 * dy]), (q) => width(q) * 0.76));
  fill(c, t.light, stroke(points.map(([x, y]): P => [x, y - 7 * dy]), (q) => width(q) * 0.34));
}

export const tide: Record<"burst" | "rise" | "sweep" | "orb" | "cling" | "cut", Book> = {
  burst: {
    box: [-200, -165, 410, 355], frames: 9, fps: 15,
    draw(c, k, t, i) {
      const roll = dice(41), n = 9, grow = out(part(k, 0, 0.42)), gone = part(k, 0.36, 0.8), arms = times(n, (j) => ({ a: (j / n) * TAU - 1.4 + roll(-0.16, 0.16), l: roll(0.74, 1.16) }));
      // Thrown up in one piece with round lobes, open in the middle …
      if (gone < 1) {
        const lobes = (q: number, up: number) => blob(arms.flatMap(({ a, l }, j): P[] => { const far = mix(74, 164, grow) * l * q, dip = mix(58, 86, grow) * q, next = arms[(j + 1) % n]!, m = a + ((((next.a - a) % TAU) + TAU) % TAU) / 2; return [polar(a - 0.1, far * 0.94, 0, -up), polar(a + 0.1, far * 0.97, 0, -up), polar(m, dip, 0, -up)]; }));
        fill(c, t.deep, lobes(1, 0)); fill(c, t.base, lobes(0.88, 5)); if (gone < 0.6) fill(c, t.light, lobes(0.6, 10)); if (i < 3) fill(c, t.core, lobes(0.36, 12));
        const eye = part(k, 0.14, 0.62);
        if (eye > 0) hole(c, blob(times(9, (j) => polar((j / 9) * TAU + 0.3, mix(12, 142, eye) * roll(0.86, 1.08)))));
        if (gone > 0.2) for (const [j, { a }] of arms.entries()) if (j % 2) hole(c, stroke([polar(a + 0.33, 60), polar(a + 0.36, 190)], () => 16 + 40 * gone));
      }
      // … then it tears, and what was thrown up comes down as drops
      for (let j = 0; j < 15; j++) { const a = roll(-Math.PI - 0.3, 0.3), v = roll(0.6, 1.1), d = 178 * out(k) * v, vy = Math.sin(a) * (1 - k) + 1.5 * k, r = roll(7, 15) * (1 - part(k, 0.7, 1)); if (i > 0) tear(c, t, Math.cos(a) * d, Math.sin(a) * d * 0.95 + 150 * k * k, Math.atan2(vy, Math.cos(a) * (1 - k * 0.6)), r, r * 3.4); }
    },
  },
  rise: {
    box: [-165, -390, 330, 430], frames: 10, fps: 15,
    draw(c, k, t, i) {
      const up = i === 0 ? 0.35 : out(part(k, 0, 0.38)), sink = into(part(k, 0.55, 1)), top = -350 * up * (1 - sink * 0.75), roll = dice(47), wave = (j: number) => Math.sin(j * 1.9 - i * 1.3) * 9, thin = 1 - sink * 0.7;
      const col = (w: number) => stroke(times(7, (j): P => [wave(j) * 0.7, mix(12, top + 30, j / 6)]), (z) => ((92 - 26 * Math.sin(z * Math.PI)) * thin + wave(z * 9)) * w);
      if (sink < 0.9) {
        // It tips over on both sides and comes down in drops
        for (const s of [-1, 1]) { const x = s * 92 * up, y = top + 92 + 150 * sink; band(c, t, [[s * 10, top + 34], [x * 0.72, top - 12], [x, top + 26], [x * 1.12, Math.min(16, y)]], (q) => 46 * thin * (1 - q ** 1.6)); }
        for (let j = 0; j < 8; j++) { const s = j % 2 ? 1 : -1, q = (i * 0.19 + j * 0.37) % 1; tear(c, t, s * (66 + (j % 4) * 20) * up, Math.min(20, top + 60 + q * 210), Math.PI / 2, (12 - (j % 3) * 2) * thin * (1 - q * 0.4), 40); }
        fill(c, t.deep, col(1)); fill(c, t.base, col(0.8));
        inside(c, () => { for (let j = 0; j < 4; j++) fill(c, j % 2 ? t.light : t.core, stroke(times(6, (z): P => [-24 + j * 16 + wave(z + j), mix(10, top + 24, z / 5)]), taper(7 + (j % 2) * 5))); });
        // The crown of foam
        const crown = blob(times(12, (j) => { const a = (j / 12) * TAU; return [Math.cos(a) * (j % 2 ? 62 : 78) * thin, top + 14 + Math.sin(a) * (j % 2 ? 26 : 38) * thin]; }));
        fill(c, t.light, crown); inside(c, () => fill(c, t.core, blob(times(10, (j) => { const a = (j / 10) * TAU; return [-8 + Math.cos(a) * 52, top + 6 + Math.sin(a) * 20]; }))));
      }
      const ring = 1 + 0.9 * out(k); c.save(); c.globalAlpha = 1;
      for (let j = 0; j < 9; j++) { const x = (j - 4) * 16 * ring, h = (58 - Math.abs(j - 4) * 7) * Math.sin(Math.PI * Math.min(1, k * 1.15 + 0.12)); if (h > 6) { const p: P[] = [[x * 0.8, 18], [x * 1.05, 6 - h * 0.6], [x * 1.3, 8 - h * (j % 2 ? 1 : 0.7)]]; band(c, t, p, (q) => 24 * (1 - q * 0.8)); } }
      c.restore();
      drops(c, t.base, times(14, () => { const a = roll(-2.7, -0.44), d = 210 * out(k) * roll(0.4, 1); return [Math.cos(a) * d * 0.7, Math.min(18, top * 0.7 + Math.sin(a) * d * 0.5 + 300 * k * k), roll(4, 9) * (1 - part(k, 0.75, 1))] as const; }));
    },
  },
  sweep: {
    box: [-225, -230, 460, 270], frames: 6, fps: 15, loop: true,
    draw(c, k, t) {
      const beat = (j: number) => Math.sin(k * TAU + j * 1.6), lift = 6 * beat(0);
      // A long back, a steep front, and a crest that curls over
      const back: P[] = [[-215, 22], [-150, 4 + 5 * beat(1)], [-80, -40 + 6 * beat(2)], [-14, -112 + lift], [58, -168 + lift], [128, -170 + lift], [168, -128 + lift], [158, -92 + lift], [132, -116 + lift], [96, -112 + lift], [66, -62], [78, -14], [118, 24]];
      const body = new Path2D(); body.moveTo(...back[0]!); for (let i = 1; i < back.length - 1; i++) { const [a, b] = [back[i]!, back[i + 1]!]; body.quadraticCurveTo(a[0], a[1], (a[0] + b[0]) / 2, (a[1] + b[1]) / 2); } body.lineTo(...back.at(-1)!); body.closePath();
      fill(c, t.base, body);
      inside(c, () => {
        fill(c, t.deep, blob([[-120, 40], [-20, -14], [40, -76], [84, -108], [70, -60], [82, -10], [130, 40]]));
        for (let j = 0; j < 4; j++) fill(c, j % 2 ? t.core : t.light, stroke([[-190 + j * 36 + 22 * k, 26 - j * 6], [-90 + j * 26, -20 - j * 14 + 4 * beat(j)], [-4 + j * 18, -92 - j * 14 + lift], [66 + j * 12, -150 - j * 3 + lift]], taper(13 - j * 2, 0.6)));
      });
      // Foam: fingers of the crest, and a boiling foot
      for (let j = 0; j < 7; j++) { const a = -2.3 + j * 0.42, [x, y] = polar(a, 62, 116, -112 + lift), [tx, ty] = polar(a + 0.62, 86 + 11 * beat(j), 116, -112 + lift); fill(c, t.core, ...spout([x, y], polar(a + 0.32, 78, 116, -112 + lift), [tx, ty], 34, 11 + (j % 3) * 3)); }
      fill(c, t.core, blob(times(18, (j) => (j < 9 ? [mix(40, 176, (j % 9) / 8), 26] : [mix(182, 30, (j - 9) / 8), -14 - (j % 2 ? 20 : 4) - 7 * beat(j)]))));
      inside(c, () => fill(c, t.light, blob([[60, 34], [92, 8], [128, 14], [172, 4], [182, 34]])));
      drops(c, t.light, times(7, (j) => { const q = (k + j / 7) % 1; return [150 - q * 210 - j * 8, -176 - 28 * Math.sin(q * Math.PI) + 40 * q * q + (j % 3) * 16, 8 * (1 - q) + 1] as const; }));
    },
  },
  orb: {
    box: [-125, -45, 195, 95], frames: 4, fps: 15, loop: true,
    draw(c, k, t) {
      const beat = (j: number) => Math.sin(k * TAU + j * 1.9);
      for (const [q, color, up] of [[1, t.deep, 0], [0.78, t.base, 3], [0.36, t.light, 9]] as const) {
        const p = new Path2D(); p.arc(26, -up, 36 * q, 0, TAU);
        fill(c, color, p, stroke([[30, -up], [-20, 8 * beat(0) - up], [-66, 12 * beat(1) - up], [-116, 8 * beat(2) - up]], (z) => 62 * q * (1 - z) ** 0.8));
      }
      fill(c, t.core, crescent(23, 9, -2.6, -1.1, 26, 0));
      drops(c, t.base, [[-92 - 18 * k, -28, 7], [-60 - 24 * k, 30, 9 - 4 * k], [-104, 24 - 8 * k, 5]]);
    },
  },
  cling: {
    box: [-125, -230, 265, 270], frames: 8, fps: 12, loop: true,
    draw(c, k, t) {
      // Two ribbons that circle: only their front half is in front of the body
      for (const [y, r, turn, w] of [[-62, 104, 0, 24], [-176, 88, 0.5, 18]] as const) {
        const at = (k + turn) % 1, from = mix(-0.35, 1, at) * Math.PI, p = times(8, (j): P => { const a = from + (j / 7) * 1.9; return [Math.cos(Math.PI - a) * r, y + Math.sin(a) * r * 0.24 - 10 * (j / 7)]; });
        band(c, t, p, taper(w, 0.7));
        drops(c, t.light, [[p[7]![0] + 14, p[7]![1] - 8, 5], [p[7]![0] + 28, p[7]![1] - 2, 3]]);
      }
      const ring = stroke(times(13, (j) => { const a = (j / 12) * TAU; return [Math.cos(a) * (92 + 8 * Math.sin(k * TAU)), 6 + Math.sin(a) * 19]; }), () => 10);
      fill(c, t.base, ring); inside(c, () => fill(c, t.core, stroke(times(7, (j) => { const a = 0.4 + (j / 6) * 2.2; return [Math.cos(a) * 92, 4 + Math.sin(a) * 19]; }), taper(5))));
      drops(c, t.base, times(7, (j) => { const q = (k + j / 7) % 1; return [(j - 3) * 34 + 8 * Math.sin(j * 5), -20 - q * 210, 7 * Math.sin(Math.PI * q)] as const; }));
    },
  },
  cut: {
    box: [-140, -235, 330, 465], frames: 6, fps: 18,
    draw(c, k, t) {
      const head = mix(-1.15, 1.3, out(part(k, 0, 0.45))), end = mix(-2.15, 0.62, part(k, 0.3, 1) ** 1.3), thin = 1 - 0.75 * part(k, 0.6, 1), roll = dice(43);
      const arc = (r: number, w: number) => stroke(times(9, (j) => polar(mix(end, head, j / 8), r, -40, 0)), (q) => w * thin * Math.sin(Math.PI * q ** 1.4) ** 0.7);
      fill(c, t.deep, arc(150, 78)); fill(c, t.base, arc(146, 60));
      inside(c, () => { fill(c, t.light, arc(160, 14)); fill(c, t.core, arc(130, 18)); });
      for (let j = 0; j < 7; j++) { const q = (j + 0.7) / 7.4, a = mix(end, head, q), l = 44 * Math.sin(Math.PI * q); if (l > 8) fill(c, j % 2 ? t.core : t.light, ...spout(polar(a - 0.05, 172, -40, 0), polar(a + 0.04, 184, -40, 0), polar(a + 0.12, 184 + l * 0.7, -40, 0), 24 * Math.sin(Math.PI * q), 5 + l * 0.12)); }
      drops(c, t.base, times(10, () => { const a = roll(-1.4, 1.2), d = 165 + 60 * out(k) * roll(0.3, 1); return [-40 + Math.cos(a) * d, Math.sin(a) * d + 60 * k * k, roll(3, 8) * (1 - k)] as const; }));
    },
  },
};
