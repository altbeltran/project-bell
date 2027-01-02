import { chance, resonator, sieve } from "./dsp.ts";

// What a fight is made of: steel, cloth, bones, fire, water, lightning, stone and leaves. Like the voices, each is
// calculated once and then kept. `take` makes every blow a little different from the last one.

type Make = (take: number, rate: number) => Float32Array;
const room = (seconds: number, rate: number) => new Float32Array(Math.ceil(seconds * rate));
/** Rises within `up` seconds and has fallen to a third after `down`. */
const swell = (t: number, up: number, down: number) => (t < 0 ? 0 : t < up ? (t / up) ** 2 : Math.exp(-(t - up) / down));
/** Too much for whatever carries it. This is what makes a blow hard and not only loud. */
const crush = (x: number, k: number) => Math.tanh(x * k) / Math.tanh(Math.min(3, k));
const TAU = Math.PI * 2;

/** Steel that rings: many tones that belong to no scale, two and two so close together that they tremble. */
function ring(d: Float32Array, rate: number, rng: () => number, { at = 0, low, high, tones, length, gain }: { at?: number; low: number; high: number; tones: number; length: number; gain: number }) {
  for (let i = 0; i < tones; i++) {
    const hz = low * (high / low) ** ((i + rng() * 0.8) / tones), g = (gain * (0.45 + rng() * 0.55)) / Math.sqrt(tones), long = length * (0.35 + rng() * 0.8) * (low / hz) ** 0.35;
    for (const f of [hz, hz * (1 + 0.0015 + rng() * 0.004)]) {
      // A tone that turns by itself is quicker to calculate than a sine for every moment
      const turn = 2 * Math.cos((TAU * f) / rate), fade = Math.exp(-1 / (long * rate)), start = Math.round(at * rate);
      let a = Math.sin(-(TAU * f) / rate), b = 0, level = g / 2;
      for (let n = start; n < d.length && level > 0.0002; n++) { const y = turn * b - a; a = b; b = y; level *= fade; d[n]! += y * level; }
    }
  }
}
/** A body that is hit: the deep blow, the slap on it, and the crunch in between. */
function blow(d: Float32Array, rate: number, rng: () => number, { at = 0, deep, snap, long, hard }: { at?: number; deep: number; snap: number; long: number; hard: number }) {
  const slap = sieve(), crunch = sieve(), start = Math.round(at * rate);
  let phase = 0;
  for (let n = start; n < d.length; n++) {
    const t = (n - start) / rate, x = rng() * 2 - 1;
    phase += (TAU * (deep + deep * 4.5 * Math.exp(-t / 0.018))) / rate;
    const body = Math.sin(phase) * Math.exp(-t / long), skin = slap(x, snap * Math.exp(-t / 0.05) + 500, 0.9, rate).band * Math.exp(-t / 0.016) * 3.6, bones = crunch(x * (rng() < 0.3 ? 1 : 0.2), 1150, 1.1, rate).band * swell(t - 0.004, 0.002, 0.05) * 7;
    d[n]! += crush(body * 0.85 + skin + bones, hard) * 0.9;
  }
}
/** Air that is pushed aside. The pitch climbs until it has passed, then falls. */
function rush(d: Float32Array, rate: number, rng: () => number, { at = 0, from, to, long, gain, q = 1.4 }: { at?: number; from: number; to: number; long: number; gain: number; q?: number }) {
  const a = sieve(), b = sieve(), start = Math.round(at * rate), count = Math.round(long * rate);
  for (let i = 0; i < count && start + i < d.length; i++) { const y = i / count, bow = Math.sin(Math.PI * y ** 0.8), x = rng() * 2 - 1, hz = from + (to - from) * bow; d[start + i]! += (a(x, hz, q, rate).band + b(x, hz * 1.9, q * 1.4, rate).band * 0.5) * bow ** 1.6 * gain; }
}

