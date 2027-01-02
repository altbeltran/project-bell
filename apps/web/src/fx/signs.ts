import { TAU, TONES, bolt, blob, crescent, dice, drops, fill, hole, inside, into, lick, mix, out, part, polar, rock, shard, stroke, taper, times } from "./brush.ts";
import type { Book, Ink, P } from "./brush.ts";
import { cloud } from "./stone.ts";

// One picture for every jutsu that no other jutsu has. The element gives the colours.

const PAPER = { light: "#fffaf0", base: "#f6e7c4", deep: "#d9bd8c", ink: "#b3261e" };
/** The bell of the village, as it is written on seals. */
function bellSign(c: Ink, color: string, x: number, y: number, s: number) {
  const p = new Path2D(); p.moveTo(x - 10 * s, y + 9 * s); p.quadraticCurveTo(x - 7 * s, y + 4 * s, x - 7 * s, y - 3 * s); p.quadraticCurveTo(x - 6 * s, y - 11 * s, x, y - 11 * s); p.quadraticCurveTo(x + 6 * s, y - 11 * s, x + 7 * s, y - 3 * s); p.quadraticCurveTo(x + 7 * s, y + 4 * s, x + 10 * s, y + 9 * s); p.closePath();
  const clapper = new Path2D(); clapper.arc(x, y + 13 * s, 3 * s, 0, TAU);
  fill(c, color, p, clapper);
}
const ring = (r: number, w: number, x = 0, y = 0) => { const p = new Path2D(); p.arc(x, y, r + w / 2, 0, TAU); p.arc(x, y, Math.max(0, r - w / 2), 0, TAU, true); return p; };
const disc = (r: number, x = 0, y = 0) => { const p = new Path2D(); p.arc(x, y, Math.max(0, r), 0, TAU); return p; };
const line = (a: P, b: P, w: number) => stroke([a, b], () => w);

