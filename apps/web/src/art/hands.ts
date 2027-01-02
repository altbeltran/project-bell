import { stone } from "./blades.ts";
import { GLOVE } from "./extras.ts";
import { OUTFITS } from "./outfits.ts";
import { SKIN } from "./palette.ts";
import { GOLD, INK, dark, light, limb, mix } from "./pen.ts";
import type { Pen, Point } from "./pen.ts";
import { jointsOf } from "./rig.ts";
import type { PersonLook, Tool } from "./rig.ts";

// Four ways to hold a hand: closed around a handle, as a fist, at ease, and with two fingers raised for a seal. Each is
// drawn around (0, 0) in a direction of its own and then turned to where the handle or the forearm points.

/** Hands are a little larger than life. They are what a fighter strikes with. */
const HAND = 1.2;
/** Where the handle in the near hand points, in degrees. The blade is in this direction. */
const HANDLE: Partial<Record<Tool, number>> = { edge: -34, katana: -32, "short-sword": -28, kunai: -12, "twin-blades": -30, dagger: -14, staff: -50, hammer: -26, "mute-bell": -79, cane: -90, veil: -42 };
/** The same for a far hand that holds something. */
const FAR_HANDLE: Partial<Record<Tool, number>> = { staff: -50, "twin-blades": -58 };
/** With these, the far hand is at ease. */
const AT_EASE: readonly Tool[] = ["veil", "dagger", "none", "kunai", "short-sword"];

/** One round outline around a few round things, as skin lies around bones: arcs, and straight lines between them. */
function around(...balls: readonly (readonly [x: number, y: number, r: number])[]): string {
  const all = balls.flatMap(([x, y, r], ball) => Array.from({ length: 24 }, (_, i) => ({ x: x + Math.cos((i * Math.PI) / 12) * r, y: y + Math.sin((i * Math.PI) / 12) * r, r, ball }))).sort((a, b) => a.x - b.x || a.y - b.y), n = (v: number) => +v.toFixed(1);
  const half = (points: typeof all) => { const h: typeof all = []; for (const q of points) { while (h.length > 1) { const a = h.at(-2)!, b = h.at(-1)!; if ((b.x - a.x) * (q.y - a.y) - (b.y - a.y) * (q.x - a.x) > 0) break; h.pop(); } h.push(q); } return h.slice(0, -1); };
  const hull = [...half(all), ...half([...all].reverse())], first = Math.max(0, hull.findIndex((q, i) => q.ball !== hull.at(i - 1)!.ball)), ring = [...hull.slice(first), ...hull.slice(0, first)];
  let d = `M${n(ring[0]!.x)} ${n(ring[0]!.y)}`, begin = 0;
  ring.forEach((q, i) => {
    const next = ring[i + 1]; if (next?.ball === q.ball) return;
    if (i > begin) d += `A${q.r} ${q.r} 0 ${i - begin > 12 ? 1 : 0} 1 ${n(q.x)} ${n(q.y)}`;
    if (next) d += `L${n(next.x)} ${n(next.y)}`; begin = i + 1;
  });
  return `${d}Z`;
}

interface Flesh { skin: string; line: string; /** What covers the back of the hand, if a glove without fingers does. */ hide: string | null }
const under = (c: string): string => dark(c, 0.26);
/** A plate over the knuckles of a glove. */
const studded = (p: Pen, [x, y]: Point, turn: number) => p.group(`translate(${x.toFixed(1)} ${y.toFixed(1)}) rotate(${turn.toFixed(1)})`, () => p.shape("M-7 -2.500Q0 -5 7 -2.500L6.5 1.500Q0 4 -6.5 1.500Z", GOLD, [["M-10 0H10V7H-10Z", dark(GOLD, 0.4)]], 1.6));