const swing = (heavy: boolean): Make => (take, rate) => {
  const d = room(heavy ? 0.62 : 0.4, rate), rng = chance(take + (heavy ? 40 : 0));
  // The edge whistles, the flat of the blade pushes the air, and the steel sings after it
  rush(d, rate, rng, { from: 700, to: heavy ? 4600 : 6200, long: heavy ? 0.27 : 0.17, gain: 1.5, q: 1.8 }); rush(d, rate, rng, { from: 200, to: heavy ? 900 : 1300, long: heavy ? 0.3 : 0.19, gain: heavy ? 1.1 : 0.6, q: 1 });
  ring(d, rate, rng, { at: heavy ? 0.1 : 0.06, low: 3100, high: 8200, tones: 9, length: heavy ? 0.2 : 0.11, gain: 0.3 });
  return d;
};
/** Two blades: a hard crack, then a long ring of many tones. */
const clash: Make = (take, rate) => {
  const d = room(1.3, rate), rng = chance(take + 80), f = sieve();
  ring(d, rate, rng, { low: 1500, high: 9800, tones: 26, length: 0.34, gain: 1.5 }); ring(d, rate, rng, { at: 0.012, low: 740, high: 2600, tones: 7, length: 0.22, gain: 0.8 });
  for (let n = 0; n < rate * 0.05; n++) d[n]! += f(rng() * 2 - 1, 5200, 0.8, rate).high * Math.exp(-n / rate / 0.006) * 1.6;
  for (let n = 0; n < d.length; n++) d[n] = crush(d[n]!, 1.5);
  return d;
};
/** Steel along steel: a blade leaves its sheath. */
const draw: Make = (take, rate) => {
  const d = room(0.95, rate), rng = chance(take + 120), a = sieve(), b = sieve(), long = 0.3;
  for (let n = 0; n < long * rate; n++) { const t = n / rate, y = t / long, x = (rng() * 2 - 1) * (0.7 + 0.3 * Math.sin(TAU * (90 + 160 * y) * t)); d[n] = (a(x, 2400 + 4200 * y * y, 5, rate).band * 1.2 + b(x, 5200 + 5200 * y, 6, rate).band) * Math.sin(Math.PI * y ** 1.5) * 1.3; }
  ring(d, rate, rng, { at: 0.2, low: 2700, high: 9000, tones: 16, length: 0.32, gain: 0.8 });
  return d;
};
/** A cut that goes through cloth. */
const cut: Make = (take, rate) => {
  const d = room(0.32, rate), rng = chance(take + 160), f = sieve(), g = sieve();
  let tear = 0;
  for (let n = 0; n < d.length; n++) { const t = n / rate, x = rng() * 2 - 1; if (rng() < 0.02 * Math.exp(-t / 0.07)) tear = 1; tear *= 0.985; d[n] = f(x, 7200 * Math.exp(-t / 0.11) + 1500, 1.2, rate).band * swell(t, 0.004, 0.03) * 2 + g(x * tear, 3100, 1.1, rate).band * Math.exp(-t / 0.08) * 1.5; }
  blow(d, rate, rng, { deep: 82, snap: 3400, long: 0.05, hard: 1.2 });
  return d;
};
const punch = (heavy: boolean): Make => (take, rate) => { const d = room(heavy ? 0.75 : 0.36, rate), rng = chance(take + (heavy ? 240 : 200)); blow(d, rate, rng, heavy ? { deep: 46, snap: 2600, long: 0.17, hard: 2.6 } : { deep: 74, snap: 2300, long: 0.07, hard: 1.9 }); if (heavy) blow(d, rate, rng, { at: 0.022, deep: 62, snap: 1500, long: 0.08, hard: 1.4 }); return d; };
/** Teeth and claws: three short tears. */
const maul: Make = (take, rate) => { const d = room(0.34, rate), rng = chance(take + 280); for (let i = 0; i < 3; i++) rush(d, rate, rng, { at: i * 0.036, from: 1600, to: 4400, long: 0.07, gain: 1.6, q: 2.2 }); blow(d, rate, rng, { at: 0.03, deep: 88, snap: 2500, long: 0.05, hard: 1.8 }); return d; };

