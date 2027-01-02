import { TAU, crescent, dice, fill, inside, mix, out, part, polar, stroke, taper, times } from "./brush.ts";
import type { Book, Ink, P, Tones } from "./brush.ts";

// Wind: nobody sees it, only what it bends and carries. Long strokes that thin out at both ends, blades of air, and leaves.

const LEAF = ["#e9c25a", "#d9824a", "#63d79c"];
export function leaf(c: Ink, x: number, y: number, r: number, turn: number, flat: number, color: string) {
  if (r < 2) return;
  c.save(); c.translate(x, y); c.rotate(turn); c.scale(1, Math.max(0.16, Math.abs(flat)));
  const p = new Path2D(); p.moveTo(-r, 0); p.quadraticCurveTo(-r * 0.1, -r * 0.86, r, 0); p.quadraticCurveTo(-r * 0.1, r * 0.86, -r, 0);
  fill(c, color, p); c.save(); c.clip(p); fill(c, "#ffffff66", stroke([[-r, 0], [0, -r * 0.5], [r, -r * 0.3]], () => r * 0.5)); c.restore();
  c.restore();
}
/** A stroke of air: green outside, white inside. */
function breath(c: Ink, t: Tones, points: readonly P[], w: number, belly = 0.5) { fill(c, t.base, stroke(points, taper(w, belly))); inside(c, () => fill(c, t.core, stroke(points, taper(w * 0.52, belly)))); }
/** A blade of air, sharp in front. */
function blade(c: Ink, t: Tones, x: number, y: number, r: number, turn: number, fat = 0.62) {
  if (r < 6) return;
  const arc = (q: number, d: number) => crescent(r, r * fat * q, turn - 1.15, turn + 1.15, x - Math.cos(turn) * r * (1 - d), y - Math.sin(turn) * r * (1 - d));
  fill(c, t.deep, arc(1, 0)); fill(c, t.base, arc(0.74, 0.03)); fill(c, t.core, arc(0.36, 0.08));
}