/** Closed around a handle that lies along x. The back of the hand comes from the wrist, and four fingers go over the handle. */
function grip(p: Pen, { skin, line, hide }: Flesh, [wx, wy]: Point): void {
  p.shape(limb([[8, -11], [17, -13], [25, -9]], [11, 10.5, 8], [0, 4]), skin, [[`M6 -9L28 -6V2H6Z`, under(skin), 0.8]], 2.6);
  const back = hide ?? skin;
  p.shape(around([wx * 12, wy * 12, 12.5], [-11, -5, 7.5], [11.5, -5.5, 8]), back, [[around([wx * 14 - 9, wy * 14 + 8, 11], [-16, 0, 8]), under(back), 0.75]], 2.9);
  // The fingers, the strongest one next to the blade
  p.shape("M-18.5 -2C-19 -8 -15 -9.5 -12 -8.500Q-9.5 -7.5 -9 -5Q-8 -11.5 -4 -11.500Q-0.5 -11 0 -6Q1 -12.5 5.5 -12Q9 -11.5 9.5 -6Q10.5 -11.5 15 -10.500Q20 -9 20 -2L19.5 8Q19 14.5 14.5 14.500Q10.5 14.5 9.8 11.500Q9 17 4.8 17Q0.5 17 0.2 13Q-0.6 16.5 -4.5 16.200Q-8.5 15.8 -9 11.500Q-10 14 -13.5 13.500Q-18 12.5 -18.3 7Z", skin, [
    ["M-20 6.500Q0 11 21 6V20H-20Z", under(skin), 0.9], ["M-17 -5Q-14 -8 -11 -5L-12 2Q-14 0 -16 2ZM-7 -7Q-4 -10.5 -1.5 -7L-2.5 1Q-4.5 -1 -6.5 1ZM2 -7.500Q5 -11 8 -7.500L7 1Q5 -1 3 1ZM11.5 -6.500Q15 -9.5 18 -5L17 2.500Q14.5 0 12.5 2Z", light(skin, 0.5), 0.7],
  ], 2.6).line("M-9 -4.500Q-9.6 4 -9 11M0 -5.500Q-0.4 4 0.2 12.500M9.5 -5.500Q10.2 4 9.8 11", 2, line);
  if (hide) studded(p, [wx * 7, wy * 7 - 6], 0);
}
/** A closed fist. The forearm comes along x, and the thumb lies over the fingers. */
function fist(p: Pen, { skin, line, hide }: Flesh): void {
  const back = hide ?? skin;
  p.shape(around([-11, 0, 12.5], [0, -7, 9], [1, 8, 8.5]), back, [["M-26 4Q-8 8 12 8V24H-26Z", under(back), 0.8]], 2.9);
  p.shape("M1 -14.500Q9 -18.5 16 -16Q21.5 -13.5 20.5 -7.500Q25 -5.5 23.5 -0.500Q23 1.2 21.5 1.500Q24 4 22 7Q21 9 19 9.200Q20 13.5 15.5 15.500Q8 17.5 1 15Q-2 0 1 -14.500Z", skin, [
    ["M-3 8Q12 11 26 6V22H-3Z", under(skin), 0.85], ["M9 -14Q15 -16 18 -12L16 -9Q12 -11 9 -10ZM12 -5Q19 -7 21 -3L19 -0.500Q15 -2 12 -1.500Z", light(skin, 0.5), 0.7],
  ], 2.6).line("M20.5 -7.500Q12 -5.5 4 -7M21.5 1.500Q12 3 4 1M19 9.200Q12 10 5 8", 2, line);
  p.shape(limb([[-12, -9], [-3, -14], [7, -11.5], [13.5, -5]], [12, 12, 11, 8.5], [0, 4]), skin, [["M-16 -6Q0 -8 12 2L8 8H-16Z", under(skin), 0.6]], 2.6).line("M9 -9.500Q13 -8.5 14.5 -5", 1.6, light(skin, 0.6));
  if (hide) { p.shape(limb([[-13, -9], [-5, -13.5], [0.5, -13]], [13.5, 13.5, 13]), hide, [], 2.4); studded(p, [-5, 3], 86); }
}
/** At ease: the fingers a little bent, and the thumb in front. */
function open(p: Pen, { skin, line, hide }: Flesh): void {
  const back = hide ?? skin;
  p.shape("M2 -12Q15 -15 25 -11.500Q30.5 -9.5 28.5 -6Q34 -5 33.5 -1Q33 2 30 2.200Q33 4 31 7Q29 9.2 26 8.800Q26.5 12.5 22 13.500Q12 15.5 2 13Z", skin, [["M0 7Q16 9 34 4V20H0Z", under(skin), 0.85], ["M14 -11Q22 -12 26 -9L24 -7Q18 -9 14 -8ZM17 -4Q26 -5 30 -2L28 0Q22 -2 17 -1Z", light(skin, 0.5), 0.6]], 2.6).line("M28.5 -6Q17 -4.5 8 -6M30 2.200Q18 2.5 9 1M26 8.800Q17 9 9 7.5", 1.9, line);
  p.shape(around([-10, 0, 12], [3, -6, 8], [3, 6.5, 7.5]), back, [["M-26 3Q-8 7 14 6V22H-26Z", under(back), 0.8]], 2.9);
  p.shape(limb([[-7, -7], [2, -15.5], [13, -17.5], [20, -13]], [12, 11.5, 9.5, 7.5], [0, 3.5]), skin, [["M-8 -4Q8 -14 22 -12V-4H-8Z", under(skin), 0.6]], 2.6);
  if (hide) { p.shape(limb([[-8, -6], [0, -14], [6, -16.5]], [13.5, 13.5, 12]), hide, [], 2.4); studded(p, [0, 1], 86); }
}
/** Two fingers straight up, and the thumb over the other two: this is how a seal begins. */
function seal(p: Pen, { skin, line, hide }: Flesh, [wx, wy]: Point): void {
  const back = hide ?? skin;
  p.shape(limb([[6.5, -6], [7.5, -30], [8.5, -52]], [12, 11.5, 9.5], [0, 4.5]), skin, [["M0 -60H6V0H0Z", under(skin), 0.7]], 2.6);
  p.shape(limb([[-5, -6], [-5.5, -28], [-4, -47]], [12, 11, 9], [0, 4.5]), skin, [["M-14 -60H-7V0H-14Z", under(skin), 0.7]], 2.6).line("M-10 -22Q-5 -20 0 -22M2 -25Q7.5 -23 13 -25", 1.6, line);
  p.shape(around([wx * 12, wy * 12, 12.5], [-7, -3, 9], [9, -2, 9], [7, 9, 9]), back, [["M-30 4Q-10 2 2 24H-30Z", under(back), 0.8]], 2.9);
  p.shape("M9 -11Q19 -14 21.5 -6.500Q22.5 -2 20 0.500Q24 4 21.5 9Q19 14 12 12Q6 8 7 0Z", skin, [["M4 4Q14 6 26 2V18H4Z", under(skin), 0.8]], 2.6).line("M20 0.500Q14 2 9 0", 1.9, line);
  p.shape(limb([[-14, 5], [-9, -4], [2, -6], [12, -3]], [12.5, 11.5, 10.5, 8], [0, 4]), skin, [["M-20 2Q0 -3 16 1V12H-20Z", under(skin), 0.6]], 2.6);
  if (hide) p.shape(limb([[-14, 6], [-11, -2], [-5, -5]], [14, 13.5, 13]), hide, [], 2.4);
}

