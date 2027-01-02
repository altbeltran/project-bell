import { GOLD, INK, dark, light, mix } from "./pen.ts";
import type { Pen, Point } from "./pen.ts";

// How a sword is built. One recipe draws all of them: a back, a ridge, a flat side, the pale wave that the fire of the
// forge leaves behind, and the edge. The hand is at (0, 0), the point lies to the right, and the edge looks down.

export interface Steel { back: string; flat: string; ridge: string; wave: string; edge: string; /** Shines around the whole blade. */ glow?: string }
/** From the academy, from the forge, and from the Kiln Mother. */
export const STEELS: readonly [Steel, Steel, Steel] = [
  { back: "#5b688f", flat: "#a3b4d6", ridge: "#eef4ff", wave: "#dfe9fa", edge: "#ffffff" },
  { back: "#26336e", flat: "#5f82cf", ridge: "#d6e8ff", wave: "#bfe0ff", edge: "#ffffff" },
  { back: "#1d1022", flat: "#4c2138", ridge: "#ff8a3a", wave: "#ff7a26", edge: "#fff3c4", glow: "#ff6a1e" },
];
export interface Sword {
  steel: Steel;
  /** Where the blade begins, how long it is, and how broad at the guard and before the point. */
  from: number; long: number; wide: number; slim: number;
  /** How far it bends upwards, and which part of it is the point. */
  bend: number; tip: number;
  handle: { from: Point; wide: number; wrap: string; diamonds: number };
  /** The blade gets broader towards the point by so much, and then narrow again. */
  swell?: number;
  guard: "disc" | "bar" | "wings" | "ring" | "horns"; guardSize: number; trim: string;
  tassels?: readonly [string, string];
  /** A stone set into the guard, and what closes the handle. */
  gem?: string; pommel?: "ring" | "claw";
  /** Spikes that grow out of the back: where, and how long. */
  fins?: readonly (readonly [at: number, long: number])[];
  /** Signs cut into the steel, which glow in this colour. */
  runes?: string;
  /** Cut out of the back of the blade, as shares of its length. */
  notches?: readonly number[];
  /** A groove along the blade, and a small bell cut into the steel above the guard. */
  groove?: string;
  /** Seen from close up: more lines, and light that breaks on the steel. */
  fine?: true;
  /** How strong the lines are. Small pictures need more. */
  ink?: number;
}

const n1 = (v: number) => Number(v.toFixed(1)), lerp = (a: number, b: number, t: number) => a + (b - a) * t;
/** A point of the blade: `s` runs from the guard to the tip, `k` from the back (-1) to the edge (1). */
export function onBlade({ from, long, wide, slim, bend, swell = 0 }: Sword, s: number, k: number): Point {
  const x = from + long * s, y = -bend * long * s ** 1.8, slope = -bend * 1.8 * s ** 0.8, l = Math.hypot(1, slope), w = (wide + (slim - wide) * s + (swell && swell * Math.exp(-(((s - 0.68) / 0.2) ** 2)))) / 2;
  return [n1(x - (slope / l) * w * k), n1(y + (w * k) / l)];
}
/** Where the edge runs: along the lower side, and in the point up to the back. */
const edgeAt = (b: Sword, s: number) => 1 - 2 * Math.max(0, (s - 1 + b.tip) / b.tip) ** 1.9;
const path = (points: readonly Point[]) => points.map((p) => p.join(" ")).join("L");
/** A strip along the blade between two lines, each given as a function of `s`. */
function strip(b: Sword, low: (s: number) => number, high: (s: number) => number, a = 0, z = 1, n = 16): string {
  const at = Array.from({ length: n + 1 }, (_, i) => a + ((z - a) * i) / n);
  return `M${path(at.map((s) => onBlade(b, s, low(s))))}L${path([...at].reverse().map((s) => onBlade(b, s, high(s))))}Z`;
}

