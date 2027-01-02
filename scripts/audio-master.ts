// Turns raw recordings into what the game plays: trimmed, equally loud, and many of them in one file.
import { spawn } from "node:child_process";

export const RATE = 32000;
const H = RATE / 100;

const ffmpeg = (args: string[], input?: Uint8Array): Promise<Buffer> => new Promise((done, fail) => {
  const p = spawn("ffmpeg", ["-v", "error", ...args]), out: Buffer[] = [], err: Buffer[] = [];
  p.on("error", () => fail(new Error("ffmpeg is needed to prepare the recordings. Install it from ffmpeg.org, then try again.")));
  p.stdout.on("data", (d: Buffer) => out.push(d)); p.stderr.on("data", (d: Buffer) => err.push(d)); p.stdin.on("error", () => {});
  p.on("close", (code) => (code ? fail(new Error(`ffmpeg: ${Buffer.concat(err).toString().slice(0, 300)}`)) : done(Buffer.concat(out))));
  p.stdin.end(input);
});

/** Played faster or slower, like a tape: pitch and size of the speaker change together. */
export async function load(path: string, pitch = 1, tempo = 1): Promise<Float32Array<ArrayBuffer>> {
  const raw = await ffmpeg(["-i", path, "-ac", "1", "-af", `asetrate=${Math.round(44100 * pitch)},aresample=${RATE},highpass=f=${pitch < 0.7 ? 45 : 70}${tempo === 1 ? "" : `,atempo=${tempo.toFixed(3)}`}`, "-f", "f32le", "-"]);
  const data = new Float32Array(raw.length >> 2);
  new Uint8Array(data.buffer).set(raw.subarray(0, data.byteLength));
  return data;
}
export async function save(path: string, data: Float32Array, rate = "48k"): Promise<void> {
  await ffmpeg(["-y", "-f", "f32le", "-ar", String(RATE), "-ac", "1", "-i", "-", "-map_metadata", "-1", "-b:a", rate, path], new Uint8Array(data.buffer, data.byteOffset, data.byteLength));
}

/** Loudness of every hundredth of a second. */
const levels = (x: Float32Array): number[] => Array.from({ length: Math.floor(x.length / H) }, (_, k) => { let q = 0; for (let i = k * H; i < (k + 1) * H; i++) q += x[i]! ** 2; return Math.sqrt(q / H + 1e-12); });
/** Where something is heard, in hundredths of a second. */
function parts(x: Float32Array, gap = 12, floor = 0.06): [number, number][] {
  const e = levels(x), top = Math.max(...e), found: [number, number][] = [];
  let last = -1000;
  e.forEach((v, i) => { if (v <= top * floor) return; if (i - last > gap) found.push([i, i + 1]); found.at(-1)![1] = last = i + 1; });
  return found.filter(([a, b]) => Math.max(...e.slice(a, b)) > top * 0.2);
}
/** Loudness of the loudest tenth of a second. */
export function tenth(x: Float32Array): number {
  const n = RATE / 10; let q = 0, most = 0;
  for (let i = 0; i < x.length; i++) { q += x[i]! ** 2 - (i >= n ? x[i - n]! ** 2 : 0); most = Math.max(most, q); }
  return Math.sqrt(most / n);
}
/** Brings the loudest tenth of a second to `loud`, with soft edges instead of a hard ceiling. */
function level(x: Float32Array<ArrayBuffer>, loud: number): Float32Array<ArrayBuffer> {
  for (let round = 0; round < 3; round++) { const k = loud / tenth(x); for (let i = 0; i < x.length; i++) { const v = x[i]! * k, a = Math.abs(v); x[i] = a > 0.6 ? Math.sign(v) * (0.6 + 0.34 * Math.tanh((a - 0.6) / 0.34)) : v; } }
  return x;
}
const fadeOut = (x: Float32Array, count: number, power = 1.5) => { const n = Math.min(count, x.length); for (let i = 0; i < n; i++) x[x.length - 1 - i]! *= (i / n) ** power; };

