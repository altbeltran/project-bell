// The arithmetic of sound, for whatever cannot be played on the browser's own oscillators. Nothing here knows the browser,
// so all of it can be tested and measured without one.

/** Always the same row of random numbers for the same seed. */
export function chance(seed: number): () => number {
  let a = (seed * 2654435761) >>> 0 || 1;
  return () => { a ^= a << 13; a >>>= 0; a ^= a >>> 17; a ^= a << 5; a >>>= 0; return a / 4294967296; };
}

/** Something that rings at one pitch: a hollow mouth, a wooden box. What is far below its pitch passes unchanged. */
export function resonator() {
  let a = 1, b = 0, c = 0, y1 = 0, y2 = 0;
  return {
    tune(hz: number, width: number, rate: number) { const r = Math.exp((-Math.PI * width) / rate); c = -r * r; b = 2 * r * Math.cos((2 * Math.PI * hz) / rate); a = 1 - b - c; },
    pass(x: number): number { const y = a * x + b * y1 + c * y2; y2 = y1; y1 = y; return y; },
  };
}

/** Lets through what is low, what is high and what lies between, all at once. `q` is how sharply it rings at the border. */
export function sieve() {
  let low = 0, band = 0, g = 0, n = 0;
  const heard = { low: 0, band: 0, high: 0 };
  return (x: number, hz: number, q: number, rate: number) => {
    // The border may move, but looking every eighth time is enough
    if (!(n++ & 7)) g = Math.tan(Math.PI * Math.min(0.45, hz / rate));
    const k = 1 / q, h = (x - (g + k) * band - low) / (1 + g * (g + k)), b = g * h + band, l = g * b + low;
    band = g * h + b; low = g * b + l;
    heard.low = l; heard.band = b * k; heard.high = h;
    return heard;
  };
}

/** Everything as loud as it may be, without a click at the start or at the end. */
export function finish(d: Float32Array, rate: number, peak = 0.9): Float32Array {
  const keep = Math.exp((-2 * Math.PI * 55) / rate);
  let most = 1e-6, last = 0, held = 0;
  // Nobody hears what is lower than this, but it would push the speaker out of its place
  for (let i = 0; i < d.length; i++) { const v = d[i]!; held = keep * (held + v - last); last = v; d[i] = held; most = Math.max(most, Math.abs(held)); }
  const soft = Math.min(d.length / 4, rate * 0.0015), out = Math.min(d.length / 4, rate * 0.03);
  for (let i = 0; i < d.length; i++) d[i]! *= (peak / most) * Math.min(1, i / soft, (d.length - 1 - i) / out);
  return d;
}
