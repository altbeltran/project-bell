import { APPEARANCE } from "@bell/content";
import { ELEMENTS } from "@bell/engine";
import { describe, expect, it } from "vitest";
import { Instruments } from "../src/audio/instruments.ts";
import { finish } from "../src/audio/dsp.ts";
import { FOLEY } from "../src/audio/foley.ts";
import { SOUNDS, perform } from "../src/audio/sounds.ts";
import type { SoundName } from "../src/audio/sounds.ts";
import { RATE as TAPE_RATE, another, takesOf, tape } from "../src/audio/tapes.ts";
import { CRIES, THROATS, VOICES, formsOf, speak } from "../src/audio/voice.ts";
import type { CryId, ThroatId } from "../src/audio/voice.ts";
import { HUMAN_FOES, foeBody, throatOf } from "../src/art/cast.ts";

const RATE = 16000;

/** Stands in for the browser's audio, and is as strict: it refuses what a browser would refuse. */
function listener() {
  const played: { start: number; stop: number }[] = [];
  let loudest = 0;
  const param = (value: number, loud = false) => {
    let last = 0;
    const at = (v: number, t: number, positive: boolean) => {
      if (!Number.isFinite(v) || !Number.isFinite(t) || t < last - 1e-9 || (positive && v <= 0)) throw new Error(`a browser refuses ${v} at ${t}`);
      last = t;
      if (loud) loudest = Math.max(loudest, v);
    };
    return { value, setValueAtTime: (v: number, t: number) => at(v, t, false), linearRampToValueAtTime: (v: number, t: number) => at(v, t, false), exponentialRampToValueAtTime: (v: number, t: number) => at(v, t, true), setTargetAtTime: (v: number, t: number) => at(v, t, false) };
  };
  const node = (more: object = {}) => { const n: object = { connect: (to: unknown) => to, ...more }; return n; };
  const source = (more: object) => {
    const time = { start: NaN, stop: NaN };
    return node({ ...more, start: (t: number) => { time.start = t; }, stop: (t: number) => { time.stop = t; played.push(time); } });
  };
  const context = {
    sampleRate: RATE, currentTime: 3, destination: node(),
    createGain: () => node({ gain: param(1, true) }),
    createDynamicsCompressor: () => node(Object.fromEntries(["threshold", "knee", "ratio", "attack", "release"].map((k) => [k, param(0)]))),
    createStereoPanner: () => node({ pan: param(0) }),
    createConvolver: () => node({ buffer: null }),
    createBiquadFilter: () => node({ type: "", Q: param(1), frequency: param(350) }),
    createOscillator: () => source({ type: "", frequency: param(440) }),
    createBufferSource: () => source({ buffer: null, loop: false, playbackRate: param(1) }),
    createBuffer: (_: number, length: number) => { const data = new Float32Array(length); return { getChannelData: () => data }; },
  };
  return { instruments: new Instruments(context as unknown as BaseAudioContext), played, loudest: () => loudest };
}

const EDGES = ["blade", "blunt", "paper", "claw"];
/** Sounds that differ by weapon, element or weight, in all their forms. */
const FORMS: Partial<Record<SoundName, unknown[][]>> = {
  swing: EDGES.flatMap((e) => [[e, false], [e, true]]),
  hit: EDGES.flatMap((e) => [null, ...ELEMENTS].flatMap((x) => [[e, x, false, false], [e, x, true, true]])),
  strike: ELEMENTS.flatMap((e) => [[e, false], [e, true]]),
  seal: [null, ...ELEMENTS].map((e) => [e]), cutIn: [null, ...ELEMENTS].map((e) => [e]), ring: ELEMENTS.map((e) => [e]),
  flight: [null, ...ELEMENTS].flatMap((e) => [[e, false], [e, true]]),
  resonance: ELEMENTS.flatMap((a) => ELEMENTS.filter((b) => b !== a).map((b) => [a, b])),
  sign: ELEMENTS.map((e, n) => [e, n]), fall: [[false], [true]], combo: [1, 2, 3, 4, 5].map((n) => [n]),
};

describe("sound", () => {
  it("can play every sound in every form, starting at once and ending by itself", () => {
    for (const name of Object.keys(SOUNDS) as SoundName[]) for (const form of FORMS[name] ?? [[]]) {
      const { instruments, played, loudest } = listener(), what = [name, ...form].join(" ");
      (perform as (i: Instruments, n: string, ...x: unknown[]) => void)(instruments, name, ...form);
      expect(played.length, what).toBeGreaterThan(0);
      // The clock of the stand-in begins at 3, so a sound that forgets the time would start in the past
      expect(Math.min(...played.map((p) => p.start)), what).toBeCloseTo(3, 1);
      for (const p of played) expect(p.stop, what).toBeGreaterThan(p.start);
      expect(Math.max(...played.map((p) => p.stop)) - 3, what).toBeLessThan(6);
      expect(loudest(), what).toBeGreaterThan(0.1);
    }
  });

  it("tunes every string to its pitch, without a thump", () => {
    const { instruments } = listener(), context = instruments.context, made: Float32Array[] = [], make = context.createBuffer.bind(context);
    context.createBuffer = (c, l, r) => { const b = make(c, l, r); made.push(b.getChannelData(0)); return b; };
    instruments.string(293.66, 1, 0.3);
    const data = made[0]!, middle = data.reduce((a, b) => a + b, 0) / data.length, size = Math.sqrt(data.reduce((a, b) => a + b * b, 0) / data.length);
    expect(size).toBeGreaterThan(0.01);
    expect(Math.abs(middle)).toBeLessThan(size * 0.1);
  });
});