/** A great gauntlet, closed. Leather with iron on it, then plates with studs, and then something that could have been a dragon. */
export function gauntlet(p: Pen, look: Pick<PersonLook, "tier" | "colors">, far: boolean, ink = 1): void {
  const { tier, colors: [main, second] } = look, last = tier === 3, c = tier === 1 ? "#c79a62" : tier === 2 ? "#8496be" : "#54283e", hot = last ? "#ff8a3a" : main, k = far ? dark(c, 0.2) : c, iron = far ? dark(last ? "#8a3040" : "#b9c4dc", 0.2) : last ? "#8a3040" : "#b9c4dc", fist = "M-8 -30C6 -47 40 -47 52 -30C63 -13 61 18 50 33C31 45 6 43 -7 30C-13 10 -13 -12 -8 -30Z", cuff = "M-62 -28L-6 -34L0 34L-60 30Z";
  // Out of the knuckles and the elbow
  const spikes = tier === 1 ? [] : last ? ["M44 -34L80 -33L52 -14Z", "M52 -13L88 -6L54 9Z", "M52 12L82 21L44 32Z", "M-52 -26L-82 -44L-34 -31Z"] : ["M46 -30L68 -25L52 -12Z", "M54 -10L74 -2L54 8Z", "M50 13L68 21L44 31Z"];
  if (last) p.add(`<g fill="none" stroke-linejoin="round">${[["#ff6a1e", 12], ["#ffd27a", 7]].map(([s, w]) => [fist, cuff, ...spikes].map((d) => `<path d="${d}" stroke="${s}" stroke-width="${w}"/>`).join("")).join("")}</g>`);
  for (const d of spikes) p.shape(d, last ? "#ffe2a0" : "#eef3ff", [], 2.8 * ink);
  p.shape(cuff, k, [["M-66 5H4V38H-66Z", dark(k, 0.4)], ["M-58 -22L-6 -28V-20L-58 -14Z", light(k, 0.6), 0.8]], 3.6 * ink).line("M-46 -28L-45 28M-25 -30L-23 31", 7.500 * ink, INK).line("M-46 -28L-45 28M-25 -30L-23 31", 4.400, hot);
  p.shape(fist, k, [["M-13 8H66V48H-13Z", dark(k, 0.42)], ["M-2 -33C12 -43 36 -43 46 -30L44 -23C29 -34 14 -34 0 -23Z", light(k, 0.6), 0.85]], 3.8 * ink);
  // A plate over the back of the hand, and the four fingers in front of it
  p.shape("M-4 -24L18 -30L30 -14L29 14L17 30L-4 25L-9 0Z", iron, [["M-14 3H36V36H-14Z", dark(iron, 0.38)], ["M-2 -20L16 -25L22 -17L0 -12Z", "#ffffff", last ? 0.4 : 0.85]], 2.8 * ink).line("M35 -24C44 -22 52 -22 58 -17M35 -5L61 -3M35 13L59 16M35 -35V33", 3.200 * ink);
  if (last) p.line("M-2 -14L8 -6L0 4L10 14", 5.500, "#c2361a").line("M-2 -14L8 -6L0 4L10 14", 2.400, "#ffd27a");
  p.group("translate(14 0)", () => stone(p, 0, 0, tier === 1 ? 7 : 9.500, tier === 1 ? GOLD : last ? main : second, ink));
}