/** How loud each cry becomes, and how many seconds it may take. A blow does not wait for the voice. */
const CRY: Record<string, readonly [loud: number, most: number]> = {
  strike: [0.3, 0.45], mighty: [0.38, 1.3], cast: [0.35, 0.8], hurt: [0.3, 0.5], agony: [0.38, 1], brace: [0.22, 0.45], hop: [0.22, 0.35],
  gather: [0.32, 1.9], roar: [0.38, 1.7], fall: [0.36, 1.6], won: [0.33, 1.8], scoff: [0.26, 1.6],
};
/** One short sound. If the speaker did it twice, the first is enough. */
const SHORT = new Set(["strike", "hurt", "brace", "hop", "agony"]);

/** How many seconds somebody speaks, without the silence around it. */
export const spokenFor = (x: Float32Array): number => { const found = parts(x); return found.length ? (found.at(-1)![1] - found[0]![0]) / 100 : 0; };

export function masterVoice(x: Float32Array<ArrayBuffer>, { event, spoken, slow, most, loud }: { event: string; spoken: boolean; slow: boolean; most?: number; loud?: number }): Float32Array<ArrayBuffer> {
  let found = parts(x);
  const [usual, longest] = CRY[event] ?? [0.34, 2.2], limit = most ?? (spoken ? 2.2 : longest * (slow ? 2 : 1));
  if (!found.length) throw new Error("nothing can be heard in it");
  if (!spoken && SHORT.has(event)) {
    // The breath before a blow would make the voice late
    const [a, b] = found[0]!, e = levels(x).slice(a, b), top = Math.max(...e);
    found = [[Math.max(a, a + e.findIndex((v) => v > top * 0.2) - 2), b]];
  }
  // Drawing in strength ends with a shout. Only the last moment before it belongs to a fight
  if (event === "gather" && found.length > 1) { const [p, q] = [found.at(-2)!, found.at(-1)!]; found = [[Math.max(p[0], p[1] - 45), p[1]], q]; }
  // A pause inside a line is never longer than a sixth of a second
  const pieces: Float32Array[] = [];
  found.forEach(([a, b], i) => {
    const bit = x.slice(Math.max(0, a * H - H), Math.min(x.length, b * H + 6 * H)), soft = H / 4;
    for (let n = 0; n < soft; n++) bit[n]! *= n / soft;
    fadeOut(bit, Math.min(bit.length >> 2, 3 * H));
    pieces.push(bit);
    const pause = found[i + 1] ? found[i + 1]![0] - b : 0;
    if (pause > 7) pieces.push(new Float32Array(Math.max(0, Math.round(Math.min(pause / 100, 0.17) * RATE) - 7 * H)));
  });
  return level(shorten(join(pieces), limit), loud ?? usual);
}
function shorten(x: Float32Array<ArrayBuffer>, seconds: number): Float32Array<ArrayBuffer> {
  if (x.length <= seconds * RATE) return x;
  const cut = x.slice(0, Math.round(seconds * RATE));
  fadeOut(cut, cut.length >> 2, 1.3);
  return cut;
}
/** Effects begin at once and may ring out. */
export function masterEffect(x: Float32Array<ArrayBuffer>, seconds: number, loud = 0.34): Float32Array<ArrayBuffer> {
  const e = levels(x), top = Math.max(...e), from = Math.max(0, e.findIndex((v) => v > top * 0.08) - 1), to = e.findLastIndex((v) => v > top * 0.015) + 2, cut = shorten(x.slice(from * H, Math.min(x.length, to * H)), seconds + 0.3);
  for (let n = 0; n < H / 5; n++) cut[n]! *= n / (H / 5);
  fadeOut(cut, Math.min(cut.length >> 2, 6 * H));
  return level(cut, loud);
}
export function join(pieces: readonly Float32Array[]): Float32Array<ArrayBuffer> {
  const all = new Float32Array(pieces.reduce((n, p) => n + p.length, 0));
  let at = 0;
  for (const p of pieces) { all.set(p, at); at += p.length; }
  return all;
}