/** Fire goes up with a thump, roars and flickers. */
const flame = (heavy: boolean): Make => (take, rate) => {
  const long = heavy ? 1.15 : 0.7, d = room(long, rate), rng = chance(take + (heavy ? 360 : 320)), low = sieve(), mid = sieve(), top = sieve();
  let flicker = 0.6, aim = 0.6, crack = 0, phase = 0;
  for (let n = 0; n < d.length; n++) {
    const t = n / rate, x = rng() * 2 - 1, e = swell(t, 0.05, long * 0.3);
    if (n % 700 === 0) aim = 0.25 + rng() * 0.85; flicker += (aim - flicker) * 0.004; if (rng() < 0.0011 * e) crack = 0.6 + rng() * 0.7; crack *= 0.982;
    phase += (TAU * (38 + 90 * Math.exp(-t / 0.05))) / rate;
    d[n] = crush((low(x, 260 + 700 * e, 0.9, rate).low * 2.4 + mid(x, 900 + 1500 * e, 0.8, rate).band * 0.8) * e * (0.5 + flicker * 0.7) + Math.sin(phase) * Math.exp(-t / 0.12) * (heavy ? 1 : 0.6), 1.7) + top(x * crack, 3600, 1, rate).band * 0.9;
  }
  return d;
};
/** A wave that breaks, and the drops that come after it. */
const wave = (heavy: boolean): Make => (take, rate) => {
  const long = heavy ? 1.2 : 0.75, d = room(long, rate), rng = chance(take + (heavy ? 440 : 400)), a = sieve(), b = sieve();
  for (let n = 0; n < d.length; n++) { const t = n / rate, x = rng() * 2 - 1, e = swell(t, 0.035, long * 0.2), foam = swell(t - 0.05, 0.08, long * 0.28); d[n] = a(x, 420 + 2600 * e, 0.8, rate).low * e * 2.2 + b(x, 3000 - 1500 * Math.min(1, t / long), 0.7, rate).band * foam * 0.9; }
  for (let i = 0; i < (heavy ? 26 : 13); i++) {
    // A drop closes over a bubble, and the bubble sings upwards
    const start = Math.round((0.03 + rng() ** 1.4 * long * 0.7) * rate), hz = 420 + rng() * 1500, len = 0.02 + rng() * 0.045, g = 0.1 + rng() * 0.22; let phase = 0;
    for (let n = start; n < d.length && n < start + len * 5 * rate; n++) { const t = (n - start) / rate; phase += (TAU * hz * (1 + (t / len) * 0.35)) / rate; d[n]! += Math.sin(phase) * swell(t, 0.002, len) * g; }
  }
  blow(d, rate, rng, { deep: 58, snap: 900, long: heavy ? 0.13 : 0.07, hard: 1.1 });
  return d;
};
/** Lightning: a crack that hurts, a buzz that jumps from place to place, and thunder. */
const bolt = (heavy: boolean): Make => (take, rate) => {
  const long = heavy ? 1.4 : 0.6, d = room(long, rate), rng = chance(take + (heavy ? 520 : 480)), a = sieve(), b = sieve(), c = sieve();
  let hz = 120, phase = 0, on = 1, thunder = 0;
  for (let n = 0; n < d.length; n++) {
    const t = n / rate, x = rng() * 2 - 1;
    if (rng() < 0.0035) { hz = 70 + rng() * 210; on = rng() < 0.72 ? 1 : 0.08; }
    phase = (phase + hz / rate) % 1; if (n % 900 === 0) thunder = 0.4 + rng() * 0.6;
    const buzz = (phase < 0.12 ? 1 : -0.14) * on * Math.exp(-t / (heavy ? 0.2 : 0.12));
    d[n] = crush(a(x, 9000 * Math.exp(-t / 0.05) + 900, 0.6, rate).band * Math.exp(-t / 0.028) * 3 + b(buzz + x * 0.35 * Math.abs(buzz), 3400, 0.8, rate).band * 2.4, 2) + (heavy ? c(x, 210 + 260 * Math.exp(-t / 0.2), 0.7, rate).low * swell(t - 0.06, 0.06, 0.3) * thunder * 3.2 : 0);
  }
  return d;
};
/** Rock that breaks: a deep blow, and pieces of different sizes that bounce. */
const rock = (heavy: boolean): Make => (take, rate) => {
  const long = heavy ? 1.2 : 0.65, d = room(long, rate), rng = chance(take + (heavy ? 600 : 560)), f = sieve();
  blow(d, rate, rng, { deep: heavy ? 36 : 52, snap: 1300, long: heavy ? 0.24 : 0.12, hard: 2.4 });
  for (let n = 0; n < d.length; n++) { const t = n / rate; d[n]! += f((rng() * 2 - 1) * (rng() < 0.2 ? 1 : 0.15), 420 + 500 * Math.exp(-t / 0.1), 0.8, rate).band * swell(t, 0.01, long * 0.2) * 2.6; }
  for (let i = 0; i < (heavy ? 20 : 9); i++) {
    const box = [resonator(), resonator()], start = Math.round((0.04 + rng() ** 1.3 * long * 0.6) * rate), hz = 260 + rng() ** 2 * 1900, g = (0.15 + rng() * 0.45) * (1 - start / d.length);
    box[0]!.tune(hz, 60, rate); box[1]!.tune(hz * 2.3, 120, rate);
    for (let n = 0; n < 0.06 * rate && start + n < d.length; n++) { const k = n < 40 ? rng() * 2 - 1 : 0; d[start + n]! += (box[0]!.pass(k) * 12 + box[1]!.pass(k) * 8) * g * 0.11; }
  }
  return d;
};
/** Wind with an edge: many thin cuts, and leaves. */
const gale = (heavy: boolean): Make => (take, rate) => {
  const long = heavy ? 0.95 : 0.55, d = room(long, rate), rng = chance(take + (heavy ? 680 : 640)), count = heavy ? 9 : 5;
  rush(d, rate, rng, { from: 260, to: 1500, long: long * 0.85, gain: 1.1, q: 1.3 });
  for (let i = 0; i < count; i++) rush(d, rate, rng, { at: 0.02 + (i / count) * long * 0.55, from: 2300 + rng() * 1500, to: 5200 + rng() * 3200, long: 0.06 + rng() * 0.05, gain: 1.1 + rng() * 0.5, q: 3 });
  blow(d, rate, rng, { at: 0.02, deep: 78, snap: 3000, long: 0.05, hard: 1.2 });
  return d;
};
/** Somebody is gone in a cloud of smoke. */
const vanish: Make = (take, rate) => { const d = room(0.5, rate), rng = chance(take + 720), f = sieve(); let phase = 0; for (let n = 0; n < d.length; n++) { const t = n / rate; phase += (TAU * (70 + 260 * Math.exp(-t / 0.02))) / rate; d[n] = Math.sin(phase) * Math.exp(-t / 0.05) * 0.8 + f(rng() * 2 - 1, 500 + 2600 * Math.exp(-t / 0.07), 0.7, rate).low * swell(t, 0.008, 0.09) * 2.2; } rush(d, rate, rng, { at: 0.03, from: 500, to: 2600, long: 0.24, gain: 0.7 }); return d; };
/** Strength that gathers: a hum of many tones that climbs, with sparks in it. */
const surge: Make = (take, rate) => {
  const d = room(1.25, rate), rng = chance(take + 760), f = sieve(), phases = [0, 0.3, 0.6, 0.1, 0.8]; let spark = 0;
  for (let n = 0; n < d.length; n++) {
    const t = n / rate, y = Math.min(1, t / 0.85), e = y ** 1.6 * (t < 0.85 ? 1 : Math.exp(-(t - 0.85) / 0.09)), hz = 82 * 2 ** (y * 1.35), x = rng() * 2 - 1; let hum = 0;
    [1, 1.503, 2.01, 3.02, 4.98].forEach((k, i) => { phases[i] = (phases[i]! + (hz * k) / rate) % 1; hum += (Math.abs(phases[i]! * 2 - 1) * 2 - 1) / (1 + i * 0.6); });
    if (rng() < 0.0016 * e) spark = 1; spark *= 0.96;
    d[n] = (hum * (0.5 + 0.18 * Math.sin(TAU * (7 + 16 * y) * t)) * 0.6 + f(x, 500 + 4200 * y * y, 1.6, rate).band * 0.9) * e + x * spark * 0.3;
  }
  return d;
};
/** A body on the ground: twice, because nobody falls all at once. */
const thud: Make = (take, rate) => { const d = room(0.6, rate), rng = chance(take + 800); blow(d, rate, rng, { deep: 50, snap: 700, long: 0.09, hard: 1.8 }); blow(d, rate, rng, { at: 0.12, deep: 66, snap: 600, long: 0.05, hard: 1 }); rush(d, rate, rng, { at: 0.02, from: 300, to: 1200, long: 0.3, gain: 0.5 }); return d; };

export const FOLEY = {
  swing: swing(false), swingHard: swing(true), clash, draw, cut, punch: punch(false), punchHard: punch(true), maul, vanish, surge, thud,
  ember: flame(false), emberHard: flame(true), tide: wave(false), tideHard: wave(true), storm: bolt(false), stormHard: bolt(true), stone: rock(false), stoneHard: rock(true), thorn: gale(false), thornHard: gale(true),
} satisfies Record<string, Make>;
export type FoleyId = keyof typeof FOLEY;
