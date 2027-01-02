// The instruments of the music. Each is calculated from how the real one makes its sound: a string that is plucked and
// loses its strength, a skin that gives way, breath over the edge of a flute. Nothing is a recording, and nothing is
// licensed from anybody. All of this runs while the game is developed, so it may take its time.

export const RATE = 48000;
export type Mono = Float32Array<ArrayBuffer>;
export interface Stereo { readonly l: Mono; readonly r: Mono }
/** One note: when it begins and how long it lasts in seconds, its pitch as a MIDI number, and how hard it is played. */
export interface Note { readonly at: number; readonly long: number; readonly pitch: number; readonly hard: number; /** Comes up from below. */ readonly slide?: boolean; readonly short?: boolean }

export const hz = (pitch: number): number => 440 * 2 ** ((pitch - 69) / 12);
/** Chance that is the same every time, so that a piece only changes when somebody changes it. */
export function dice(name: string): () => number {
  let s = [...name].reduce((h, c) => Math.imul(h ^ c.charCodeAt(0), 16777619), 2166136261) >>> 0;
  return () => { s = (s + 0x6d2b79f5) >>> 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
const TAU = Math.PI * 2, samples = (seconds: number): number => Math.max(1, Math.round(seconds * RATE)), near = (ms: number): number => 1 - Math.exp(-1 / ((ms / 1000) * RATE));

// ───────────── Filters ─────────────

export type Shape = "low" | "high" | "band" | "peak" | "shelf";
/** The usual filter with two poles. `gain` in decibels is for peaks and shelves. */
export class Filter {
  private b0 = 1; private b1 = 0; private b2 = 0; private a1 = 0; private a2 = 0; private x1 = 0; private x2 = 0; private y1 = 0; private y2 = 0;
  constructor(shape: Shape, f: number, q = 0.707, gain = 0) { this.tune(shape, f, q, gain); }
  tune(shape: Shape, f: number, q = 0.707, gain = 0): void {
    const w = (TAU * Math.min(f, RATE * 0.46)) / RATE, c = Math.cos(w), s = Math.sin(w), al = s / (2 * q), A = 10 ** (gain / 40), r = 2 * Math.sqrt(A) * al;
    const [b0, b1, b2, a0, a1, a2] = shape === "low" ? [(1 - c) / 2, 1 - c, (1 - c) / 2, 1 + al, -2 * c, 1 - al] : shape === "high" ? [(1 + c) / 2, -1 - c, (1 + c) / 2, 1 + al, -2 * c, 1 - al]
      : shape === "band" ? [al, 0, -al, 1 + al, -2 * c, 1 - al] : shape === "peak" ? [1 + al * A, -2 * c, 1 - al * A, 1 + al / A, -2 * c, 1 - al / A]
      : [A * (A + 1 + (A - 1) * c + r), -2 * A * (A - 1 + (A + 1) * c), A * (A + 1 + (A - 1) * c - r), A + 1 - (A - 1) * c + r, 2 * (A - 1 - (A + 1) * c), A + 1 - (A - 1) * c - r];
    this.b0 = b0! / a0!; this.b1 = b1! / a0!; this.b2 = b2! / a0!; this.a1 = a1! / a0!; this.a2 = a2! / a0!;
  }
  step(x: number): number { const y = this.b0 * x + this.b1 * this.x1 + this.b2 * this.x2 - this.a1 * this.y1 - this.a2 * this.y2; this.x2 = this.x1; this.x1 = x; this.y2 = this.y1; this.y1 = y; return y; }
  run(x: Mono): Mono { for (let i = 0; i < x.length; i++) x[i] = this.step(x[i]!); return x; }
}
/** Resonances beside each other, added to what comes in. */
function body(x: Mono, tones: readonly (readonly [f: number, q: number, gain: number])[], dry = 1): Mono {
  const out = new Float32Array(x.length); for (let i = 0; i < x.length; i++) out[i] = x[i]! * dry;
  for (const [f, q, gain] of tones) { const b = new Filter("band", f, q); for (let i = 0; i < x.length; i++) out[i]! += b.step(x[i]!) * gain; }
  return out;
}
const fade = (x: Mono, seconds: number): Mono => { const n = Math.min(x.length, samples(seconds)); for (let i = 0; i < n; i++) x[x.length - 1 - i]! *= i / n; return x; };

// ───────────── Strings that are plucked ─────────────

interface Pluck { /** Seconds until it has died away, for a middle D. */ readonly ring: number; /** 0 is dull, 1 is bright. */ readonly bright: number; /** Where it is struck: small is close to the bridge. */ readonly place: number; /** Semitones over time. */ readonly bend?: (t: number) => number }
/** A burst of noise that runs up and down the string and loses its sharpness with every round. */
function wire(pitch: number, seconds: number, hard: number, chance: () => number, { ring, bright, place, bend }: Pluck): Mono {
  const out = new Float32Array(samples(seconds)), f = hz(pitch), round = RATE / f, soft = 0.5 - 0.42 * bright, last = ring * (293 / f) ** 0.5, keep = 10 ** (-3 / (f * last)), burst = Math.ceil(round), first = new Float32Array(burst);
  let low = 0; const open = 0.18 + 0.75 * bright * (0.35 + 0.65 * hard);
  for (let i = 0; i < burst; i++) first[i] = low += (chance() * 2 - 1 - low) * open;
  const middle = first.reduce((a, b) => a + b, 0) / burst, gap = Math.max(1, Math.round(burst * place));
  for (let i = 0; i < out.length; i++) {
    let y = i < burst + gap ? ((i < burst ? first[i]! - middle : 0) - (i >= gap ? first[i - gap]! - middle : 0)) * 0.7 : 0;
    const d = (bend ? round * 2 ** (-bend(i / RATE) / 12) : round) - soft, k = Math.floor(d), u = d - k, n = i - k;
    if (n >= 3) {
      // Four points and a curve through them, so that high notes are in tune and do not die too early
      const at = (j: number) => { const a = out[j + 1] ?? 0, b = out[j]!, c = out[j - 1]!, e = out[j - 2] ?? 0; return a * (-u * (u - 1) * (u - 2)) / 6 + b * ((u + 1) * (u - 1) * (u - 2)) / 2 + c * (-(u + 1) * u * (u - 2)) / 2 + e * ((u + 1) * u * (u - 1)) / 6; };
      y += keep * ((1 - soft) * at(n) + soft * at(n - 1));
    }
    out[i] = y;
  }
  return out;
}
const letGo = (x: Mono, after: number, ms = 60): Mono => { const k = Math.exp(-1 / ((ms / 1000) * RATE)); let g = 1; for (let i = samples(after); i < x.length; i++) x[i]! *= g *= k; return x; };
const sum = (...all: readonly Mono[]): Mono => { const out = new Float32Array(Math.max(...all.map((x) => x.length))); for (const x of all) for (let i = 0; i < x.length; i++) out[i]! += x[i]!; return out; };

/** Silk over a long hollow board. Two strings in one: each swings up and down as well as sideways, and not quite equally fast. */
export function koto({ pitch, long, hard, slide }: Note, chance: () => number): Mono {
  const ring = 3.4, seconds = Math.min(4.5, long + 2.2), bend = slide ? (t: number) => -2 * Math.exp(-t / 0.05) : undefined, more = { place: 0.11, ...(bend && { bend }) };
  const x = sum(wire(pitch, seconds, hard, chance, { ring, bright: 0.72, ...more }), wire(pitch + 0.012, seconds, hard, chance, { ring: ring * 0.45, bright: 0.9, ...more }));
  return fade(body(x, [[190, 2.5, 0.5], [430, 3, 0.45], [1150, 2, 0.35], [3100, 1.5, 0.4]], 0.8), 0.3);
}
/** Three strings over a drum of skin, struck with a large pick that hits the skin as well. */
export function shamisen({ pitch, long, hard, slide, short }: Note, chance: () => number): Mono {
  const seconds = Math.min(1.5, Math.max(0.35, long + 0.35)), x = wire(pitch, seconds, hard, chance, { ring: short ? 0.35 : 1.15, bright: 0.86, place: 0.07, ...(slide && { bend: (t: number) => -2 * Math.exp(-t / 0.035) }) });
  const click = new Filter("band", 2600, 0.8), skin = hz(57) * (0.96 + chance() * 0.08);
  for (let i = 0; i < x.length; i++) {
    const t = i / RATE, s = x[i]!;
    // The lowest string touches the neck and buzzes
    x[i] = s + 0.16 * Math.tanh(s * 7) * Math.exp(-t / 0.25) + (t < 0.05 ? click.step(chance() * 2 - 1) * Math.exp(-t / 0.006) * 1.3 * hard : 0) + Math.sin(TAU * skin * t) * Math.exp(-t / 0.028) * 0.5 * hard;
  }
  return fade(letGo(body(new Filter("high", 130).run(x), [[310, 2.2, 0.9], [720, 2.5, 0.8], [1700, 2, 0.6], [3600, 1.5, 0.5]], 0.55), long, 90), 0.05);
}
/** A thick string that is heard and felt. */
export function bass({ pitch, long, hard }: Note, chance: () => number): Mono {
  const seconds = long + 0.18, x = wire(pitch, seconds, hard, chance, { ring: 2.2, bright: 0.5, place: 0.16 }), f = hz(pitch);
  for (let i = 0; i < x.length; i++) { const t = i / RATE; x[i] = Math.tanh(x[i]! * 1.5 + Math.sin(TAU * f * t) * 0.55 * Math.min(1, t / 0.006) * Math.exp(-t / 1.6)); }
  return fade(letGo(new Filter("low", 2400).run(x), long * 0.94, 45), 0.03);
}
/** What goes into the amplifier. `short` is muted with the palm of the hand. */
export const steelString = ({ pitch, long, hard, short }: Note, chance: () => number): Mono => fade(letGo(wire(pitch, short ? Math.min(0.32, long + 0.08) : long + 0.12, hard, chance, { ring: short ? 0.5 : 6, bright: short ? 0.34 : 0.62, place: 0.13 }), long * 0.95, short ? 18 : 50), 0.02);

const TAPS = Float64Array.from({ length: 65 }, (_, i) => { const n = i - 32, x = n / 4; return (n ? Math.sin(Math.PI * x * 0.9) / (Math.PI * x * 0.9) : 1) * (0.42 + 0.5 * Math.cos((Math.PI * n) / 33) + 0.08 * Math.cos((TAU * n) / 33)); });
const TAPSUM = TAPS.reduce((a, b) => a + b, 0);
/** An amplifier turned up too far, and the box in front of it. Worked out at four times the speed, or it would whistle. */
export function amplifier(x: Mono, drive: number): Mono {
  new Filter("high", 95).run(x); new Filter("peak", 750, 0.8, 4).run(x);
  const wide = new Float32Array(x.length * 4), out = new Float32Array(x.length);
  for (let i = 0; i < wide.length; i++) { let s = 0; for (let k = (4 - (i % 4)) % 4; k < 65; k += 4) { const j = (i + k - 32) >> 2; if (j >= 0 && j < x.length) s += TAPS[k]! * x[j]!; } wide[i] = s * 4 / TAPSUM; }
  for (let i = 0; i < wide.length; i++) { const v = wide[i]! * drive; wide[i] = Math.tanh(v + 0.18) - 0.178 + 0.25 * Math.tanh(v * 0.3); }
  for (let i = 0; i < out.length; i++) { let s = 0; const m = i * 4; for (let k = 0; k < 65; k++) { const j = m + k - 32; if (j >= 0 && j < wide.length) s += TAPS[k]! * wide[j]!; } out[i] = s / TAPSUM; }
  for (const f of [new Filter("high", 85), new Filter("low", 4700, 0.8), new Filter("low", 5600), new Filter("peak", 120, 1, 3), new Filter("peak", 420, 0.9, -4), new Filter("peak", 2500, 1.1, 4)]) f.run(out);
  return out;
}

// ───────────── Breath and bow: whole phrases, because one note grows out of the other ─────────────

interface Line { readonly pitch: Float32Array; readonly loud: Float32Array; /** Seconds since the last note began. */ readonly since: Float32Array }
/** Where a player is at every moment: on which pitch, and how loud. */
function play(notes: readonly Note[], seconds: number, { glide, attack, release, dip, short }: { glide: number; attack: number; release: number; dip: number; short: number }): Line {
  const n = samples(seconds), pitch = new Float32Array(n), loud = new Float32Array(n), since = new Float32Array(n), up = near(attack), down = near(release), turn = near(glide), slow = near(95);
  let k = -1, p = notes[0]?.pitch ?? 60, a = 0;
  for (let i = 0; i < n; i++) {
    const t = i / RATE; while (k + 1 < notes.length && notes[k + 1]!.at <= t) { const was = notes[k], now = notes[++k]!; if (now.slide) p = now.pitch - 2; else if (!was || was.at + was.long < now.at - 0.03) p = now.pitch; }
    const now = notes[k], age = now ? t - now.at : 9, end = now ? (now.short ? Math.max(0.07, now.long * short) : now.long) : 0, on = now && age < end;
    // Between two notes of one breath it gets a little quieter, and never silent
    const goal = on ? now.hard * (1 - dip * Math.exp(-age / 0.035) * (k ? 1 : 0)) : 0;
    a += (goal - a) * (goal > a ? up : down);
    if (now) p += (now.pitch - p) * (now.slide && age < 0.4 ? slow : turn);
    pitch[i] = p; loud[i] = a; since[i] = age;
  }
  return { pitch, loud, since };
}

/** A flute of bamboo. `air` is how much of the breath is heard beside the tone. */
export function flute(notes: readonly Note[], seconds: number, chance: () => number, { air = 1, bright = 1 } = {}): Mono {
  const { pitch, loud, since } = play(notes, seconds, { glide: 14, attack: 38, release: 75, dip: 0.34, short: 0.6 }), out = new Float32Array(pitch.length);
  let turn = 0, shake = 0, drift = 0, b1 = 0, b2 = 0, c1 = 0, c2 = 0;
  for (let i = 0; i < out.length; i++) {
    const a = loud[i]!, age = since[i]!;
    drift += ((chance() - 0.5) * 0.5 - drift) * 0.00012; shake += (4.9 + drift * 4) / RATE;
    const wave = Math.sin(TAU * shake) * Math.min(1, Math.max(0, age - 0.18) / 0.45), f = hz(pitch[i]! + wave * 0.2 + drift - 0.25 * Math.exp(-age / 0.03));
    turn += f / RATE; if (turn > 1) turn -= 1;
    const w = TAU * turn, b = a * bright, tone = Math.sin(w) + (0.16 + 0.24 * b) * Math.sin(2 * w + 0.4) + (0.08 + 0.2 * b) * Math.sin(3 * w + 1.1) + 0.07 * b * Math.sin(4 * w) + 0.05 * b * Math.sin(5 * w + 0.7);
    // Breath is noise that the pipe colours with its own pitch
    const n = chance() * 2 - 1, g = 2 * Math.sin((Math.PI * Math.min(f, 9000)) / RATE), h = 2 * Math.sin((Math.PI * Math.min(f * 2.01, 9000)) / RATE);
    b2 += g * b1; b1 += g * (n - b2 - 0.22 * b1); c2 += h * c1; c1 += h * (n - c2 - 0.3 * c1);
    out[i] = a * (tone * (0.86 + 0.1 * wave) + air * (0.05 + 0.3 * Math.exp(-age / 0.03)) * (b1 * 1.1 + c1 * 0.6 + n * 0.1));
  }
  return new Filter("high", 180).run(out);
}

export type Section = "strings" | "horns" | "choir";
/** Formants of an open "ah", sung by men and women together. */
const AH = [[680, 7, 1], [1130, 9, 0.62], [2650, 14, 0.34], [3100, 15, 0.22]] as const;
const DESKS: Record<Section, { players: number; apart: number; shake: number; glide: number; attack: number; release: number; dip: number }> = {
  strings: { players: 8, apart: 0.11, shake: 0.1, glide: 22, attack: 70, release: 130, dip: 0.3 },
  horns: { players: 4, apart: 0.05, shake: 0.03, glide: 16, attack: 45, release: 90, dip: 0.4 },
  choir: { players: 9, apart: 0.16, shake: 0.17, glide: 45, attack: 150, release: 260, dip: 0.15 },
};
/** Many people who play or sing the same, each a little differently, from left to right. */
export function ensemble(section: Section, notes: readonly Note[], seconds: number, chance: () => number, { swell = 1, bright = 1 } = {}): Stereo {
  const d = DESKS[section], line = play(notes, seconds, { ...d, attack: d.attack * swell, short: 0.5 }), { pitch, loud, since } = line, n = pitch.length, l = new Float32Array(n), r = new Float32Array(n);
  for (let v = 0; v < d.players; v++) {
    const place = d.players > 1 ? v / (d.players - 1) : 0.5, side = (((v * 5) % d.players) / Math.max(1, d.players - 1)) * 1.5 - 0.75, off = (place - 0.5) * 2 * d.apart + (chance() - 0.5) * 0.03, rate = 4.8 + chance() * 1.5, left = Math.cos(((side + 1) * Math.PI) / 4), right = Math.sin(((side + 1) * Math.PI) / 4), late = Math.round(chance() * 0.014 * RATE);
    let turn = chance(), shake = chance(), drift = 0, step = 0;
    for (let i = late; i < n; i++) {
      const j = i - late, a = loud[j]!; if (a < 1e-4) continue;
      // Nobody hears that the pitch is looked up only three thousand times a second
      if (i % 16 === 0 || !step) { drift += ((chance() - 0.5) * 3 - drift) * 0.001; shake += (rate * 16) / RATE; step = hz(pitch[j]! + off + drift * 0.15 + Math.sin(TAU * shake) * d.shake * Math.min(1, since[j]! / 0.5)) / RATE; }
      turn += step; if (turn >= 1) turn -= 1;
      // A saw with rounded corners, or its overtones would come back as false notes
      let s = 2 * turn - 1; if (turn < step) { const x = turn / step; s -= x + x - x * x - 1; } else if (turn > 1 - step) { const x = (turn - 1) / step; s -= x * x + x + x + 1; }
      l[i]! += s * a * left; r[i]! += s * a * right;
    }
  }
  for (const x of [l, r]) {
    if (section === "choir") { const air = new Filter("high", 2500); new Filter("low", 2200, 0.6).run(x); const sung = body(x, AH, 0.1); for (let i = 0; i < n; i++) x[i] = sung[i]! + air.step(chance() * 2 - 1) * (loud[i] ?? 0) * 0.02; continue; }
    // The louder, the brighter. That is what makes strings and horns sound alive
    const one = new Filter("low", 2000), two = new Filter("low", 2000, 0.6), horns = section === "horns";
    for (let i = 0; i < n; i++) { if (i % 32 === 0) { const a = Math.min(1, loud[i]!), f = (horns ? 260 + 2900 * a * a : 900 + 4200 * a) * bright * (1 + 0.5 * Math.exp(-since[i]! / 0.05)); one.tune("low", f, horns ? 0.9 : 0.7); two.tune("low", f * 1.5, 0.6); } x[i] = two.step(one.step(x[i]!)); }
    for (const f of horns ? [new Filter("peak", 480, 1, 3), new Filter("peak", 1300, 1.2, 2)] : [new Filter("high", 110), new Filter("peak", 290, 1.2, 2), new Filter("peak", 1100, 1, 1.5), new Filter("peak", 2900, 1.5, 2)]) f.run(x);
  }
  return { l, r };
}

// ───────────── What is struck ─────────────

/** A skin swings in several ways at once, and only the lowest is a note. */
const SKIN = [[1, 1, 1], [1.594, 0.55, 0.6], [2.136, 0.38, 0.45], [2.296, 0.3, 0.38], [2.653, 0.24, 0.3], [2.918, 0.18, 0.26], [3.6, 0.12, 0.2]] as const;
const skin = (f: number, seconds: number, hard: number, chance: () => number, { give = 0.3, stick = 0.5, tone = 1800, push = 1.6 } = {}): Mono => {
  const out = new Float32Array(samples(seconds * 1.5)), noise = new Filter("low", tone, 0.8), turns = SKIN.map(() => 0), f0 = f * (0.985 + chance() * 0.03);
  for (let i = 0; i < out.length; i++) {
    const t = i / RATE, sag = 1 + give * hard * Math.exp(-t / 0.028); let s = 0;
    SKIN.forEach(([ratio, gain, long], k) => { turns[k]! += (f0 * ratio * sag) / RATE; s += Math.sin(TAU * turns[k]!) * gain * Math.exp((-t * 4.2) / (seconds * long)); });
    out[i] = Math.tanh((s * 0.62 * Math.min(1, t / 0.0012) + noise.step(chance() * 2 - 1) * stick * 3 * Math.exp(-t / 0.011)) * push * hard) / push;
  }
  return fade(out, 0.03);
};
export const DRUMS = {
  /** The great drum that needs two people to carry it. */
  great: (h: number, c: () => number) => skin(54, 1.25, h, c, { give: 0.42, stick: 0.35, tone: 900, push: 2.2 }),
  /** The one that walks. */
  taiko: (h: number, c: () => number) => skin(92, 0.5, h, c, { give: 0.34, stick: 0.55, tone: 2200 }),
  high: (h: number, c: () => number) => skin(146, 0.32, h, c, { give: 0.26, stick: 0.6, tone: 3200 }),
  /** Small, and laced so tightly that it cracks. */
  shime: (h: number, c: () => number) => new Filter("high", 260).run(skin(410, 0.1, h, c, { give: 0.12, stick: 1.1, tone: 7800, push: 1.3 })),
  /** All of them on the second and the fourth beat. */
  crack: (h: number, c: () => number) => { const x = sum(skin(185, 0.2, h, c, { give: 0.3, stick: 0.9, tone: 5200, push: 2 }), DRUMS.hiss(h, c, 0.16, 1500, 0.9)); return x; },
  /** The stick on the rim. */
  rim: (h: number, c: () => number) => { const out = new Float32Array(samples(0.09)), f = 880 * (0.98 + c() * 0.04); for (let i = 0; i < out.length; i++) { const t = i / RATE; out[i] = h * (Math.sin(TAU * f * t) * Math.exp(-t / 0.012) + 0.6 * Math.sin(TAU * f * 2.41 * t) * Math.exp(-t / 0.007) + 0.35 * Math.sin(TAU * f * 4.2 * t) * Math.exp(-t / 0.004)); } return fade(out, 0.01); },
  /** A shaker of rice. */
  rice: (h: number, c: () => number) => DRUMS.hiss(h * 0.7, c, 0.07, 6200, 0.5, 0.012),
  /** A little gong held in the hand. */
  kane: (h: number, c: () => number) => { const out = new Float32Array(samples(0.7)), f = 1460 * (0.995 + c() * 0.01); for (let i = 0; i < out.length; i++) { const t = i / RATE; out[i] = h * 0.4 * ([[1, 1, 0.3], [1.506, 0.7, 0.2], [2.31, 0.55, 0.14], [3.12, 0.4, 0.09], [4.5, 0.25, 0.05]] as const).reduce((s, [r, g, d]) => s + g * Math.sin(TAU * f * r * t) * Math.exp(-t / d), 0); } return fade(out, 0.1); },
  hiss: (h: number, c: () => number, seconds: number, from: number, gain: number, attack = 0.001): Mono => { const out = new Float32Array(samples(seconds * 2.2)), f = new Filter("high", from, 0.7), g = new Filter("low", 11500); for (let i = 0; i < out.length; i++) { const t = i / RATE; out[i] = g.step(f.step(c() * 2 - 1)) * h * gain * Math.min(1, t / attack) * Math.exp((-t * 4) / seconds); } return fade(out, 0.01); },
  /** A wide thin plate that crashes and takes long to come to rest. */
  crash: (h: number, c: () => number): Mono => {
    const out = new Float32Array(samples(3)), tones = Array.from({ length: 26 }, () => ({ f: 420 * 2 ** (c() * 4.3), p: c() * TAU, d: 0.35 + c() * 0.9 })), f = new Filter("high", 700), g = new Filter("low", 10500);
    for (let i = 0; i < out.length; i++) { const t = i / RATE; let s = (c() * 2 - 1) * 2.2 * (Math.exp(-t / 0.5) + 0.5 * Math.exp(-t / 0.08)); if (t < 2.4) for (const o of tones) s += Math.sin(TAU * o.f * t + o.p) * Math.exp(-t / o.d) * 0.42; out[i] = g.step(f.step(s)) * h * 0.3 * Math.min(1, t / 0.002); }
    return fade(out, 0.8);
  },
} as const;
export type Drum = Exclude<keyof typeof DRUMS, "hiss">;

/** A temple bell. Its overtones come in pairs that are not quite equal, so it breathes while it dies away. */
export function bell({ pitch, hard }: Note): Mono {
  const out = new Float32Array(samples(6.5)), f = hz(pitch), tones = [[0.5, 0.5, 2.6], [1, 1, 2.1], [1.19, 0.5, 1.5], [1.5, 0.3, 1.1], [2, 0.5, 1.2], [2.52, 0.25, 0.7], [3.01, 0.2, 0.5], [4.17, 0.16, 0.3], [5.43, 0.1, 0.16]] as const;
  for (let i = 0; i < out.length; i++) { const t = i / RATE; let s = 0; for (const [r, g, d] of tones) s += g * (Math.sin(TAU * f * r * t) + 0.7 * Math.sin(TAU * (f * r + 0.6 + r * 0.25) * t)) * Math.exp(-t / d); out[i] = s * 0.3 * hard * Math.min(1, t / 0.003); }
  return fade(out, 1.5);
}
/** A glass bell in the wind, under the roof of a house. */
export function chime({ pitch, hard }: Note): Mono {
  const out = new Float32Array(samples(2.6)), f = hz(pitch);
  for (let i = 0; i < out.length; i++) { const t = i / RATE; out[i] = hard * 0.4 * (Math.sin(TAU * f * t) * Math.exp(-t / 0.8) + 0.4 * Math.sin(TAU * f * 2.76 * t) * Math.exp(-t / 0.3) + 0.2 * Math.sin(TAU * f * 5.4 * t) * Math.exp(-t / 0.1)) * Math.min(1, t / 0.002); }
  return fade(out, 0.5);
}
/** Air that rises until the next thing begins. */
export function rise(seconds: number, chance: () => number): Mono {
  const out = new Float32Array(samples(seconds)), f = new Filter("band", 400, 0.9);
  for (let i = 0; i < out.length; i++) { const k = i / out.length; if (i % 64 === 0) f.tune("band", 300 * 22 ** k, 0.9); out[i] = f.step(chance() * 2 - 1) * k ** 2.6; }
  return fade(out, 0.02);
}

// ───────────── The room, and the desk ─────────────

const LINES = [1433, 1601, 1867, 2053, 2251, 2399, 2617, 2797] as const;
/** A hall: eight long ways for the sound to go round, each of which hands over to all others. */
export function hall({ l, r }: Stereo, seconds: number, damp = 0.35): Stereo {
  const n = l.length, out = { l: new Float32Array(n), r: new Float32Array(n) }, ways = LINES.map((k) => new Float32Array(k)), keep = LINES.map((k) => 10 ** ((-3 * k) / (RATE * seconds))), dull = new Float64Array(8), v = new Float64Array(8), at = new Int32Array(8);
  // First it is scattered at the walls
  const scatter = (x: Mono, sizes: readonly number[]): Mono => { let y = x.slice(); for (const k of sizes) { const z = new Float32Array(n); for (let i = 0; i < n; i++) { const d = i >= k ? z[i - k]! : 0, e = i >= k ? y[i - k]! : 0; z[i] = -0.62 * y[i]! + e + 0.62 * d; } y = z; } return y; };
  const a = new Filter("high", 220).run(scatter(l, [229, 347, 503, 811])), b = new Filter("high", 220).run(scatter(r, [241, 331, 541, 787])), before = Math.round(0.016 * RATE);
  for (let i = 0; i < n; i++) {
    let all = 0; for (let k = 0; k < 8; k++) { const o = ways[k]![at[k]!]!; dull[k] = o * (1 - damp) + dull[k]! * damp; v[k] = dull[k]! * keep[k]!; all += v[k]!; }
    const il = i >= before ? a[i - before]! : 0, ir = i >= before ? b[i - before]! : 0;
    for (let k = 0; k < 8; k++) { ways[k]![at[k]!] = v[k]! - all * 0.25 + (k % 2 ? ir : il) * 0.5; at[k] = (at[k]! + 1) % LINES[k]!; }
    out.l[i] = (v[0]! - v[2]! + v[4]! - v[6]! + 0.5 * (v[1]! - v[5]!)) * 0.5; out.r[i] = (v[1]! - v[3]! + v[5]! - v[7]! + 0.5 * (v[2]! - v[6]!)) * 0.5;
  }
  return out;
}