export const signs = {
  // ───────────── Weapon arts ─────────────
  /** Quickdraw: one straight line. For a moment the world has two halves. */
  line: {
    box: [-320, -70, 640, 145], frames: 7, fps: 15, line: 4,
    draw(c, k, t, i) {
      const open = [2, 10, 34, 46, 26, 10, 3][i]!, from = i > 3 ? mix(-310, 40, part(k, 0.5, 1)) : -310, to = i === 0 ? 40 : 310, p: P[] = [[from, 0], [(from + to) / 2, 0], [to, 0]];
      fill(c, t.deep, stroke(p, taper(open * 1.7))); fill(c, t.light, stroke(p, taper(open * 1.15))); fill(c, t.core, stroke(p, taper(open * 0.7)));
      const roll = dice(701); for (let j = 0; j < (i > 1 ? 9 : 0); j++) { const x = roll(-220, 260), s = j % 2 ? 1 : -1, y = s * (14 + 50 * out(part(k, 0.2, 1)) * roll(0.4, 1)); fill(c, t.light, stroke([[x, y], [x + 46 * (1 - k), y + s * 3]], taper(8 * (1 - k)))); }
    },
  },
  /** Lacerate: three wounds, one after the other, that stay open. */
  claws: {
    box: [-160, -160, 315, 325], frames: 9, fps: 15,
    draw(c, k, t) {
      for (let j = 0; j < 3; j++) {
        const on = part(k, j * 0.1, j * 0.1 + 0.16), off = part(k, 0.66, 1); if (!on) continue;
        const x = (j - 1) * 66, a: P = [x + 74, -150 + Math.abs(j - 1) * 22], m: P = [x + 16, -4], b: P = [x - 82, 146 - Math.abs(j - 1) * 26], end: P = [mix(a[0], b[0], on), mix(a[1], b[1], on)], w = 40 * (1 - off);
        const p = on < 1 ? [a, end] : [a, m, b];
        fill(c, t.deep, stroke(p, taper(w, 0.42))); inside(c, () => { fill(c, t.base, stroke(p, taper(w * 0.62, 0.42))); fill(c, t.core, stroke(p, taper(w * 0.26, 0.42))); });
        // The edges of the tear, and what runs out of it
        for (let q = 0; q < 4; q++) { const z = 0.25 + q * 0.16, X = mix(a[0], b[0], z), Y = mix(a[1], b[1], z); if (on >= 1) { fill(c, t.deep, stroke([[X, Y], [X + (q % 2 ? 30 : -26), Y + (q % 2 ? 8 : -12)]], (s) => 13 * (1 - s) * (1 - off))); const run = part(k, 0.3 + q * 0.04, 0.95); if (q % 2) drops(c, t.base, [[X - 6, Y + 14 + 74 * into(run), 7 * (1 - run * 0.7)]]); } }
      }
    },
  },
  /** Crescent Rush: the moon comes down with the blade. */
  moon: {
    box: [-160, -195, 385, 390], frames: 9, fps: 15,
    draw(c, k, t) {
      const on = out(part(k, 0, 0.26)), off = part(k, 0.5, 1), r = 188, turn = mix(-1.5, 0.16, on), hollow = mix(0.94, 0.5, on) + off * 0.5;
      const at = polar(turn, 0), body = disc(r * (0.8 + on * 0.2), at[0], at[1]), bite = polar(turn + Math.PI, r * (0.62 - off * 0.42));
      c.save(); fill(c, t.base, body); inside(c, () => { fill(c, t.light, disc(r * 0.93, ...polar(turn, 16))); fill(c, t.core, disc(r * 0.8, ...polar(turn, 40))); for (const [a, d, s] of [[-0.3, 0.84, 15], [0.2, 0.9, 10], [0.52, 0.82, 18], [-0.72, 0.85, 9]] as const) fill(c, t.light, disc(s, ...polar(turn + a, r * d))); });
      hole(c, disc(r * (0.72 + 0.34 * hollow), ...bite)); c.restore();
      if (off > 0) for (let j = 0; j < 7; j++) hole(c, stroke([polar(turn - 1 + j * 0.34, r * 0.55), polar(turn - 1.12 + j * 0.34, r * 1.1)], () => 44 * off));
      const roll = dice(711); drops(c, t.light, times(9, () => { const [x, y] = polar(turn + roll(-1.1, 1.1), r * mix(0.9, 1.14, out(k))); return [x, y, roll(4, 9) * (1 - k)] as const; }));
    },
  },
  /** Read the Blade: the edge is held up, and what is about to happen runs along it as light. */
  gleam: {
    box: [-80, -330, 140, 365], frames: 10, fps: 15, line: 4,
    draw(c, k, t, i) {
      const on = out(part(k, 0, 0.22)), off = part(k, 0.82, 1), w = 17 * (1 - off), top = mix(-60, -286, on), edge = (y: number) => 9 * Math.sin((y / 286) * 1.5);
      const side = (s: number) => times(9, (j): P => { const y = mix(-34, top + 26, j / 8); return [s * w + edge(y), y]; });
      if (w > 1) {
        const steel = shard([...side(-1), [edge(top) - w * 0.7, top], ...side(1).reverse()]);
        fill(c, "#b9c7da", steel); inside(c, () => { fill(c, "#ffffff", shard([...side(-1), ...side(-0.1).reverse()])); fill(c, "#8193ad", shard([...side(0.45), ...side(1.2).reverse()])); });
        // The light on its way up
        const at = mix(-20, -330, part(k, 0.2, 0.62)); inside(c, () => fill(c, t.light, shard([[-40, at + 44], [40, at + 4], [40, at - 34], [-40, at + 6]])));
        fill(c, t.deep, blob([[-40, -30], [0, -40], [40, -30], [0, -18]])); fill(c, "#5a3d2c", shard([[-9, -22], [9, -22], [8, 24], [-8, 24]])); fill(c, t.light, ...times(3, (j) => shard([[-8, -14 + j * 13], [8, -8 + j * 13], [8, -3 + j * 13], [-8, -9 + j * 13]])));
      }
      const flash = Math.sin(Math.PI * part(k, 0.5, 0.98));
      if (flash > 0.05) for (const [q, color] of [[1, t.base], [0.72, t.core]] as const) { const x = edge(top), y = top + 14, r = 82 * flash * q, p = new Path2D(); times(4, (j) => shard([polar(j * 1.5708 + 0.1 * i, r * (j % 2 ? 0.62 : 1), x, y), polar(j * 1.5708 + 1.4 + 0.1 * i, r * 0.12, x, y), polar(j * 1.5708 - 1.4 + 0.1 * i, r * 0.12, x, y)], p)); fill(c, color, p, disc(r * 0.18, x, y)); }
    },
  },
  // ───────────── Seals ─────────────
  /** A slip of paper with the bell on it. It flutters. */
  paper: {
    box: [-35, -55, 70, 110], frames: 4, fps: 12, loop: true, line: 3,
    draw(c, k, t) {
      const bend = 7 * Math.sin(k * TAU), edge = (x: number, y: number): P => [x + bend * Math.sin((y + 44) / 28), y];
      const p = shard([...times(6, (j) => edge(-19, -44 + j * 17.6)), ...times(6, (j) => edge(19, 44 - j * 17.6))]);
      fill(c, PAPER.base, p); inside(c, () => { fill(c, PAPER.light, shard([[-30, -50], [bend + 4, -50], [bend - 4, 50], [-30, 50]])); fill(c, t.deep, shard([edge(-19, -44), edge(19, -44), edge(19, -36), edge(-19, -36)]), shard([edge(-19, 44), edge(19, 44), edge(19, 36), edge(-19, 36)])); });
      bellSign(c, PAPER.ink, bend * 0.6, -13, 1.05); fill(c, PAPER.ink, line(edge(0, 8), edge(0, 31), 3.4), line(edge(-10, 14), edge(10, 14), 3), line(edge(-8, 23), edge(8, 23), 3));
    },
  },
  /** The great seal: opened under casters, in the sky, and behind those it has caught. */
  seal: {
    box: [-185, -185, 370, 370], frames: 8, fps: 15, line: 0,
    veil(c, k, t) { c.globalAlpha = 0.34 * (1 - part(k, 0.7, 1)); fill(c, t.deep, disc(172 * out(part(k, 0, 0.42)))); },
    draw(c, k, t) {
      const open = out(part(k, 0, 0.42)), off = part(k, 0.7, 1), r = 172 * open, thin = 1 - off, turn = k * 0.9;
      const all = (color: string, more: number) => {
        fill(c, color, ring(r, 11 * thin + more), ring(r * 0.86, 4 * thin + more), ring(r * 0.52, 7 * thin + more));
        for (let j = 0; j < 16; j++) { const a = turn + (j / 16) * TAU, d = r * 0.69; fill(c, color, line(polar(a, d - r * 0.1), polar(a, d + r * 0.1), (j % 4 ? 6 : 13) * thin + more)); if (j % 2) fill(c, color, line(polar(a - 0.1, d), polar(a + 0.1, d), 5 * thin + more)); }
        for (let j = 0; j < 4; j++) { const a = -turn * 1.4 + (j / 4) * TAU, corners = times(4, (z) => polar(a + (z / 4) * TAU, r * 0.5)); if (j < 1) for (let z = 0; z < 4; z++) fill(c, color, line(corners[z]!, corners[(z + 1) % 4]!, 5 * thin + more)); }
        if (off < 0.8) bellSign(c, color, 0, -2, (r / 172) * 3.7 + more * 0.12);
      };
      if (r < 8) return;
      all(t.ink, 7); all(t.base, 2.5); all(t.core, -2.5);
    },
  },
  // ───────────── Veils ─────────────
  needle: {
    box: [-65, -15, 130, 30], frames: 1, fps: 12, line: 3,
    draw(c, _k, t) { fill(c, "#aebccf", shard([[-46, 0], [0, -4.4], [58, 0], [0, 4.4]])); fill(c, "#ffffff", shard([[-46, 0], [0, -4.4], [58, 0]])); fill(c, t.deep, shard([[-58, -6], [-42, -3], [-42, 3], [-58, 6], [-50, 0]])); },
  },
  petal: {
    box: [-25, -25, 50, 50], frames: 6, fps: 12, loop: true, line: 2.6,
    draw(c, k, t) {
      c.rotate(0.5); c.scale(1, Math.max(0.2, Math.abs(Math.cos(k * Math.PI))));
      const p = new Path2D(); p.moveTo(-19, 0); p.bezierCurveTo(-10, -19, 12, -17, 18, -6); p.lineTo(12, 0); p.lineTo(18, 6); p.bezierCurveTo(12, 17, -10, 19, -19, 0);
      fill(c, k < 0.5 ? t.light : t.base, p); inside(c, () => { fill(c, t.core, blob([[-14, -2], [2, -13], [12, -8], [2, -3]])); fill(c, t.deep, stroke([[-19, 0], [4, 1]], (q) => 4 * (1 - q))); });
    },
  },
  /** Mirage Knot: two bands of mist close around somebody and pull tight. */
  knot: {
    box: [-210, -240, 420, 265], frames: 11, fps: 15,
    draw(c, k, t) {
      const tight = into(part(k, 0.1, 0.62)), off = part(k, 0.78, 1), r = mix(182, 50, tight), wide = (1 - off) * mix(20, 30, tight);
      for (const [s, a0] of [[1, 0], [-1, Math.PI]] as const) {
        const turns = 3.1, p = times(17, (j): P => { const q = j / 16, a = a0 + s * (q * turns * Math.PI + k * 5.5); return [Math.cos(a) * r * (0.86 + 0.2 * Math.sin(q * Math.PI)), mix(-222, 4, q) + Math.sin(a) * r * 0.2]; });
        fill(c, s > 0 ? t.deep : t.ink, stroke(p, taper(wide * 1.25), new Path2D(), 6)); inside(c, () => fill(c, s > 0 ? t.light : t.base, stroke(p.map(([x, y]): P => [x, y - 3]), taper(wide * 0.62), new Path2D(), 6)));
      }
      const tie = out(part(k, 0.55, 0.72)) * (1 - off);
      if (tie > 0) { for (const s of [-1, 1]) { fill(c, t.deep, stroke([[0, -112], [s * 30 * tie, -66], [s * 66 * tie, -34]], (q) => 26 * tie * (1 - q * 0.6))); fill(c, t.base, stroke([[0, -114], [s * 40 * tie, -150], [s * 92 * tie, -176]], (q) => tie * (14 + 34 * Math.sin(Math.PI * q ** 1.4)))); fill(c, t.light, stroke([[s * 14 * tie, -126], [s * 44 * tie, -158], [s * 82 * tie, -176]], taper(12 * tie))); } fill(c, t.light, disc(20 * tie, 0, -112)); }
    },
  },
  /** False Step: mist at the feet, and nobody can say who stands in it. */
  mist: {
    box: [-215, -70, 435, 125], frames: 10, fps: 14,
    draw(c, k, t) {
      const far = out(k), swell = Math.sin(Math.PI * Math.min(1, k * 0.7 + 0.24));
      const banks = ([[0, -26, 46], [0.34, 2, 40], [0.5, -44, 30], [0.72, -14, 42], [0.98, 6, 32], [1.2, -12, 20]] as const).flatMap(([x, y, r], i) => (i ? [-1, 1] : [1]).map((s) => ({ x: s * x * mix(80, 158, far) + 10 * Math.sin(k * 5 + i * 2 + s), y: 6 + y * far, r: r * swell * (s > 0 ? 1 : 0.88) })));
      cloud(c, banks, part(k, 0.42, 1), { deep: t.base, base: t.light, light: t.core });
    },
  },
  // ───────────── Fists ─────────────
  /** Breaking Palm: the air itself carries the print of the hand, and cracks. */
  palm: {
    box: [-170, -185, 345, 360], frames: 9, fps: 15,
    draw(c, k, t, i) {
      const s = mix(0.5, 1.12, out(part(k, 0, 0.3))), off = part(k, 0.55, 1);
      for (let j = 0; j < 9; j++) { const a = (j / 9) * TAU + 0.2, r = dice(750 + j); if (i > 0) fill(c, j % 2 ? t.deep : t.ink, bolt(polar(a, 40), polar(a + r(-0.15, 0.15), mix(90, 192, out(k)) * r(0.75, 1)), 17 * (1 - off), dice(760 + j), 0.12, 5).path); }
      const hand = (q: number) => {
        const p: Path2D[] = [blob([[-44, 74], [-54, 10], [-46, -34], [0, -46], [44, -32], [52, 14], [40, 76], [0, 88]].map(([x, y]): P => [x! * s * q, y! * s * q]))];
        for (const [x, y, a, l, w] of [[-34, -34, -1.86, 78, 27], [-10, -44, -1.64, 96, 28], [16, -44, -1.44, 90, 27], [38, -30, -1.2, 66, 24], [-50, 22, -2.6, 70, 29]] as const) { const [ex, ey] = polar(a, l * s, x * s, y * s); p.push(stroke([[x * s * 0.9, y * s * 0.8], [ex, ey]], () => w * s * q), disc((w / 2) * s * q, ex, ey)); }
        return p;
      };
      fill(c, t.deep, ...hand(1.14)); fill(c, t.light, ...hand(0.9)); fill(c, t.core, ...hand(0.62));
      if (off > 0) for (let j = 0; j < 8; j++) { const y = -170 + j * 48; hole(c, stroke([[-210, y + 20 * Math.sin(j)], [0, y + 26], [210, y - 14]], () => 50 * off)); }
    },
  },
  /** Iron Body: a bell comes down over whoever stands still enough. */
  bell: {
    box: [-145, -335, 290, 365], frames: 1, fps: 12, line: 5,
    veil(c, _k, t) { c.globalAlpha = 0.3; fill(c, t.light, blob([[-84, -16], [-90, -140], [-60, -240], [0, -262], [60, -240], [90, -140], [84, -16], [0, 6]])); },
    draw(c, _k, t) {
      const shell = new Path2D(); shell.moveTo(-134, 8); shell.quadraticCurveTo(-108, -30, -104, -120); shell.bezierCurveTo(-100, -240, -60, -286, 0, -288); shell.bezierCurveTo(60, -286, 100, -240, 104, -120); shell.quadraticCurveTo(108, -30, 134, 8); shell.quadraticCurveTo(0, 34, -134, 8); shell.closePath();
      const knob = blob([[-24, -286], [-20, -318], [0, -326], [20, -318], [24, -286]]);
      fill(c, t.base, knob, shell);
      // Clear in the middle: it is a shield, not a wall
      hole(c, blob([[-72, -30], [-74, -140], [-52, -222], [0, -244], [52, -222], [74, -140], [72, -30], [0, -10]]));
      inside(c, () => { fill(c, t.light, stroke([[-118, 2], [-92, -120], [-70, -220], [-20, -280]], () => 16)); fill(c, t.deep, stroke([[122, 6], [96, -120], [78, -216], [24, -282]], () => 22)); for (const y of [-26, -250]) fill(c, t.deep, stroke([[-140, y], [0, y + 16], [140, y]], () => 7)); fill(c, t.core, stroke([[-106, -40], [-92, -140], [-76, -200]], taper(9))); });
      for (const x of [-88, 88]) for (const y of [-70, -118, -166]) fill(c, t.light, disc(8, x * (1 + (y + 118) * -0.0006), y));
    },
  },
  /** Answering Stance: two sickles of light that turn against each other, waiting. */
  turn: {
    box: [-180, -180, 360, 360], frames: 8, fps: 14, loop: true, line: 3.6,
    draw(c, k, t) {
      for (const [r, s, w] of [[144, 1, 46], [96, -1, 34]] as const) for (let j = 0; j < 2; j++) {
        // Heavy in front, where it cuts, and thin where it comes from
        const from = s * k * Math.PI + j * Math.PI, arc = (q: number, short: number) => stroke(times(11, (z) => polar(from + s * 2.3 * mix(short, 1 - short * 0.3, z / 10), r + 7 * Math.sin((z / 10) * 3)), ), (z) => w * q * (z < 0.8 ? (z / 0.8) ** 1.3 : 1 - ((z - 0.8) / 0.2) ** 2));
        fill(c, t.deep, arc(1, 0)); fill(c, t.base, arc(0.72, 0.06)); fill(c, t.core, arc(0.36, 0.16));
      }
    },
  },
  /** Mountain Fall: a peak that was not there before, painted with three strokes and gone again. */
  peak: {
    box: [-245, -315, 490, 360], frames: 10, fps: 15,
    draw(c, k, t) {
      const up = out(part(k, 0, 0.3)), off = part(k, 0.5, 1), h = 330 * up, y0 = 24;
      const back = shard([[-236, y0], [-150, y0 - h * 0.42], [-96, y0 - h * 0.36], [-30, y0 - h * 0.7], [40, y0 - h * 0.5], [120, y0 - h * 0.62], [238, y0]]), front = shard([[-190, y0], [-120, y0 - h * 0.34], [-84, y0 - h * 0.42], [-10, y0 - h], [34, y0 - h * 0.8], [66, y0 - h * 0.6], [104, y0 - h * 0.46], [196, y0]]);
      fill(c, t.deep, back); fill(c, t.base, front);
      inside(c, () => { fill(c, t.deep, shard([[-10, y0 - h], [34, y0 - h * 0.8], [66, y0 - h * 0.6], [104, y0 - h * 0.46], [196, y0], [44, y0], [22, y0 - h * 0.4], [2, y0 - h * 0.55]])); fill(c, t.core, shard([[-10, y0 - h], [26, y0 - h * 0.82], [6, y0 - h * 0.72], [-4, y0 - h * 0.62], [-20, y0 - h * 0.74], [-44, y0 - h * 0.7]])); for (let j = 0; j < 4; j++) fill(c, t.light, stroke([[-34 - j * 34, y0 - h * (0.66 - j * 0.12)], [-54 - j * 30, y0 - h * (0.34 - j * 0.07)], [-60 - j * 34, y0]], taper(15))); });
      if (off > 0) for (let j = 0; j < 9; j++) { const a = -2.9 + j * 0.34; hole(c, stroke([[0, y0 - 40], polar(a, 380, 0, y0 - 40)], (q) => 78 * off * q + 8 * off)); }
      if (off > 0) hole(c, blob([[-300 * off, y0 + 12], [-170 * off, y0 - 96 * off], [0, y0 - 130 * off], [170 * off, y0 - 96 * off], [300 * off, y0 + 12], [0, y0 + 40]]));
      const roll = dice(770); for (let j = 0; j < 12; j++) { const x = roll(-230, 230); rock(c, t, x * mix(0.7, 1.05, k), Math.min(y0 - 4, y0 - 10 - roll(90, 250) * out(k * 1.3) + 330 * k * k), roll(8, 20) * (1 - part(k, 0.8, 1)), k * 6, 780 + j); }
    },
  },
  // ───────────── Gifts of the elements ─────────────
  /** Cinder Kiss: a cinder with wings of fire. It takes its time. */
  cinder: {
    box: [-35, -50, 70, 85], frames: 4, fps: 12, loop: true, line: 3,
    draw(c, k, t) {
      const flap = 0.45 + 0.55 * Math.abs(Math.cos(k * Math.PI));
      for (const s of [-1, 1]) for (const [q, color] of [[1, t.deep], [0.72, t.base], [0.4, t.light]] as const) fill(c, color, lick(s > 0 ? -0.75 : -Math.PI + 0.75, 4, 40 * q, 30 * q * flap, s * -0.6), lick(s > 0 ? 0.7 : Math.PI - 0.7, 4, 28 * q, 20 * q * flap, s * 0.5));
      fill(c, t.light, disc(9)); fill(c, t.core, disc(6));
    },
  },
  /** Whisper Cut: two lines so thin that they are only seen when it is over. */
  hush: {
    box: [-220, -130, 445, 260], frames: 8, fps: 15, line: 3,
    draw(c, k, t) {
      for (const [s, late] of [[1, 0], [-1, 0.24]] as const) { const q = part(k, late, late + 0.2), off = part(k, late + 0.32, late + 0.72); if (!q || off >= 1) continue; const a: P = [-210, s * -120], b: P = [mix(-210, 210, q), mix(s * -120, s * 120, q)], p: P[] = [[mix(a[0], b[0], off), mix(a[1], b[1], off)], [mix(a[0], b[0], 0.5 + off / 2) + 6, mix(a[1], b[1], 0.5 + off / 2) - s * 16], b]; fill(c, t.deep, stroke(p, taper(19 * (1 - off * 0.6)))); fill(c, t.core, stroke(p, taper(9 * (1 - off * 0.6)))); }
    },
  },
  pebble: {
    box: [-30, -30, 60, 60], frames: 4, fps: 12, loop: true, line: 3,
    draw(c, k, t) { rock(c, t, 0, 0, 19, k * TAU, 791); },
  },
  /** Falling Gate: whole at first, then cracked, then a heap of blocks. */
  gate: {
    box: [-235, -320, 455, 375], frames: 9, fps: 15, line: 4.4,
    draw(c, k, t, i) {
      const crack = part(k, 0.2, 0.45), fall = part(k, 0.42, 1), y0 = 20;
      // Columns, two beams and the door between them, in blocks that fall by themselves
      const blocks: [x: number, y: number, w: number, h: number, seed: number][] = [];
      for (const s of [-1, 1]) for (let j = 0; j < 4; j++) blocks.push([s * 92, y0 - 31 - j * 58, 56, 58, j + (s > 0 ? 5 : 0)]);
      blocks.push([-52, y0 - 254, 132, 42, 11], [66, y0 - 254, 124, 42, 12], [-76, y0 - 296, 150, 34, 13], [74, y0 - 296, 152, 34, 14]);
      for (const x of [-32, 32]) for (let j = 0; j < 3; j++) blocks.push([x, y0 - 38 - j * 76, 62, 74, 20 + j + (x > 0 ? 3 : 0)]);
      for (const [x, y, w, h, seed] of blocks) {
        const r = dice(800 + seed), late = part(fall, r(0, 0.25), 1), dx = x * 0.9 * out(late) + r(-20, 20) * late, dy = Math.min(y0 - y - h * 0.3, -60 * Math.sin(Math.PI * late) * r(0.3, 1) + 330 * late * late), turn = r(-1.4, 1.4) * late, size = 1 - part(k, 0.82, 1) * 0.6;
        c.save(); c.translate(x + dx, y + dy); c.rotate(turn); c.scale(size, size);
        const door = seed >= 20;
        fill(c, door ? t.deep : t.base, shard([[-w / 2, -h / 2], [w / 2, -h / 2], [w / 2, h / 2], [-w / 2, h / 2]])); fill(c, door ? t.base : t.light, shard([[-w / 2, -h / 2], [w / 2, -h / 2], [w / 2 - 7, -h / 2 + 8], [-w / 2 + 7, -h / 2 + 8], [-w / 2 + 7, h / 2], [-w / 2, h / 2]])); if (!door) fill(c, t.deep, shard([[w / 2, -h / 2], [w / 2, h / 2], [-w / 2, h / 2], [-w / 2 + 7, h / 2 - 9], [w / 2 - 8, h / 2 - 9]]));
        fill(c, t.ink, line([-w / 2, h / 2], [w / 2, h / 2], 2.4), line([w / 2, -h / 2], [w / 2, h / 2], 2.4));
        c.restore();
      }
      if (i < 4) { bellSign(c, t.core, 0, y0 - 130, 5); bellSign(c, t.deep, 0, y0 - 130, 3.6); }
      if (crack > 0 && fall < 0.3) for (let j = 0; j < 5; j++) fill(c, t.ink, bolt([(j - 2) * 20, y0 - 120], polar(j * 1.3 + 0.4, 150 * crack, (j - 2) * 20, y0 - 130), 11, dice(840 + j), 0.12, 5).path);
    },
  },
  /** Static Thread: spun between the hands and the foe. It is stretched to the distance. */
  thread: {
    box: [-10, -50, 420, 105], frames: 5, fps: 18, loop: true, line: 3.6,
    draw(c, _k, t, i) { for (let j = 0; j < 3; j++) { const r = dice(850 + i * 7 + j), a: P = [4, (j - 1) * 20], b: P = [396, (j - 1) * 6], w = j === 1 ? 17 : 10; fill(c, t.deep, stroke(bolt(a, b, 1, r, 0.055, 9).at, () => w, new Path2D(), 1)); fill(c, j === 1 ? t.light : t.base, stroke(bolt(a, b, 1, dice(850 + i * 7 + j), 0.055, 9).at, () => w * 0.6, new Path2D(), 1)); fill(c, t.core, stroke(bolt(a, b, 1, dice(850 + i * 7 + j), 0.055, 9).at, () => w * 0.28, new Path2D(), 1)); } },
  },
  /** Skybreak: the sky has a crack, and light is behind it. */
  sky: {
    box: [-245, -70, 495, 155], frames: 8, fps: 15, line: 4,
    draw(c, k, t) {
      const on = out(part(k, 0, 0.35)), off = part(k, 0.7, 1), n = 12, edge = (s: number, q: number): P[] => times(n + 1, (j) => { const x = -1 + (2 * j) / n, r = dice(870 + j + (s > 0 ? 40 : 0)); return [x * 236 * on, s * (1 - Math.abs(x)) * mix(8, 46, on) * r(0.5, 1.25) * q * (1 - off) + 10 * Math.sin(j * 2.3)]; });
      for (const [q, color] of [[1.25, t.deep], [0.92, t.light], [0.56, t.core]] as const) fill(c, color, shard([...edge(-1, q), ...edge(1, q).reverse()]));
      for (let j = 0; j < 7; j++) { const x = (-210 + j * 70) * on, r = dice(890 + j), s = j % 2 ? 1 : -1; fill(c, t.deep, bolt([x, 0], [x + r(-46, 46), s * r(36, 62) * on], 10 * (1 - off), r, 0.2, 4).path); }
    },
  },
  /** Undertow: the ground turns into a whirlpool. */
  whirl: {
    box: [-215, -65, 430, 130], frames: 8, fps: 14, loop: true,
    draw(c, k, t) {
      const oval = (r: number) => blob(times(16, (j) => { const a = (j / 16) * TAU, w = r * (1 + 0.04 * Math.sin(a * 5 + k * TAU)); return [Math.cos(a) * w, Math.sin(a) * w * 0.27]; }));
      fill(c, t.deep, oval(196)); fill(c, t.base, oval(180));
      inside(c, () => { for (let j = 0; j < 4; j++) { const a0 = (j / 4) * TAU + k * (TAU / 4), arm = (w: number, d: number) => stroke(times(12, (z): P => { const q = z / 11, a = a0 + q * 4.4 + d, r = mix(192, 26, q); return [Math.cos(a) * r, Math.sin(a) * r * 0.27]; }), (q) => w * (1 - q * 0.6)); fill(c, t.deep, arm(17, 0.16)); fill(c, j % 2 ? t.light : t.core, arm(9, 0)); } fill(c, t.ink, oval(34)); });
    },
  },
  /** Drowned Moon: a globe of water, with the moon at the bottom of it. */
  globe: {
    box: [-200, -325, 430, 375], frames: 12, fps: 15,
    veil(c, k, t) { if (part(k, 0.66, 1) < 0.5) { c.globalAlpha = 0.36; fill(c, t.deep, disc(148 * out(part(k, 0, 0.3)) * 0.86, 0, -132)); } },
    draw(c, k, t, i) {
      const r = 148 * out(part(k, 0, 0.3)) * (1 + 0.02 * Math.sin(i * 2)), y = -132, burst = part(k, 0.66, 1), roll = dice(905);
      if (burst < 0.5 && r > 6) {
        const round = blob(times(14, (j) => polar((j / 14) * TAU, r * (1 + 0.03 * Math.sin(j * 3 + i * 1.7)) * (1 + burst * 0.4), 0, y)));
        fill(c, t.base, round);
        inside(c, () => { fill(c, t.deep, blob([[-r, y + r * 0.2], [0, y + r * 0.46], [r, y + r * 0.1], [r, y + r * 1.2], [-r, y + r * 1.2]])); fill(c, t.core, crescent(r * 0.86, r * 0.16, -2.7, -1.5, 0, y)); });
        // Clear inside, so that the one who is caught can be seen, with the moon behind them
        hole(c, disc(r * 0.8, 0, y));
        const moon = out(part(k, 0.12, 0.4)); fill(c, "#fff6cf", disc(36 * moon, r * 0.48, y - r * 0.4)); hole(c, disc(31 * moon, r * 0.48 + 17, y - r * 0.4 - 9));
        drops(c, t.light, times(7, (j) => { const q = (k * 2 + j / 7) % 1; return [(j - 3) * 26, y + r * 0.6 - q * r * 1.2, 6 * (1 - q)] as const; }));
      }
      if (burst > 0) for (let j = 0; j < 18; j++) { const a = roll(0, TAU), d = r * mix(0.8, 1.35, out(burst)) * roll(0.8, 1.1), s = roll(9, 20) * (1 - burst * 0.8), [x, high] = polar(a, d, 0, y), yy = Math.min(16, high + 120 * burst * burst); drops(c, t.base, [[x, yy, s]]); drops(c, t.core, [[x - s * 0.25, yy - s * 0.3, s * 0.35]]); }
    },
  },
  // ───────────── Foes ─────────────
  /** Molten Bite: two rows of teeth close, and it drips from them. */
  jaws: {
    box: [-150, -150, 300, 315], frames: 8, fps: 15,
    draw(c, k, t) {
      const shut = into(part(k, 0, 0.3)), off = part(k, 0.6, 1);
      for (const s of [-1, 1]) {
        const gap = mix(96, 6, shut) + off * 30, gum = (z: number): P => { const a = mix(-1.18, 1.18, z); return [Math.sin(a) * 124, s * (gap + 74 * Math.cos(a) - 34)]; };
        const n = 6, row = new Path2D(); for (let j = 0; j < n; j++) { const [x, y] = gum((j + 0.08) / n), [X, Y] = gum((j + 0.92) / n), long = (j === 1 || j === n - 2 ? 74 : 46) * (1 - off * 0.7); shard([[x, y], [X, Y], [(x + X) / 2 - 5, (y + Y) / 2 - s * long]], row); }
        fill(c, t.light, row); inside(c, () => { for (let j = 0; j < n; j++) { const [x, y] = gum((j + 0.62) / n); fill(c, t.core, stroke([[x - 10, y], [x - 12, y - s * 50]], () => 9)); } });
        fill(c, t.deep, stroke(times(7, (z) => gum(z / 6)), taper(30 * (1 - off)))); fill(c, t.base, stroke(times(7, (z) => { const [x, y] = gum(z / 6); return [x, y + s * 3] as P; }), taper(14 * (1 - off))));
      }
      const roll = dice(811); if (shut > 0.9) drops(c, t.base, times(8, () => [roll(-100, 100), roll(-10, 20) + 130 * into(part(k, 0.3, 1)) * roll(0.5, 1), roll(6, 12) * (1 - off)] as const));
    },
  },
  /** Smoke Pellet: grey clouds that roll up in front of somebody, with holes in them. */
  smoke: {
    box: [-200, -285, 400, 320], frames: 9, fps: 12, line: 3.6,
    draw(c, k) {
      const roll = dice(821), up = out(part(k, 0, 0.45)), off = part(k, 0.42, 1);
      // It rises from the ground in one cloud, opens in the middle and comes apart above
      const puffs = times(15, (j) => { const side = j % 2 ? 1 : -1, z = j / 14; return { x: side * roll(16, 118) * mix(0.55, 1 + off * 0.3, up), y: -16 - (z * 200 + roll(-14, 14)) * up - off * 26, r: roll(40, 60) * mix(0.6, 1, up) * (1 - z * 0.18) * Math.max(0, 1 - off * roll(0.75, 1.15)) }; });
      for (const [color, size, lift] of [["#6d6a7c", 1, 0], ["#a5a2b2", 0.86, 0.12], ["#d9d6de", 0.52, 0.34]] as const) for (const { x, y, r } of puffs) if (r > 4) fill(c, color, disc(r * size, x - r * lift * 0.6, y - r * lift));
      if (off) hole(c, blob([[-70 * off, -40], [-54 * off, -170 * off - 20], [10, -210 * off - 20], [60 * off, -150 * off - 20], [66 * off, -40], [0, -14]]));
    },
  },
  /** Anvil Drop: for the length of a blow the ground itself is an anvil. */
  anvil: {
    box: [-205, -190, 410, 220], frames: 8, fps: 14, line: 4.4,
    draw(c, k, t) {
      const up = out(part(k, 0, 0.22)), off = part(k, 0.5, 1), y = mix(150, 0, up) + off * 26, body: P[] = [[-190, -150], [-150, -118], [-96, -98], [-62, -86], [-52, -46], [-104, -14], [-112, 12], [112, 12], [104, -14], [52, -46], [62, -86], [142, -94], [152, -156]];
      c.save(); c.beginPath(); c.rect(-205, -190, 410, 204); c.clip(); c.translate(0, y);
      fill(c, t.base, shard(body)); inside(c, () => { fill(c, t.light, shard([[-190, -156], [152, -160], [152, -128], [-130, -118]])); fill(c, t.core, shard([[-170, -154], [146, -158], [146, -146], [-150, -142]])); fill(c, t.deep, shard([[62, -86], [152, -94], [152, 20], [20, 20], [40, -46]])); });
      if (off) for (let j = 0; j < 6; j++) hole(c, stroke([[-190 + j * 66, -180], [-168 + j * 66, -80], [-190 + j * 66, 20]], () => 62 * off));
      c.restore();
      const roll = dice(831); for (let j = 0; j < 9; j++) { const s = j % 2 ? 1 : -1, d = out(k) * roll(60, 180); rock(c, t, s * d, -roll(20, 150) * Math.sin(Math.PI * Math.min(1, k * 1.15)), roll(7, 15) * (1 - off), j + k * 4, 840 + j); }
    },
  },
  /** Slag Plate: thrown up out of the ground, still glowing where it broke. */
  plate: {
    box: [-85, -285, 170, 315], frames: 10, fps: 12, line: 4.4,
    draw(c, k, t) {
      const up = out(part(k, 0, 0.3)), off = part(k, 0.78, 1), y = mix(270, 0, up);
      c.save(); c.beginPath(); c.rect(-85, -285, 170, 299); c.clip(); c.translate(0, y);
      const slab = shard([[-52, 14], [-66, -120], [-44, -226], [4, -262], [42, -214], [62, -96], [50, 14]]);
      fill(c, t.base, slab); inside(c, () => { fill(c, t.light, shard([[-66, 14], [-66, -120], [-44, -226], [4, -262], [-14, -200], [-34, -100], [-26, 14]])); fill(c, t.deep, shard([[62, 14], [62, -96], [42, -214], [24, -120], [30, 14]])); for (const [a, b] of [[[-40, -170], [30, -140]], [[-52, -78], [44, -52]]] as const) { const m: P = [(a[0] + b[0]) / 2 + 8, (a[1] + b[1]) / 2 - 16]; fill(c, TONES.ember.deep, stroke([a, m, b], taper(17))); fill(c, TONES.ember.light, stroke([a, m, b], taper(8))); } });
      if (off) hole(c, ...times(4, (j) => stroke([[-80, -16 - j * 66], [-6, -44 - j * 66], [80, -22 - j * 66]], () => 58 * off)));
      c.restore();
      const roll = dice(851); if (up < 1 || k < 0.5) for (let j = 0; j < 6; j++) rock(c, t, roll(-70, 70), -out(k * 2) * roll(20, 90), roll(5, 11) * (1 - part(k, 0.2, 0.5)), j, 860 + j);
    },
  },
  /** A grain of glowing dust from the wing of a moth. */
  mote: {
    box: [-26, -26, 52, 52], frames: 4, fps: 12, loop: true, line: 2.4,
    draw(c, k, t) { const s = 17 + 5 * Math.sin(k * TAU), q = 22 - s * 0.6, p = (r: number, w: number): P[] => [[0, -r], [w, -w], [r * 0.8, 0], [w, w], [0, r], [-w, w], [-r * 0.8, 0], [-w, -w]]; fill(c, t.base, shard(p(s, q * 0.42))); fill(c, t.core, shard(p(s * 0.62, q * 0.26))); },
  },
  /** A stroke on a bell without a sound: a ring with gaps. */
  ripple: {
    box: [-150, -150, 300, 300], frames: 4, fps: 14, loop: true, line: 3.4,
    draw(c, k, t) { for (let j = 0; j < 5; j++) { const a = (j / 5) * TAU + k * (TAU / 5); fill(c, t.deep, crescent(128, 24, a, a + 0.98)); fill(c, t.base, crescent(128, 15, a + 0.05, a + 0.9)); fill(c, t.core, crescent(129, 6, a + 0.12, a + 0.7)); } },
  },
  /** Hush: cloth around the throat, wound twice and pulled tight. */
  muffle: {
    box: [-104, -52, 208, 164], frames: 6, fps: 12, loop: true, line: 3.6,
    draw(c, k, t) {
      const w = Math.sin(k * TAU), ends = (x: number, long: number, s: number) => stroke([[x, 14], [x + 8 + w * 5 * s, 14 + long * 0.5], [x + 2 + w * 11 * s, 14 + long]], (z) => 24 + z * 8);
      // Two ends that hang from the knot, and the cloth around the throat, seen from a little above
      fill(c, t.deep, ends(50, 78, 1)); fill(c, t.base, ends(32, 58, -1));
      const band = new Path2D(); band.moveTo(-86, -30); band.quadraticCurveTo(0, 6, 86, -30); band.lineTo(82, 14); band.quadraticCurveTo(0, 50, -82, 14); band.closePath();
      fill(c, t.base, band); inside(c, () => {
        for (const y of [-10, 6, 20]) fill(c, t.deep, stroke([[-90, y - 6], [-30, y + 12], [40, y + 13], [90, y - 8]], taper(7, 0.4)));
        fill(c, t.light, stroke([[-80, -24], [-40, -10], [6, -7]], taper(8)));
      });
      // The knot
      fill(c, t.deep, shard([[26, -2], [58, -8], [66, 20], [44, 32], [24, 22]])); inside(c, () => fill(c, t.light, stroke([[32, 4], [52, 0]], taper(9))));
    },
  },
  /** Wool and Wax: thick rolls of wool, sealed with drops of wax. */
  wool: {
    box: [-150, -275, 300, 312], frames: 6, fps: 12, loop: true, line: 4.4,
    draw(c, k) {
      // Three thick rolls around the body. Between them it can still be seen
      const rolls = [[-24, 116, 1], [-124, 104, -1], [-216, 82, 1]] as const;
      const puffs = rolls.flatMap(([y, r, s], j) => times(9, (i) => { const a = mix(-0.22, Math.PI + 0.22, i / 8), sway = Math.sin(k * TAU + i * 0.8 + j) * 2; return { x: Math.cos(a) * r, y: y + Math.sin(a) * 26 + Math.cos(a) * 9 * s + sway, r: 22 + Math.sin(a) * 4 }; }));
      for (const [color, size, lift] of [["#a79fc4", 1, 0], ["#d9d3ea", 0.86, 0.14], ["#f6f2fb", 0.46, 0.42]] as const) for (const { x, y, r } of puffs) fill(c, color, disc(r * size, x - r * lift * 0.5, y - r * lift));
      // Sealed with wax, which runs down a little
      for (const [x, y] of [[-34, 0], [38, -98], [-18, -190]] as const) { fill(c, "#8f2f4a", blob([[x - 21, y], [x, y - 19], [x + 22, y + 1], [x + 8, y + 18], [x + 3, y + 36], [x - 6, y + 18]])); fill(c, "#d2607c", disc(8, x - 6, y - 6)); }
    },
  },
  /** One of the coals that the Kiln Mother rakes out: dark outside, white where it broke. */
  coal: {
    box: [-34, -34, 68, 68], frames: 4, fps: 12, loop: true, line: 3,
    draw(c, k, t) { const roll = dice(871), p = times(7, (i) => polar((i / 7) * TAU, 24 * roll(0.8, 1.15))); fill(c, "#54262a", shard(p)); inside(c, () => { fill(c, t.deep, stroke([[-26, 8], [-4, -2], [22, 12]], () => 15)); fill(c, t.light, stroke([[-26, 8], [-4, -2], [22, 12]], () => 7 + 2 * Math.sin(k * TAU))); fill(c, t.base, stroke([[-4, -2], [6, -26]], () => 7)); }); },
  },
  /** Glaze: poured from above, white hot, and it sets in long drops. */
  glazing: {
    box: [-140, -290, 280, 320], frames: 10, fps: 12, line: 4,
    veil(c, k, t) { c.globalAlpha = 0.26 * part(k, 0.2, 0.5) * (1 - part(k, 0.75, 1)); fill(c, t.light, blob([[-104, -30], [-108, -150], [-66, -250], [0, -270], [66, -250], [108, -150], [104, -30], [0, 0]])); },
    draw(c, k, t) {
      const run = out(part(k, 0, 0.62)), off = part(k, 0.7, 1), brim = (z: number): P => [mix(-118, 118, z), -262 + 128 * Math.abs(z - 0.5) ** 1.7 * 2.4];
      // One sheet over the shoulders, and drops that run down from its edge, long ones at the sides
      const cover = times(13, (i) => brim(i / 12)), drips = ([[0.02, 150, 26], [0.13, 214, 22], [0.25, 96, 20], [0.37, 46, 17], [0.5, 30, 18], [0.61, 58, 16], [0.74, 120, 21], [0.87, 190, 24], [0.98, 132, 25]] as const).map(([z, long, w]) => { const [x, y] = brim(z); return { x, y, end: Math.min(2, y + 24 + long * run), w: w * (1 - off) }; });
      const sheet = [stroke(cover, () => 50 * (1 - off)), ...drips.flatMap(({ x, y, end, w }) => [stroke([[x, y], [x, (y + end) / 2], [x, end]], (q) => w * (1.25 - Math.sin(q * Math.PI * 0.7) * 0.5)), disc(w * 0.62, x, end)])];
      fill(c, t.light, ...sheet); inside(c, () => { fill(c, t.core, stroke(cover.map(([x, y]) => [x - 3, y - 9] as P), () => 17 * (1 - off))); for (const { x, end, w } of drips) { fill(c, t.core, stroke([[x - w * 0.24, end - 34], [x - w * 0.24, end]], () => w * 0.3)); fill(c, t.base, stroke([[x + w * 0.42, end - 60], [x + w * 0.42, end + 8]], () => w * 0.34)); } });
    },
  },

  /** Cracks in the ground that glow. */
  cracks: {
    box: [-145, -45, 340, 95], frames: 7, fps: 13, line: 3,
    draw(c, k, t) { for (let j = 0; j < 9; j++) { const a = (j / 9) * TAU + 0.2, r = dice(920 + j), far = 200 * out(part(k, 0, 0.3)) * r(0.6, 1), thin = 1 - part(k, 0.5, 1), at = bolt([0, 0], [Math.cos(a) * far, Math.sin(a) * far * 0.25], 1, r, 0.09, 5).at; if (far < 8 || thin <= 0) continue; fill(c, t.ink, stroke(at, (q) => 19 * thin * (1 - q * 0.8), new Path2D(), 1)); fill(c, t.light, stroke(at, (q) => 8 * thin * (1 - q * 0.8), new Path2D(), 1)); } },
  },
} satisfies Record<string, Book>;