/** Around which pitch most of a sound lies, and how loud its loudest twentieth of a second is. */
const loudest = (d: Float32Array, rate: number) => { let most = 0; const w = Math.round(rate / 20); for (let i = 0; i + w <= d.length; i += w >> 2) { let q = 0; for (let n = i; n < i + w; n++) q += d[n]! ** 2; most = Math.max(most, Math.sqrt(q / w)); } return most; };
/** How often a voice swings in a second, from the distance after which it looks like itself again. */
function pitchOf(d: Float32Array, rate: number, from: number, to: number): number {
  const start = Math.floor(d.length * from), n = Math.floor(d.length * (to - from)); let best = 0, at = 0;
  const like = (lag: number) => { let q = 0; for (let i = start; i < start + n - lag; i++) q += d[i]! * d[i + lag]!; return q / (n - lag); };
  for (let lag = Math.floor(rate / 1200); lag < rate / 90; lag++) { const q = like(lag); if (q > best * 1.12) { best = q; at = lag; } }
  return rate / at;
}

describe("voices", () => {
  const people = Object.keys(VOICES) as (keyof typeof VOICES)[];
  it("exist for everything a player can choose, and for everybody in a fight", () => {
    expect([...people].sort()).toEqual([...APPEARANCE.voice].sort());
    for (const id of Object.keys(HUMAN_FOES)) expect(THROATS[throatOf(foeBody(id))], id).toBeDefined();
    expect(["hound", "moth-2", "sentinel", "kiln-mother", "acolyte", "smith"].map((id) => throatOf(foeBody(id)))).toEqual(["hound", "moth", "straw", "kiln", "hushed", "smith"]);
  });
  it("can say everything, loud enough and without an end that clicks", () => {
    for (const who of Object.keys(THROATS) as ThroatId[]) for (const cry of CRIES) for (let form = 0; form < formsOf(who, cry).length; form++) {
      const d = finish(speak(who, cry, form, 1, 16000), 16000), what = `${who} ${cry} ${form}`;
      expect(d.every((v) => Number.isFinite(v) && Math.abs(v) <= 0.9001), what).toBe(true);
      expect(loudest(d, 16000), what).toBeGreaterThan(0.12);
      expect(Math.max(Math.abs(d[0]!), Math.abs(d.at(-1)!)), what).toBeLessThan(0.01);
      expect(d.length / 16000, what).toBeLessThan(1.8);
    }
  }, 20_000);
  it("differ in pitch as their names promise", () => {
    const pitch = Object.fromEntries(people.map((who) => [who, pitchOf(speak(who, "mighty", 0, 1, TAPE_RATE), TAPE_RATE, 0.4, 0.62)]));
    expect(pitch["bright"]).toBeGreaterThan(pitch["soft"]!); expect(pitch["soft"]).toBeGreaterThan(pitch["clear"]!); expect(pitch["clear"]).toBeGreaterThan(pitch["calm"]!); expect(pitch["calm"]).toBeGreaterThan(pitch["deep"]!);
    // A great shout lies more than half as high again as the voice at rest
    expect(pitch["clear"]! / VOICES.clear.pitch).toBeGreaterThan(1.35); expect(pitch["clear"]! / VOICES.clear.pitch).toBeLessThan(1.85);
  });
  it("say it a little differently each time, and never the same twice in a row", () => {
    for (const cry of ["strike", "hurt", "roar"] satisfies CryId[]) expect(tape(`clear:${cry}/0`)).not.toEqual(tape(`clear:${cry}/${takesOf("clear", cry) - 1}`));
    for (let i = 0, was = -1; i < 60; i++) { const now = another("test", 3); expect(now).not.toBe(was); expect([0, 1, 2]).toContain(now); was = now; }
  });
});

describe("the sounds of a fight", () => {
  it("are loud, clean and different from each other", () => {
    const seen = new Set<string>();
    for (const [name, make] of Object.entries(FOLEY)) for (const take of [0, 1]) {
      const d = finish(make(take, TAPE_RATE), TAPE_RATE);
      expect(d.every((v) => Number.isFinite(v) && Math.abs(v) <= 0.9001), name).toBe(true);
      expect(loudest(d, TAPE_RATE), name).toBeGreaterThan(0.1);
      expect(d.length / TAPE_RATE, name).toBeLessThan(1.5);
      seen.add(d.slice(2000, 2020).join());
    }
    expect(seen.size).toBe(Object.keys(FOLEY).length * 2);
  }, 20_000);
});
