// Turns what is written in pieces.ts into sound: reads the notes, gives them to the instruments, and mixes them.
import { DRUMS, Filter, RATE, amplifier, bass, bell, chime, dice, ensemble, flute, hall, koto, rise, shamisen, steelString } from "./synth.ts";
import type { Drum, Mono, Note, Section as Desk, Stereo } from "./synth.ts";

type Voice = "koto" | "shamisen" | "bass" | "steel" | "flute" | "bell" | "chime" | "drums" | "air" | Desk;
/** One player or group: how loud beside the others in decibels, from where, and how much of the hall is heard. */
export interface Seat { readonly voice: Voice; readonly level: number; readonly side?: number; readonly hall?: number; readonly bright?: number; /** Breath of a flute. */ readonly air?: number; /** Slower to begin. */ readonly swell?: number; /** Turned up at the amplifier. */ readonly drive?: number; /** Makes room for the great drum. */ readonly yields?: true }
export interface Part { readonly bars: number; /** One or more for each bar, with a line between bars. */ readonly chords: string; readonly write: (s: Studio) => void }
export interface Piece {
  /** Quarter notes in a minute. */
  readonly tempo: number;
  /** How long the hall rings, in seconds. */
  readonly hall: number;
  readonly seats: Readonly<Record<string, Seat>>;
  readonly parts: Readonly<Record<string, Part>>;
  /** Played once in the beginning. */
  readonly opening: readonly string[];
  /** And then this, over and over. */
  readonly round: readonly string[];
}
/** What still rings when the next part has begun already. */
export const TAIL = 3.5;
export const lengthOf = (piece: Piece, part: string): number => (piece.parts[part]!.bars * 240) / piece.tempo;

