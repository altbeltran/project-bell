import { Instruments } from "../../src/audio/instruments.ts";

const RATE = 16000;

/** Stands in for the browser's audio, and is as strict: it refuses what a browser would refuse. */
export function listener() {
  const played: { start: number; stop: number; from: number }[] = [];
  let loudest = 0;
  const param = (value: number, loud = false) => {
    let last = 0;
    const at = (v: number, t: number, positive: boolean) => {
      if (!Number.isFinite(v) || !Number.isFinite(t) || t < last - 1e-9 || (positive && v <= 0)) throw new Error(`a browser refuses ${v} at ${t}`);
      last = t;
      if (loud) loudest = Math.max(loudest, v);
    };
    return { value, setValueAtTime: (v: number, t: number) => at(v, t, false), linearRampToValueAtTime: (v: number, t: number) => at(v, t, false), exponentialRampToValueAtTime: (v: number, t: number) => at(v, t, true), setTargetAtTime: (v: number, t: number) => at(v, t, false), cancelScheduledValues: (t: number) => { last = t; } };
  };
  const node = (more: object = {}) => { const n: object = { connect: (to: unknown) => to, disconnect: () => {}, ...more }; return n; };
  const source = (more: object) => {
    const time = { start: NaN, stop: NaN, from: 0 };
    return node({ ...more, start: (t: number, from = 0) => { if (!(t >= 0) || !(from >= 0)) throw new Error(`a browser refuses to start ${from} s into it at ${t}`); time.start = t; time.from = from; }, stop: (t: number) => { if (Number.isNaN(time.stop)) played.push(time); time.stop = t; } });
  };
  const context = {
    sampleRate: RATE, currentTime: 3, destination: node(), state: "running", resume: () => { context.state = "running"; return Promise.resolve(); }, suspend: () => { context.state = "suspended"; return Promise.resolve(); }, close: () => { context.state = "closed"; return Promise.resolve(); },
    createGain: () => node({ gain: param(1, true) }),
    createDynamicsCompressor: () => node(Object.fromEntries(["threshold", "knee", "ratio", "attack", "release"].map((k) => [k, param(0)]))),
    createStereoPanner: () => node({ pan: param(0) }),
    createConvolver: () => node({ buffer: null }),
    createBiquadFilter: () => node({ type: "", Q: param(1), frequency: param(350) }),
    createOscillator: () => source({ type: "", frequency: param(440) }),
    createBufferSource: () => source({ buffer: null, loop: false, playbackRate: param(1) }),
    createBuffer: (_: number, length: number) => { const data = new Float32Array(length); return { length, getChannelData: () => data }; },
  };
  return { context, instruments: new Instruments(context as unknown as BaseAudioContext), played, loudest: () => loudest };
}