export function drawSword(p: Pen, b: Sword): void {
  const { steel, handle, trim, tip } = b, ink = b.ink ?? 1, steps = b.fine ? 18 : 6, rough = b.fine ? 16 : 6;
  // More points where the outline turns
  const back = [...Array.from({ length: steps + 1 }, (_, i) => (i / steps) * (1 - tip)), ...(b.fine ? [0.12, 0.26, 0.4, 0.54, 0.68, 0.8, 0.9, 1] : [0.22, 0.48, 0.7, 0.88, 1]).map((q) => 1 - tip + q * tip)], cut = (s: number) => (b.notches?.some((n) => s > n && s < n + 0.05) ? -0.3 : -1);
  const outline = `M${path(back.map((s) => onBlade(b, s, -1)))}L${path([...back].reverse().map((s) => onBlade(b, s, edgeAt(b, s))))}Z`;
  // Teeth in the back are cut with straight corners
  const toothed = b.notches ? `M${path([0, ...b.notches.flatMap((n) => [n, n + 0.001, n + 0.049, n + 0.0501]), ...back.filter((s) => s > b.notches!.at(-1)! + 0.05)].map((s) => onBlade(b, s, cut(s))))}L${path([...back].reverse().map((s) => onBlade(b, s, edgeAt(b, s))))}Z` : outline;
  // Spikes lean towards the point, like a flame in the wind. They belong to the back, so the blade covers their feet
  const fins = (b.fins ?? []).map(([s, tall]) => { const [x1, y1] = onBlade(b, s, -0.5), [x2, y2] = onBlade(b, s + tall * 0.0052, -0.5), [tx, ty] = onBlade(b, s + tall * 0.0066, -1); return `M${x1} ${y1}Q${n1(lerp(x1, tx, 0.28))} ${n1(ty - tall * 0.42)} ${n1(tx)} ${n1(ty - tall)}Q${n1(x2 + 1)} ${n1(ty - tall * 0.36)} ${x2} ${y2}Z`; });
  if (steel.glow) p.add(`<g fill="none" stroke-linejoin="round">${[[steel.glow, 13], ["#ffd27a", 8]].map(([c, w]) => [toothed, ...fins].map((d) => `<path d="${d}" stroke="${c}" stroke-width="${(Number(w) * ink).toFixed(1)}"/>`).join("")).join("")}</g>`);
  for (const d of fins) p.shape(d, steel.back, [[d, steel.glow ? mix(steel.back, steel.glow, 0.5) : steel.flat, 0.55]], 2.7 * ink);

  // ── The blade ──
  const waves = b.fine ? 7.5 : 4.5, wave = (s: number) => 0.3 + 0.17 * Math.sin(s * Math.PI * 2 * waves) + 0.09 * Math.sin(s * Math.PI * 2 * waves * 2.3 + 1) - (s > 1 - tip ? ((s - 1 + tip) / tip) * 0.9 : 0);
  /** Light and shade fall across the steel in slanting bars, which is what makes it look polished. */
  const bar = (s: number, w: number) => `M${[onBlade(b, s, -0.42), onBlade(b, s + w, -0.42), onBlade(b, s + w - 0.05, 1.1), onBlade(b, s - 0.05, 1.1)].map((q) => q.join(" ")).join("L")}Z`;
  p.shape(toothed, steel.flat, [
    [strip(b, () => -1.3, () => -0.52, 0, 1, rough), steel.back],
    [strip(b, () => -0.6, () => -0.42, 0, 1, rough), steel.ridge],
    ...(b.fine ? [[bar(0.4, 0.13), steel.back, 0.45], [bar(0.72, 0.07), steel.back, 0.4]] as const : []),
    [strip(b, wave, () => 1.4, 0, 1, b.fine ? 90 : 22), steel.wave],
    [strip(b, (s) => edgeAt(b, s) - 0.42, () => 1.5, 0, 1, b.fine ? 16 : 10), steel.edge],
    [bar(0.2, 0.05), "#ffffff", 0.85], [bar(0.275, 0.018), "#ffffff", 0.75], ...(b.fine ? [[bar(0.585, 0.06), "#ffffff", 0.85], [bar(0.665, 0.016), "#ffffff", 0.7]] as const : [[bar(0.62, 0.05), "#ffffff", 0.8]] as const),
    // The point catches the light on its own
    [strip(b, () => -0.42, () => 1.4, 1 - tip * 0.96, 1, rough), mix(steel.edge, steel.wave, 0.35), 0.85],
  ], (b.fine ? 2.6 : 3) * ink);
  // Signs cut across the flat side: a hook, a bar and a point in turn. From far away they are a line of light
  if (b.runes) for (let i = 0; i < 5; i++) {
    const s = 0.13 + i * 0.125, q = (u: number, k: number) => onBlade(b, s + u, k).join(" "), d = i % 3 === 0 ? `M${q(-0.016, -0.3)}L${q(0.02, -0.04)}L${q(-0.016, 0.24)}` : i % 3 === 1 ? `M${q(0, -0.32)}L${q(0, 0.26)}M${q(0.026, -0.2)}L${q(0.026, 0.12)}` : `M${q(-0.014, -0.06)}L${q(0.008, -0.34)}L${q(0.03, -0.06)}L${q(0.008, 0.24)}Z`;
    p.line(d, (b.fine ? 5 : 5.6) * Math.sqrt(ink), dark(steel.back, 0.3)).line(d, (b.fine ? 2.6 : 3.2) * Math.sqrt(ink), b.runes);
  }
  if (b.groove) { const a = [0.1, 0.25, 0.4, 0.55, 0.66].map((s) => onBlade(b, s, -0.16)); p.line(`M${path(a)}`, b.fine ? 3 : 2.6, dark(steel.back, 0.2)).line(`M${path(a.map(([x, y]) => [x, n1(y + 1.1)] as const))}`, 1, b.groove, 0.9); }

  // ── The collar, the guard ──
  const [cx, cy] = [b.from, 0], h = b.wide / 2;
  p.shape(`M${cx - 3} ${n1(cy - h - 1.4)}L${cx + 13} ${n1(cy - h - 2.6)}L${cx + 15} ${n1(cy + h + 0.4)}L${cx - 3} ${n1(cy + h + 1.6)}Z`, trim, [[`M${cx - 4} ${cy + 1}H${cx + 18}V${cy + h + 4}H${cx - 4}Z`, dark(trim, 0.34)], [`M${cx - 4} ${n1(cy - h + 1)}H${cx + 18}V${n1(cy - h + 3.4)}H${cx - 4}Z`, "#fff3cf", 0.9]], 2.2 * ink);
  // ── The handle: ray skin under a crossed cord ──
  const [hx, hy] = handle.from, w = handle.wide / 2, ex = cx - 4, len = Math.hypot(ex - hx, hy), [ux, uy] = [(ex - hx) / len, -hy / len], at = (t: number, side: number): Point => [n1(hx + (ex - hx) * t - uy * side + 0), n1(hy - hy * t + ux * side)];
  p.shape(`M${path([at(0, -w), at(0.5, -w * 0.9), at(1, -w), at(1, w), at(0.5, w * 0.9), at(0, w)])}Z`, handle.wrap, [[`M${path([at(-0.1, w * 0.25), at(1.1, w * 0.25), at(1.1, w * 2), at(-0.1, w * 2)])}Z`, dark(handle.wrap, 0.4)], [`M${path([at(-0.1, -w * 0.72), at(1.1, -w * 0.72), at(1.1, -w * 0.42), at(-0.1, -w * 0.42)])}Z`, light(handle.wrap, 0.45), 0.8]], 3 * ink);
  const count = handle.diamonds, half = 0.36 / count;
  for (let i = 0; i < count; i++) { const t = (i + 0.75) / (count + 0.5), q = [at(t - half, 0), at(t, -w * 0.62), at(t + half, 0), at(t, w * 0.62)]; p.add(`<path d="M${path(q)}Z" fill="${b.fine ? "#f4e6c6" : "#ecdcb8"}" stroke="${INK}" stroke-width="${b.fine ? 1.5 : n1(1.7 * ink)}" stroke-linejoin="round"/>`); if (i < count - 1 || b.fine) p.line(`M${path([at(t + half * 0.55, -w * 0.95), at(t + half * 2.1, w * 0.95)])}M${path([at(t + half * 0.55, w * 0.95), at(t + half * 2.1, -w * 0.95)])}`, 1.2, INK, 0.75); }
  if (b.fine) { const [mx, my] = at(0.52, 0); p.dot(mx, my, 5, GOLD, 3, 1.4); }
  p.shape(`M${path([at(-0.03, -w - 1.5), at(0.075, -w - 1.5), at(0.075, w + 1.5), at(-0.03, w + 1.5)])}Z`, trim, [[`M${path([at(-0.1, 1), at(0.1, 1), at(0.1, w * 2), at(-0.1, w * 2)])}Z`, dark(trim, 0.36)]], 2.4 * ink);
  // What closes the handle: a ring to tie a cord to, or a claw
  if (b.pommel === "ring") { const [rx, ry] = at(-0.17, 0); p.add(`<circle cx="${rx}" cy="${ry}" r="7" fill="none" stroke="${INK}" stroke-width="${n1(7.4 * Math.min(1.3, ink))}"/><circle cx="${rx}" cy="${ry}" r="7" fill="none" stroke="${trim}" stroke-width="3.400"/>`); }
  if (b.pommel === "claw") p.shape(`M${path([at(0.02, -w - 2), at(-0.1, -w - 4), at(-0.34, -w * 0.3)])}L${path([at(-0.14, 0), at(-0.34, w * 0.6), at(-0.1, w + 4), at(0.02, w + 2)])}Z`, trim, [[`M${path([at(0.1, 0), at(-0.4, 0), at(-0.4, w * 3), at(0.1, w * 3)])}Z`, dark(trim, 0.4)]], 2.4 * ink);
  if (b.tassels) { const [tx, ty] = at(-0.02, w); b.tassels.forEach((c, i) => { const s = b.fine ? 1.2 : 1, k = i ? -1 : 1; p.line(`M${tx} ${ty}C${n1(tx - 8 * s - k * 4)} ${n1(ty + 16 * s)} ${n1(tx + 4 * k)} ${n1(ty + 26 * s)} ${n1(tx - 12 * s * k - 4)} ${n1(ty + 40 * s)}`, 5.4 * ink, INK).line(`M${tx} ${ty}C${n1(tx - 8 * s - k * 4)} ${n1(ty + 16 * s)} ${n1(tx + 4 * k)} ${n1(ty + 26 * s)} ${n1(tx - 12 * s * k - 4)} ${n1(ty + 40 * s)}`, 2.8 * ink, c); }); }

  const g = b.guardSize;
  if (b.guard === "disc") {
    p.dot(cx - 2.5, 0.8, 7.4, dark(trim, 0.5), g + 1, 3 * ink).dot(cx - 0.5, 0, 6.4, trim, g, 2.6 * ink);
    p.add(`<path d="M${cx + 1.5} ${n1(-g * 0.86)}C${cx + 6} ${n1(-g * 0.5)} ${cx + 6} ${n1(g * 0.1)} ${cx + 3.6} ${n1(g * 0.5)}L${cx + 1.8} ${n1(g * 0.5)}C${cx + 4} 0 ${cx + 3.6} ${n1(-g * 0.5)} ${cx + 1.5} ${n1(-g * 0.86)}Z" fill="#fff3cf"/>`);
    // Openings in the ring, as in the sign of the realms
    for (const y of [-0.62, 0.58]) p.dot(cx - 0.8, n1(g * y), 2.1, INK, n1(g * 0.14));
  } else if (b.guard === "ring") {
    // Cut through, so that the light falls between the rim and the collar
    p.add(`<ellipse cx="${cx - 2.5}" cy="0.800" rx="7.600" ry="${g + 1}" fill="${INK}"/><ellipse cx="${cx - 1}" cy="0" rx="6" ry="${g - 1.5}" fill="${trim}"/><ellipse cx="${cx - 0.5}" cy="0" rx="3.300" ry="${g - 6}" fill="${INK}"/><path d="M${cx - 5.5} ${n1(-g * 0.5)}Q${cx - 4} ${n1(-g * 0.95)} ${cx} ${n1(-g * 0.9)}" fill="none" stroke="#fff3cf" stroke-width="2"/>`);
    p.line(`M${cx - 1} ${n1(-g * 0.7)}V${n1(-g * 0.34)}M${cx - 1} ${n1(g * 0.34)}V${n1(g * 0.7)}`, 3.6, trim);
  } else if (b.guard === "horns") p.shape(`M${cx - 7} ${n1(-g * 0.34)}Q${cx - 4} ${n1(-g * 0.86)} ${cx + 21} ${n1(-g * 1.12)}Q${cx + 7} ${n1(-g * 0.66)} ${cx + 9} ${n1(-g * 0.3)}L${cx + 9} ${n1(g * 0.34)}Q${cx + 7} ${n1(g * 0.7)} ${cx + 19} ${n1(g * 1.14)}Q${cx - 5} ${n1(g * 0.9)} ${cx - 7} ${n1(g * 0.36)}Z`, trim, [[`M${cx - 9} 1H${cx + 24}V${g * 1.3}H${cx - 9}Z`, dark(trim, 0.4)], [`M${cx - 5} ${n1(-g * 0.34)}Q${cx - 2} ${n1(-g * 0.76)} ${cx + 14} ${n1(-g * 1.02)}Q${cx + 1} ${n1(-g * 0.7)} ${cx - 1} ${n1(-g * 0.3)}Z`, "#fff3cf", 0.9]], 2.9 * ink);
  else if (b.guard === "bar") p.shape(`M${cx - 7} ${-g}L${cx + 4} ${-g - 1}L${cx + 6} ${g}L${cx - 5} ${g + 2}Z`, trim, [[`M${cx - 9} 2H${cx + 9}V${g + 4}H${cx - 9}Z`, dark(trim, 0.38)], [`M${cx - 9} ${-g - 2}H${cx - 3.500}V${g}H${cx - 5}Z`, "#fff3cf", 0.8]], 2.8 * ink);
  else p.shape(`M${cx - 6} ${-g * 0.45}L${cx + 9} ${-g}L${cx + 5} ${n1(-g * 0.4)}L${cx + 5} ${n1(g * 0.42)}L${cx + 14} ${g}L${cx - 5} ${n1(g * 0.5)}Z`, trim, [[`M${cx - 9} 1H${cx + 18}V${g + 4}H${cx - 9}Z`, dark(trim, 0.38)], [`M${cx - 4} ${n1(-g * 0.38)}L${cx + 6} ${n1(-g * 0.84)}L${cx + 1} ${n1(-g * 0.2)}Z`, "#fff3cf", 0.9]], 2.8 * ink);
  if (b.gem) stone(p, cx + (b.guard === "horns" ? 1 : 0), 0, b.guard === "horns" ? 7.4 : 5.6, b.gem, ink);
}
/** A cut stone that catches the light. */
export function stone(p: Pen, x: number, y: number, r: number, color: string, ink = 1): void {
  p.shape(`M${n1(x - r)} ${n1(y)}L${n1(x)} ${n1(y - r * 1.15)}L${n1(x + r)} ${n1(y)}L${n1(x)} ${n1(y + r * 1.15)}Z`, color, [[`M${n1(x - r)} ${n1(y)}H${n1(x + r)}L${n1(x)} ${n1(y + r * 1.3)}Z`, dark(color, 0.34)], [`M${n1(x - r * 0.6)} ${n1(y - r * 0.1)}L${n1(x)} ${n1(y - r * 0.9)}L${n1(x + r * 0.1)} ${n1(y - r * 0.1)}Z`, "#ffffff", 0.85]], Math.min(2.5, 2.2 * ink));
}