const STEPS: Record<string, number> = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
const KINDS: Record<string, readonly number[]> = { "": [0, 4, 7], m: [0, 3, 7], "5": [0, 7], sus2: [0, 2, 7], sus4: [0, 5, 7], "6": [0, 4, 7, 9], "7": [0, 4, 7, 10], m7: [0, 3, 7, 10], maj7: [0, 4, 7, 11], add9: [0, 2, 4, 7] };
const step = (name: string): number => { const m = /^([A-G])([#b]?)$/.exec(name); if (!m) throw new Error(`"${name}" is no note`); return (STEPS[m[1]!]! + (m[2] === "#" ? 1 : m[2] === "b" ? 11 : 0)) % 12; };
export interface Chord { readonly beat: number; readonly long: number; readonly root: number; readonly tones: readonly number[] }
export function chordsOf(text: string, bars: number): Chord[] {
  const all = text.split("|").map((b) => b.trim().split(/\s+/)); if (all.length !== bars) throw new Error(`${all.length} bars of chords for ${bars} bars`);
  return all.flatMap((bar, i) => bar.map((c, k) => { const m = /^([A-G][#b]?)(.*)$/.exec(c), kind = m && KINDS[m[2]!]; if (!kind) throw new Error(`"${c}" is no chord`); const root = step(m[1]!); return { beat: i * 4 + (k * 4) / bar.length, long: 4 / bar.length, root, tones: kind.map((t) => (root + t) % 12) }; }));
}
export interface Written { readonly beat: number; readonly long: number; readonly pitch: number; readonly slide: boolean; readonly short: boolean; readonly strong: boolean }
/** Notes are written as `A4:1.5`: name, octave, and length in beats. `-` is a rest, `~` comes up from below, `'` is short and `^` is strong. */
export function read(text: string): Written[] {
  return text.split("|").flatMap((bar, i) => {
    let beat = i * 4; const notes = bar.trim().split(/\s+/).filter(Boolean).flatMap((w): Written[] => {
      const m = /^(?:-|([A-G][#b]?)(\d)([~'^]*)):([\d.]+)$/.exec(w); if (!m) throw new Error(`"${w}" cannot be read`);
      const long = Number(m[4]), at = beat; beat += long;
      return m[1] ? [{ beat: at, long, pitch: step(m[1]) + 12 * (Number(m[2]) + 1), slide: m[3]!.includes("~"), short: m[3]!.includes("'"), strong: m[3]!.includes("^") }] : [];
    });
    if (Math.abs(beat - i * 4 - 4) > 1e-6) throw new Error(`Bar ${i + 1} of "${text.slice(0, 40)}…" has ${beat - i * 4} beats`);
    return notes;
  });
}

/** Where each drum stands, and how loud it is beside the others. */
const KIT: Record<Drum, readonly [gain: number, side: number]> = { great: [1, 0], taiko: [0.62, -0.25], high: [0.5, 0.3], shime: [0.3, 0.42], crack: [0.62, 0.05], rim: [0.34, -0.5], rice: [0.3, -0.4], kane: [0.22, 0.55], crash: [0.5, -0.15] };
const HARD: Record<string, number> = { X: 1, x: 0.66, o: 0.36 };

interface Ask { readonly hard?: number; /** In semitones. */ readonly up?: number; /** The bar it begins with, and the one before which it ends. */ readonly from?: number; readonly to?: number }
export class Studio {
  readonly beat: number;
  readonly bars: number;
  readonly chords: readonly Chord[];
  /** Everything that is melody, so that a test can read it. */
  readonly tunes: { readonly seat: string; readonly notes: readonly Written[] }[] = [];
  private readonly piece: Piece;
  private readonly chance: () => number;
  private readonly stems = new Map<string, Stereo>();
  private readonly strokes: number[] = [];
  /** `silent` only reads what is written. */
  private readonly silent: boolean;
  constructor(piece: Piece, part: string, silent = false) { this.piece = piece; this.silent = silent; this.beat = 60 / piece.tempo; this.bars = piece.parts[part]!.bars; this.chords = chordsOf(piece.parts[part]!.chords, this.bars); this.chance = dice(`${piece.tempo} ${part}`); }

  private get seconds(): number { return this.bars * 4 * this.beat + TAIL; }
  private seat(name: string): Seat { const s = this.piece.seats[name]; if (!s) throw new Error(`Nobody sits at "${name}"`); return s; }
  private put(name: string, x: Mono | Stereo, at = 0, gain = 1, side = this.seat(name).side ?? 0): void {
    let stem = this.stems.get(name); if (!stem) { const n = Math.round(this.seconds * RATE); this.stems.set(name, (stem = { l: new Float32Array(n), r: new Float32Array(n) })); }
    // An amplifier has one input. Where it stands is decided behind it
    if (this.seat(name).drive) side = 0;
    const from = Math.round(at * RATE), [l, r] = "l" in x ? [x.l, x.r] : [x, x], turn = ((side + 1) * Math.PI) / 4, gl = "l" in x ? gain : Math.cos(turn) * Math.SQRT2 * gain, gr = "l" in x ? gain : Math.sin(turn) * Math.SQRT2 * gain;
    for (let i = Math.max(0, -from); i < l.length && from + i < stem.l.length; i++) { stem.l[from + i]! += l[i]! * gl; stem.r[from + i]! += r[i]! * gr; }
  }
  /** Nobody plays like a clock. */
  private human(ms = 5): number { return ((this.chance() + this.chance() - 1) * ms) / 1000; }
  private perform(name: string, notes: readonly Note[]): void {
    if (this.silent || !notes.length) return;
    const { voice, air = 1, bright = 1, swell = 1 } = this.seat(name), c = this.chance;
    if (voice === "flute") return this.put(name, flute(notes, this.seconds, c, { air, bright }));
    if (voice === "strings" || voice === "horns" || voice === "choir") return this.put(name, ensemble(voice, notes, this.seconds, c, { swell, bright }));
    const make = { koto, shamisen, bass, steel: steelString, bell, chime }[voice as "koto"]; if (!make) throw new Error(`${voice} plays no notes`);
    for (const n of notes) this.put(name, make({ ...n, hard: n.hard * (0.94 + c() * 0.12) }, c), Math.max(0, n.at + this.human()), n.hard);
  }
  private timed = (beat: number, long: number, pitch: number, hard: number, more: { slide?: boolean; short?: boolean } = {}): Note => ({ at: beat * this.beat, long: long * this.beat, pitch, hard, ...more });

  /** A melody. */
  tune(seat: string, text: string, { hard = 0.8, up = 0, from = 0 }: Ask = {}): void {
    const notes = read(text).map((n) => ({ ...n, beat: n.beat + from * 4, pitch: n.pitch + up }));
    if (notes.some((n) => n.beat + n.long > this.bars * 4 + 1e-6)) throw new Error(`"${seat}" plays on after the end`);
    this.tunes.push({ seat, notes });
    this.perform(seat, notes.map((n) => this.timed(n.beat, n.long * 0.97, n.pitch, hard * (n.strong ? 1.2 : 1), { slide: n.slide, short: n.short })));
  }
  private under = (beat: number): Chord => this.chords.findLast((c) => c.beat <= beat + 1e-6)!;
  private reach = (from: number, to: number): number => Math.min(this.bars, to) - from;
  /** Chords that are held. Each voice goes to the nearest note of the next chord, as singers do. */
  hold(seat: string, { voices = 3, around = 62, hard = 0.6, from = 0, to = this.bars }: Ask & { voices?: number; around?: number } = {}): void {
    const chords = this.chords.filter((c) => c.beat >= from * 4 && c.beat < to * 4); let now: number[] = [];
    const rows: { beat: number; long: number; pitch: number }[][] = Array.from({ length: voices }, () => []);
    for (const c of chords) {
      const ladder: number[] = []; for (let p = around - 14; p <= around + 16; p++) if (c.tones.includes(((p % 12) + 12) % 12)) ladder.push(p);
      let best: number[] = [], cost = Infinity;
      for (let i = 0; i + voices <= ladder.length; i++) { const set = ladder.slice(i, i + voices), m = now.length ? set.reduce((s, p, k) => s + Math.abs(p - now[k]!), 0) + Math.abs(set.reduce((a, b) => a + b, 0) / voices - around) * 0.5 : Math.abs(set.reduce((a, b) => a + b, 0) / voices - around); if (m < cost) { cost = m; best = set; } }
      now = best; best.forEach((pitch, k) => { const last = rows[k]!.at(-1); if (last && last.pitch === pitch && last.beat + last.long === c.beat) last.long += c.long; else rows[k]!.push({ beat: c.beat, long: c.long, pitch }); });
    }
    for (const row of rows) this.perform(seat, row.map((n) => this.timed(n.beat, n.long, n.pitch, hard)));
  }
  /** Notes of the chord one after the other. Numbers count upwards from the lowest at or above `base`. */
  arp(seat: string, pattern: string, { unit = 0.5, base = 57, hard = 0.6, from = 0, to = this.bars }: Ask & { unit?: number; base?: number } = {}): void {
    const all = pattern.trim().split(/\s+/), notes: Note[] = [];
    for (let k = 0; k * unit < this.reach(from, to) * 4 - 1e-6; k++) {
      const w = all[k % all.length]!; if (w === "-") continue;
      const beat = from * 4 + k * unit, c = this.under(beat), n = Number(w), ladder: number[] = []; for (let p = base; ladder.length <= n; p++) if (c.tones.includes(p % 12)) ladder.push(p);
      notes.push(this.timed(beat, unit * 1.6, ladder[n]!, hard * (k % 4 === 0 ? 1.1 : k % 2 ? 0.82 : 0.95)));
    }
    this.perform(seat, notes);
  }
  /** Roots in a rhythm of sixteenths, or whole power chords. `X` rings until the next one, `x` and `o` are muted. */
  roots(seat: string, pattern: string, { low = 33, power = false, hard = 0.85, from = 0, to = this.bars }: Ask & { low?: number; power?: boolean } = {}): void {
    const grid = gridOf(pattern), notes: Note[] = [], last = this.reach(from, to) * 16;
    for (let k = 0; k < last; k++) {
      const s = grid[k % grid.length]!; if (!(s in HARD)) continue;
      let long = 1; if (s === "X") while (k + long < last && grid[(k + long) % grid.length] === "-") long++;
      const beat = from * 4 + k / 4, root = this.under(beat).root, pitch = low + ((root - low) % 12 + 12) % 12, one = { short: s !== "X" };
      for (const up of power ? [0, 7, 12] : [0]) notes.push(this.timed(beat, s === "X" ? long / 4 : 0.25, pitch + up, hard * (s === "X" ? 1 : HARD[s]! + 0.15), one));
    }
    this.perform(seat, notes);
  }
  /** Sixteenths, sixteen to a bar: `X` strong, `x` usual, `o` soft. Shorter patterns begin again. */
  drum(drum: Drum, pattern: string, { hard = 1, from = 0, to = this.bars }: Ask = {}): void {
    if (this.silent) { gridOf(pattern); return; }
    const grid = gridOf(pattern), [gain, side] = KIT[drum], c = this.chance;
    for (let k = 0; k < this.reach(from, to) * 16; k++) {
      const h = HARD[grid[k % grid.length]!]; if (!h) continue;
      const force = Math.min(1, h * hard * (0.92 + c() * 0.16)), at = Math.max(0, (from * 4 + k / 4) * this.beat + this.human(drum === "great" ? 2 : 4));
      if (drum === "great") this.strokes.push(at);
      this.put("drums", this.stroke(drum, force), at, gain * (0.4 + 0.6 * force), side);
    }
  }
  /** Each drum is struck in four strengths, three times each. That is enough for nobody to hear the same stroke twice in a row. */
  private stroke(drum: Drum, force: number): Mono {
    const hard = Math.max(1, Math.ceil(force * 4)), turn = (this.turns.get(drum) ?? 0) + 1, key = `${drum} ${hard} ${turn % 3}`; this.turns.set(drum, turn);
    let x = this.struck.get(key); if (!x) this.struck.set(key, (x = DRUMS[drum](hard / 4, this.chance)));
    return x;
  }
  private readonly struck = new Map<string, Mono>();
  private readonly turns = new Map<Drum, number>();
  /** Strokes that grow from almost nothing to the end of the bar before `to`. */
  roll(drum: Drum, { from = 0, to = this.bars, unit = 0.25 }: Ask & { unit?: number } = {}): void {
    if (this.silent) return;
    const n = Math.round(((to - from) * 4) / unit), [gain, side] = KIT[drum];
    for (let k = 0; k < n; k++) { const force = 0.16 + 0.84 * (k / n) ** 1.6; this.put("drums", this.stroke(drum, force), Math.max(0, (from * 4 + k * unit) * this.beat + this.human(3)), gain * force, side); }
  }
  /** Rising air that ends with bar `to`. */
  rise(bars: number, to = this.bars): void { if (!this.silent) this.put("air", rise(bars * 4 * this.beat, this.chance), (to - bars) * 4 * this.beat); }

  /** Everybody by themselves, as they leave their seat. */
  finish(): Map<string, Stereo> {
    for (const [name, { l, r }] of this.stems) {
      const { drive, yields, side = 0 } = this.seat(name);
      if (drive) { let top = 1e-6; for (const v of l) top = Math.max(top, Math.abs(v)); for (let i = 0; i < l.length; i++) l[i]! /= top; const x = amplifier(l, drive), turn = ((side + 1) * Math.PI) / 4; for (let i = 0; i < l.length; i++) { l[i] = x[i]! * Math.cos(turn); r[i] = x[i]! * Math.sin(turn); } }
      if (yields) for (const at of this.strokes) { const from = Math.round(at * RATE), n = Math.round(0.16 * RATE); for (let i = 0; i < n && from + i < l.length; i++) { const g = 1 - 0.34 * Math.min(1, i / 200) * (1 - i / n); l[from + i]! *= g; r[from + i]! *= g; } }
    }
    return this.stems;
  }
}
function gridOf(pattern: string): string[] { const all = pattern.replace(/[|\s]/g, ""); if (all.length % 16 || /[^Xxo.-]/.test(all)) throw new Error(`"${pattern}" is not made of bars with sixteen steps`); return [...all]; }

// ───────────── Loudness ─────────────

/** How loud the ear finds each four tenths of a second. */
export function powers({ l, r }: Stereo): number[] {
  const hear = (x: Mono): Mono => new Filter("high", 60, 0.5).run(new Filter("shelf", 1680, 0.7, 4).run(x.slice())), a = hear(l), b = hear(r), w = Math.round(0.4 * RATE), hop = w / 4, out: number[] = [];
  for (let at = 0; at + w <= a.length; at += hop) { let s = 0; for (let i = at; i < at + w; i++) s += a[i]! ** 2 + b[i]! ** 2; out.push(s / w); }
  return out;
}
const db = (p: number): number => -0.691 + 10 * Math.log10(p + 1e-12), mean = (a: readonly number[]): number => a.reduce((s, v) => s + v, 0) / Math.max(1, a.length);
/** As loudness is measured for broadcasting: what is almost silent does not count. */
export const loudness = (all: readonly number[]): number => { const heard = all.filter((p) => db(p) > -70); return db(mean(heard.filter((p) => db(p) > db(mean(heard)) - 10))); };

/** Brings everybody together. `gains` says how much louder each of them has to be. */
export function mix(piece: Piece, stems: ReadonlyMap<string, Stereo>, gains: ReadonlyMap<string, number>): Stereo {
  const n = [...stems.values()][0]!.l.length, out = { l: new Float32Array(n), r: new Float32Array(n) }, send = { l: new Float32Array(n), r: new Float32Array(n) };
  for (const [name, s] of stems) { const g = gains.get(name)!, h = g * (piece.seats[name]!.hall ?? 0.2); for (let i = 0; i < n; i++) { out.l[i]! += s.l[i]! * g; out.r[i]! += s.r[i]! * g; send.l[i]! += s.l[i]! * h; send.r[i]! += s.r[i]! * h; } }
  const room = hall(send, piece.hall); for (let i = 0; i < n; i++) { out.l[i]! += room.l[i]!; out.r[i]! += room.r[i]!; }
  for (const x of [out.l, out.r]) new Filter("high", 32).run(x);
  // Held together by a compressor that nobody notices: two to one, slowly
  let e = 0; const up = 1 - Math.exp(-1 / (0.02 * RATE)), down = 1 - Math.exp(-1 / (0.22 * RATE)), from = 10 ** (-15 / 20);
  for (let i = 0; i < n; i++) { const v = Math.max(Math.abs(out.l[i]!), Math.abs(out.r[i]!)); e += (v - e) * (v > e ? up : down); const g = e > from ? Math.sqrt(from / e) : 1; out.l[i]! *= g; out.r[i]! *= g; }
  return out;
}
/** Brings a finished part to its loudness. What sticks out is rounded, and nothing is ever cut off hard. */
export function master({ l, r }: Stereo, gain: number): Stereo {
  for (const x of [l, r]) { for (let i = 0; i < x.length; i++) { const v = x[i]! * gain, a = Math.abs(v); x[i] = a > 0.7 ? Math.sign(v) * (0.7 + 0.25 * Math.tanh((a - 0.7) / 0.25)) : v; } const soft = Math.round(0.8 * RATE); for (let i = 0; i < soft; i++) x[x.length - 1 - i]! *= (i / soft) ** 1.5; }
  return { l, r };
}
