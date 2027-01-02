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

/** A great gauntlet, closed. */
function gauntlet(p: Pen, look: PersonLook, far: boolean): void {
  const c = look.tier === 1 ? "#d8b98a" : look.tier === 2 ? "#8b97b4" : "#6a4256", hot = look.tier === 3 ? "#ff9a4a" : look.colors[0], k = far ? dark(c, 0.2) : c;
  p.shape("M-58 -23L-6 -32L0 32L-56 25Z", k, [["M-64 5H4V36H-64Z", dark(k, 0.4)], ["M-54 -18L-6 -26V-18L-54 -11Z", light(k, 0.6), 0.8]], 3.6).line("M-44 -24L-43 24M-24 -27L-22 28", 6, INK).line("M-44 -24L-43 24M-24 -27L-22 28", 3.6, hot);
  p.shape("M-8 -28C6 -44 38 -44 50 -28C60 -12 58 16 48 31C30 42 6 40 -6 28C-12 9 -12 -11 -8 -28Z", k, [["M-12 7H62V44H-12Z", dark(k, 0.4)], ["M-2 -30C12 -40 34 -40 44 -28L42 -21C28 -31 14 -31 0 -21Z", light(k, 0.6), 0.8]], 3.8);
  p.line("M32 -22C41 -20 50 -20 56 -15M32 -4L58 -2M32 13L56 15M32 -33V31", 3).line("M4 -33C11 -11 11 13 4 35", 4.4, hot).dot(20, -2, 8, GOLD, 8, 2.6).dot(22, -4, 3, "#fff3cf");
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