export const thorn: Record<"burst" | "rise" | "sweep" | "orb" | "cling" | "cut", Book> = {
  burst: {
    box: [-175, -170, 355, 390], frames: 8, fps: 15, line: 3,
    draw(c, k, t, i) {
      const far = out(k), roll = dice(510), n = 6;
      for (let j = 0; j < 5; j++) { const a = (j / 5) * TAU + far * 2.4, r = mix(34, 168, far) * (j % 2 ? 0.74 : 1); breath(c, t, times(8, (z) => polar(a + (z / 7) * 1.7, r * (0.72 + (z / 7) * 0.32))), 24 * (1 - k * 0.8), 0.6); }
      for (let j = 0; j < n; j++) { const a = (j / n) * TAU + i * 0.32, [x, y] = polar(a, mix(26, 150, far)); blade(c, t, x, y, 58 * Math.sin(Math.PI * Math.min(1, k * 0.85 + 0.2)), a + 0.75); }
      for (let j = 0; j < 9; j++) { const a = roll(0, TAU) + far * 1.6, [x, y] = polar(a, mix(30, 185, far) * roll(0.5, 1)); leaf(c, x, y + 40 * k * k, 15 * (1 - part(k, 0.7, 1)), a * 2 + i, Math.sin(i * 1.1 + j), LEAF[j % 3]!); }
    },
  },
  rise: {
    box: [-200, -390, 375, 435], frames: 10, fps: 15, line: 3,
    draw(c, k, t, i) {
      const up = out(part(k, 0, 0.35)), gone = part(k, 0.6, 1), n = 9;
      const width = (q: number) => mix(26, 150, q ** 0.8) * (0.75 + 0.25 * up) * (1 + gone * 0.4), sway = (q: number) => 18 * Math.sin(q * 5 - i * 0.8) * q;
      // From far to near, so that the front of each ring lies over the back of the next
      for (const front of [false, true]) for (let j = 0; j < n; j++) {
        const q = (j + 0.4) / n, y = 8 - 360 * q * up, r = width(q), a = i * 1.25 + j * 1.9, w = mix(18, 34, q) * (1 - gone) + 2;
        const p = times(9, (z): P => { const b = a + (z / 8) * 2.5; return [sway(q) + Math.cos(b) * r, y + Math.sin(b) * r * 0.2 - z * 2]; }), near = Math.sin(a + 1.25) > 0;
        if (near !== front || w < 4) continue;
        if (near) breath(c, t, p, w); else fill(c, t.deep, stroke(p, taper(w * 0.8)));
      }
      const roll = dice(530); for (let j = 0; j < 12; j++) { const q = (roll() + k * 0.9) % 1, a = roll(0, TAU) + i * 1.1, r = width(q) * 1.12; leaf(c, sway(q) + Math.cos(a) * r, 8 - 360 * q * up + Math.sin(a) * r * 0.2, 15 * (1 - gone), a * 3, Math.sin(i + j * 1.7), LEAF[j % 3]!); }
    },
  },
  sweep: {
    box: [-245, -200, 455, 220], frames: 6, fps: 15, loop: true, line: 3,
    draw(c, k, t) {
      const run = (j: number) => ((k + j / 5) % 1);
      // Gusts that run ahead and roll up at their end
      for (let j = 0; j < 4; j++) { const q = run(j), y = -16 - j * 42, x = mix(-110, 30, q), curl = 24 + (j % 3) * 9, w = 22 * Math.sin(Math.PI * q) + 3; breath(c, t, [[x - 130, y + 10], [x - 60, y + 3], [x + 40, y], [x + 104, y - 4], [x + 122 + curl * 0.3, y - curl], [x + 104, y - curl * 1.8], [x + 82, y - curl * 1.2]], w, 0.6); }
      for (let j = 0; j < 2; j++) { const q = run(j * 2.5); blade(c, t, mix(-90, 200, q), -52 - j * 70, 70 * Math.sin(Math.PI * Math.min(1, q + 0.12)), 0.05); }
      for (let j = 0; j < 8; j++) { const q = run(j * 0.63); leaf(c, mix(-210, 210, q), -20 - ((j * 47) % 150) - 16 * Math.sin(q * 9), 14, q * 7 + j, Math.sin(q * 14 + j), LEAF[j % 3]!); }
    },
  },
  orb: {
    box: [-130, -75, 230, 150], frames: 4, fps: 15, loop: true, line: 3,
    draw(c, k, t) {
      for (const [x, y, r] of [[-34, -26, 40], [-26, 30, 36]] as const) blade(c, t, x + 8 * Math.sin(k * TAU), y, r, 0);
      blade(c, t, 66, 0, 66, 0, 0.7);
      for (let j = 0; j < 3; j++) breath(c, t, [[-108 + 14 * Math.sin(k * TAU + j), (j - 1) * 30], [-50, (j - 1) * 26], [6, (j - 1) * 19]], 11);
    },
  },
  cling: {
    box: [-135, -255, 275, 270], frames: 8, fps: 12, loop: true, line: 3,
    draw(c, k, t) {
      for (const [y, r, turn] of [[-26, 122, 0], [-118, 104, 0.35], [-206, 92, 0.7]] as const) { const from = mix(-0.5, 1.05, (k + turn) % 1) * Math.PI, w = 22 * Math.sin(Math.PI * ((k + turn) % 1)) + 2; breath(c, t, times(8, (z): P => { const a = from + (z / 7) * 1.7; return [Math.cos(Math.PI - a) * r, y + Math.sin(a) * r * 0.22 - z * 3]; }), w, 0.7); }
      for (let j = 0; j < 7; j++) { const a = (k + j / 7) * TAU, q = j / 7; leaf(c, Math.cos(a) * 112, -20 - q * 230 + Math.sin(a) * 22, 13, a * 2, Math.sin(a * 3 + j), LEAF[j % 3]!); }
    },
  },
  cut: {
    box: [-150, -205, 320, 395], frames: 6, fps: 18, line: 3,
    draw(c, k, t, i) {
      // Not one blade but three, each a little later and further out
      for (let j = 0; j < 3; j++) {
        const d = j * 0.07, head = mix(-1.3, 1.35, out(part(k, d, 0.45 + d))), end = mix(-2.15, 0.7, part(k, 0.26 + d, 1) ** 1.3), thin = 1 - 0.7 * part(k, 0.6, 1), r = 118 + j * 34, arc = (w: number) => stroke(times(9, (z) => polar(mix(end, head, z / 8), r, -40, 0)), taper(w, 0.6));
        if (head - end < 0.1) continue;
        fill(c, t.deep, arc((34 - j * 6) * thin)); fill(c, t.base, arc((25 - j * 5) * thin)); fill(c, t.core, arc((12 - j * 2) * thin));
      }
      const roll = dice(560); for (let j = 0; j < 7; j++) { const [x, y] = polar(roll(-1.5, 1.2), 150 + 70 * out(k) * roll(0.2, 1), -40, 0); leaf(c, x, y + 30 * k * k, 14 * (1 - part(k, 0.6, 1)), j + i, Math.sin(i * 1.4 + j), LEAF[j % 3]!); }
    },
  },
};