export function drawHand(p: Pen, look: PersonLook, side: "near" | "far"): void {
  const [, [ex, ey], [x, y]] = jointsOf(look, side), far = side === "far", gloved = look.arms === "gloves", bare = gloved ? GLOVE : SKIN[look.skin], skin = far ? dark(bare, 0.2) : bare, { tool } = look;
  const flesh: Flesh = { skin, line: mix(dark(skin, 0.62), "#7a2a20", 0.2), hide: OUTFITS[look.outfit].gloves && !gloved ? (far ? "#2b2133" : "#453544") : null };
  const arm = (Math.atan2(y - ey, x - ex) * 180) / Math.PI, turned = (by: number, size: number, draw: (wrist: Point) => void) => p.group(`translate(${x} ${y}) rotate(${by.toFixed(1)}) scale(${size})`, () => { const a = ((arm + 180 - by) * Math.PI) / 180; draw([Math.cos(a), Math.sin(a)]); });
  const handle = far ? FAR_HANDLE[tool] : HANDLE[tool];
  if (tool === "warden") turned(far ? -68 : -12, 1.12, () => gauntlet(p, look, far));
  else if (tool === "weaver" && !far) turned(4, HAND, (wrist) => seal(p, flesh, wrist));
  else if (handle !== undefined) turned(handle + (far ? 0 : look.pose?.turn ?? 0), HAND, (wrist) => grip(p, flesh, wrist));
  else if (AT_EASE.includes(tool)) turned(arm - 7, HAND, () => open(p, flesh));
  else turned(arm, HAND, () => fist(p, flesh));
}
