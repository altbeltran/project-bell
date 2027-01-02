// The plan of Kagaribi, 1600 × 900. art/scenes.ts paints the village from it, and stage/village.ts lets people walk through it,
// so that everybody stays on the road, and smoke rises where a chimney is.

type Spot = readonly [x: number, y: number];

/** The canal, from the foot of the falls to the wall in front: its middle, and how wide it is there. */
export const CANAL: readonly (readonly [x: number, y: number, w: number])[] = [
  [1030, 256, 34], [1034, 318, 36], [1050, 372, 40], [1074, 432, 44], [1091, 500, 48], [1095, 570, 52], [1086, 640, 54], [1062, 706, 58], [1024, 768, 60], [984, 820, 60], [968, 856, 62], [958, 920, 66],
];
/** Red bridges: middle, length, and how high they arch. */
export const BRIDGES = [{ x: 1063, y: 406, w: 104, rise: 13 }, { x: 1060, y: 720, w: 138, rise: 18 }] as const;

/** The road around the arena. It closes, and everybody uses it. */
export const RING = [[1120, 412], [1174, 446], [1190, 520], [1182, 616], [1152, 690], [1118, 721], [1004, 722], [860, 742], [716, 738], [640, 706], [584, 656], [540, 604], [524, 548], [546, 488], [604, 448], [690, 424], [790, 407], [900, 402], [1006, 406]] as const satisfies readonly Spot[];
/** Everything that is paved: the roads with how wide they are, and the squares before the houses. */
export const ROADS: readonly { points: readonly Spot[]; width: number; closed?: true }[] = [
  { points: RING, width: 46, closed: true },
  { points: [[1118, 721], [1140, 752], [1146, 800], [1145, 850]], width: 50 },
  { points: [[584, 656], [520, 642], [440, 664], [340, 676], [220, 676], [100, 690], [-40, 712]], width: 40 },
  { points: [[716, 738], [640, 790], [540, 806], [380, 806], [230, 812], [90, 798], [-40, 790]], width: 34 },
  { points: [[640, 440], [638, 424]], width: 40 }, { points: [[878, 404], [878, 372]], width: 60 },
  { points: [[1120, 412], [1150, 416], [1166, 396]], width: 40 },
  { points: [[1178, 446], [1290, 458], [1400, 456], [1500, 462], [1640, 470]], width: 34 },
  { points: [[1182, 622], [1270, 664], [1400, 676], [1520, 678], [1640, 672]], width: 38 },
];
export const SQUARES = [{ x: 330, y: 668, rx: 104, ry: 27 }, { x: 878, y: 398, rx: 96, ry: 20 }, { x: 1140, y: 752, rx: 60, ry: 22, mark: "#c9653a" }, { x: 638, y: 424, rx: 60, ry: 15 }] as const;
/** Ways for people. Whoever comes to a `door` goes in, and comes out again after a while. At other ends they look around and turn back. */
export const ROUTES = {
  /** From the gate over the bridge, past the arena and into the Mission Hall. */
  hall: { way: [[1145, 850], [1143, 790], [1140, 748], [1118, 721], [1004, 722], [860, 742], [716, 738], [640, 706], [584, 656], [520, 642], [440, 660], [360, 654], [316, 624]], doors: [true, true] },
  /** From the academy to the market. */
  market: { way: [[638, 428], [690, 424], [752, 406], [800, 398]], doors: [true, false] },
  /** From the kilns to the gate. */
  forge: { way: [[1500, 679], [1400, 676], [1280, 664], [1190, 630], [1156, 690], [1140, 748], [1143, 790], [1145, 850]], doors: [false, true] },
  /** From the elder's hall to the house that is not finished. */
  terrace: { way: [[1162, 398], [1152, 418], [1180, 446], [1290, 458], [1392, 456]], doors: [true, false] },
} as const satisfies Record<string, { way: readonly Spot[]; doors: readonly [boolean, boolean] }>;

/** Where the leaders and the player stand, and how tall they are. */
export const PLACES: Record<"homare" | "sae" | "doju" | "self", readonly [x: number, y: number, tall: number]> = { homare: [1138, 452, 80], sae: [392, 692, 92], doju: [838, 752, 98], self: [950, 748, 110] };
/** People look larger the closer they are. */
export const tallAt = (y: number): number => 66 + (y - 390) * 0.082;

/** Smoke: where it rises, and how thick it is. */
export const SMOKE: readonly (readonly [x: number, y: number, size: number])[] = [[1280, 432, 11], [1604, 436, 10], [456, 634, 7]];
/** The ridge of the roof on your house, where a cat likes to sit. */
export const PERCH = [232, 641] as const;
/** The falls behind the wall: how much of them can be seen above it. */
export const FALLS = { x: 1033, top: 168, bottom: 206, w: 26 } as const;
/** The arena. The poles of its pennants stand all around the ridge. */
export const ARENA = { x: 826, y: 588, r: 190 } as const;
/** The tops of the poles that town.ts sets on its ridge: every second corner of 22. */
export const polesOf = (): Spot[] => Array.from({ length: 11 }, (_, i) => { const a = Math.PI / 2 + Math.PI / 22 - (i / 11) * Math.PI * 2, { x, y, r } = ARENA; return [x + Math.cos(a) * r * 0.88, y + Math.sin(a) * r * 0.88 * 0.56 - r * (0.39 * 0.83 + 0.16)]; });
/** The climbing kilns, in whose mouths a fire burns. */
export const KILNS = { x: 1462, y: 626, count: 5, dx: 33, dy: -22, size: 42 } as const;

export interface Step { x: number; y: number; /** Which way the road goes. */ dx: number; dy: number }
/** Points on a round line through all of these, one every `step`. With `closed` it comes back to the first one. */
export function walkAlong(pts: readonly Spot[], step: number, closed = false): Step[] {
  const at = (i: number): Spot => (closed ? pts[(i + pts.length) % pts.length]! : pts[Math.max(0, Math.min(pts.length - 1, i))]!), out: Step[] = [];
  let [px, py] = pts[0]!, left = 0;
  for (let i = 0; i < (closed ? pts.length : pts.length - 1); i++) for (let k = 1; k <= 24; k++) {
    const [a, b, c, e] = [at(i - 1), at(i), at(i + 1), at(i + 2)], t = k / 24, f = (j: 0 | 1) => 0.5 * (2 * b[j] + (c[j] - a[j]) * t + (2 * a[j] - 5 * b[j] + 4 * c[j] - e[j]) * t * t + (3 * b[j] - a[j] - 3 * c[j] + e[j]) * t ** 3);
    const x = f(0), y = f(1), long = Math.hypot(x - px, y - py) || 1e-6;
    for (left += long; left >= step; left -= step) out.push({ x: x - ((x - px) * (left - step)) / long, y: y - ((y - py) * (left - step)) / long, dx: (x - px) / long, dy: (y - py) / long });
    px = x; py = y;
  }
  return out;
}
