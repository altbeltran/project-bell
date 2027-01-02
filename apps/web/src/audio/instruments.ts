// The instruments that every sound in the game is played on: drums, strings, wood, steel, a flute, and the noises of nature.
// Nothing here is a recording. Each sound is calculated, so there is nothing to download and nothing to license.
import { RATE, tape } from "./tapes.ts";
import type { TapeId } from "./tapes.ts";

/** `delay` is in seconds. `hall` is how much of the sound comes back as an echo. */
export interface Touch { delay?: number; attack?: number; hall?: number }
type Air = Touch & { q?: number; filter?: BiquadFilterType };

/** Each has a loudness of its own. */
export type Channel = "sfx" | "voice" | "music";
/** Something that is heard right now: when it ends, and a way to cut it short. */
export interface Playing { readonly ends: number; readonly stop: () => void }
interface Strip { readonly dry: GainNode; readonly hall: GainNode; readonly duck: GainNode; readonly sides: Map<number, AudioNode> }

/** Loudness and length of a temple bell's overtones, relative to its named pitch. */
const BELL = [[0.5, 0.55, 1], [1, 1, 0.8], [1.19, 0.5, 0.65], [1.5, 0.28, 0.5], [2, 0.45, 0.45], [2.52, 0.2, 0.3], [3.01, 0.16, 0.22], [4.17, 0.1, 0.14]] as const;
/** A thin strip of steel rings on notes that belong to no scale. */
const STEEL = [[1, 0.8, 1], [1.41, 1, 0.8], [1.77, 0.7, 0.6], [2.32, 0.5, 0.5], [2.75, 0.4, 0.35]] as const;

/** Higher than anybody can hear. */
const OPEN = 15500;
const rand = (a: number, b: number) => a + Math.random() * (b - a);

export class Instruments {
  readonly context: BaseAudioContext;
  /** Loudness of whatever is played next, and where it comes from: -1 is left, 1 is right. */
  level = 1;
  side = 0;
  channel: Channel = "sfx";
  /** How many sources of each channel are heard at this moment. */
  readonly busy: Record<Channel, number> = { sfx: 0, voice: 0, music: 0 };
  private readonly out: GainNode;
  private readonly loudness: number;
  private readonly strips: Record<Channel, Strip>;
  private readonly veil: BiquadFilterNode;
  private readonly noise: AudioBuffer;
  private readonly sparks: AudioBuffer;
  private readonly strings = new Map<number, AudioBuffer>();
  private readonly tapes = new Map<TapeId, AudioBuffer>();

  constructor(context: BaseAudioContext, loudness = 0.6) {
    const c = (this.context = context), out = c.createGain(), limiter = c.createDynamicsCompressor(), room = c.createConvolver();
    // Holds back only what is really loud, so that quiet sounds stay quiet beside a great blow
    Object.entries({ threshold: -9, knee: 9, ratio: 10, attack: 0.002, release: 0.16 }).forEach(([k, v]) => { limiter[k as "threshold"].value = v; });
    out.gain.value = this.loudness = loudness;
    out.connect(limiter).connect(c.destination);
    this.out = out;
    room.buffer = this.fill(1.3, 2, (t) => (Math.random() * 2 - 1) * (1 - t / 1.3) ** 3.2);
    room.connect(out);
    // The echo of a channel is as loud as the channel itself
    const strip = (): Strip => { const dry = c.createGain(), hall = c.createGain(), duck = c.createGain(); dry.connect(duck).connect(out); hall.connect(room); return { dry, hall, duck, sides: new Map() }; };
    this.strips = { sfx: strip(), voice: strip(), music: strip() };
    // The music goes through a filter that is open nearly always
    this.veil = c.createBiquadFilter(); this.veil.type = "lowpass"; this.veil.frequency.value = OPEN;
    this.strips.music.duck.disconnect(); this.strips.music.duck.connect(this.veil).connect(out);
    this.noise = this.fill(2, 1, () => Math.random() * 2 - 1);
    // Fire and lightning: silence, with small sharp cracks in it
    let level = 0;
    this.sparks = this.fill(2, 1, () => { if (Math.random() < 0.0016) level = rand(0.3, 1); level *= 0.986; return level * (Math.random() * 2 - 1); });
  }

  private fill(seconds: number, channels: number, at: (t: number) => number): AudioBuffer {
    const rate = this.context.sampleRate, buffer = this.context.createBuffer(channels, Math.ceil(rate * seconds), rate);
    for (let c = 0; c < channels; c++) { const data = buffer.getChannelData(c); for (let i = 0; i < data.length; i++) data[i] = at(i / rate); }
    return buffer;
  }

  /** From 0 to 1, without a click. */
  volume(of: Channel | "master", value: number) {
    const v = Math.max(0, Math.min(1, value)), t = this.context.currentTime;
    for (const g of of === "master" ? [this.out] : [this.strips[of].dry, this.strips[of].hall]) g.gain.setTargetAtTime(of === "master" ? v * this.loudness : v, t, 0.02);
  }
  /** Steps back for a while, so that somebody can be understood. */
  duck(channel: Channel, to: number, until: number) {
    const { gain } = this.strips[channel].duck, now = this.context.currentTime;
    gain.cancelScheduledValues(now); gain.setTargetAtTime(to, now, 0.05); gain.setTargetAtTime(1, Math.max(now + 0.1, until), 0.18);
  }
  /** A place at the desk for somebody who brings a finished recording. */
  seat(channel: Channel): GainNode { const g = this.context.createGain(); g.connect(this.strips[channel].dry); return g; }
  /** The music sounds as if from behind a wall, until it breaks through again. */
  muffle(on: boolean) { this.veil.frequency.setTargetAtTime(on ? 420 : OPEN, this.context.currentTime, on ? 0.14 : 0.05); }
  private count(source: AudioScheduledSourceNode) { const { channel } = this; this.busy[channel]++; source.onended = () => { this.busy[channel]--; }; }

  /** Where the next sound goes. Five places from left to right are enough for a stage. */
  private place(): AudioNode {
    const at = Math.round(Math.max(-1, Math.min(1, this.side)) * 2) / 2, { dry, sides } = this.strips[this.channel];
    if (!at || !("createStereoPanner" in this.context)) return dry;
    let known = sides.get(at);
    if (!known) { const pan = this.context.createStereoPanner(); pan.pan.value = at * 0.7; pan.connect(dry); sides.set(at, (known = pan)); }
    return known;
  }

  /** Plays what was calculated before, or is now. */
  once(id: TapeId, gain: number, touch: Touch & { speed?: number } = {}): Playing {
    let buffer = this.tapes.get(id);
    if (!buffer) { const data = tape(id); buffer = this.context.createBuffer(1, data.length, RATE); buffer.getChannelData(0).set(data); this.tapes.set(id, buffer); }
    return this.clip(buffer, gain, touch);
  }
  /** Plays something finished. `speed` changes the pitch as well. */
  clip(buffer: AudioBuffer, gain: number, { delay = 0, hall = 0.12, speed = 1 }: Touch & { speed?: number } = {}): Playing {
    const c = this.context, src = c.createBufferSource(), amp = c.createGain(), t = c.currentTime + delay, ends = t + buffer.getChannelData(0).length / RATE / speed;
    src.buffer = buffer;
    src.playbackRate.value = speed;
    amp.gain.setValueAtTime(Math.max(0.0002, gain * this.level), t);
    src.connect(amp).connect(this.place());
    if (hall > 0) { const send = c.createGain(); send.gain.value = hall; amp.connect(send).connect(this.strips[this.channel].hall); }
    this.count(src);
    src.start(t);
    src.stop(ends + 0.02);
    return { ends, stop: () => { const now = Math.max(t, c.currentTime); amp.gain.setTargetAtTime(0.0001, now, 0.018); } };
  }

  /** Every sound rises quickly and dies away. */
  private play(source: AudioScheduledSourceNode, through: AudioNode, seconds: number, gain: number, { delay = 0, attack = 0.004, hall = 0.12 }: Touch, offset?: number) {
    const t = this.context.currentTime + delay, end = t + Math.max(attack + 0.01, seconds), amp = this.context.createGain(), most = Math.max(0.0002, gain * this.level);
    amp.gain.setValueAtTime(0.0001, t);
    amp.gain.exponentialRampToValueAtTime(most, t + attack);
    amp.gain.exponentialRampToValueAtTime(most * 0.012, end);
    amp.gain.linearRampToValueAtTime(0, end + 0.04);
    through.connect(amp).connect(this.place());
    if (hall > 0) { const send = this.context.createGain(); send.gain.value = hall; amp.connect(send).connect(this.strips[this.channel].hall); }
    this.count(source);
    if (offset === undefined) source.start(t); else (source as AudioBufferSourceNode).start(t, offset);
    source.stop(end + 0.05);
  }

  /** A plain tone that slides from one pitch to another. */
  tone(type: OscillatorType, from: number, to: number, seconds: number, gain: number, touch: Touch = {}) {
    const osc = this.context.createOscillator(), t = this.context.currentTime + (touch.delay ?? 0);
    osc.type = type;
    osc.frequency.setValueAtTime(from, t);
    osc.frequency.exponentialRampToValueAtTime(to, t + seconds);
    this.play(osc, osc, seconds, gain, touch);
  }

  /** Moving air: a blade that misses, a wave, a flame. */
  air(from: number, to: number, seconds: number, gain: number, { q = 0.8, filter = "bandpass", ...touch }: Air = {}, buffer = this.noise) {
    const c = this.context, src = c.createBufferSource(), band = c.createBiquadFilter(), t = c.currentTime + (touch.delay ?? 0);
    src.buffer = buffer;
    src.loop = true;
    band.type = filter;
    band.Q.value = q;
    band.frequency.setValueAtTime(from, t);
    band.frequency.exponentialRampToValueAtTime(to, t + seconds);
    src.connect(band);
    // A narrow band lets little through, and is made up for
    const width = Math.sqrt(from * to) / (filter === "bandpass" ? q : 1), lift = Math.min(5, 0.5 * Math.sqrt(c.sampleRate / 2 / width));
    this.play(src, band, seconds, gain * lift, touch, Math.random() * 1.5);
  }
  crackle(from: number, to: number, seconds: number, gain: number, air: Air = {}) { this.air(from, to, seconds, gain * 2.5, { q: 0.5, ...air }, this.sparks); }

  /** A big drum: the skin gives way, then swings back to its own pitch. */
  drum(pitch: number, seconds: number, gain: number, touch: Touch = {}) {
    const osc = this.context.createOscillator(), t = this.context.currentTime + (touch.delay ?? 0);
    osc.frequency.setValueAtTime(pitch * 2.4, t);
    osc.frequency.exponentialRampToValueAtTime(pitch, t + 0.07);
    osc.frequency.exponentialRampToValueAtTime(pitch * 0.86, t + seconds);
    this.play(osc, osc, seconds, gain, touch);
    this.tone("triangle", pitch * 3.1, pitch * 1.6, seconds * 0.35, gain * 0.35, touch);
    this.air(1400, 300, 0.05, gain * 0.7, { ...touch, filter: "lowpass" });
  }

  /** A plucked silk string. A short burst of noise runs in a circle and loses its sharpness with every round. */
  string(pitch: number, seconds: number, gain: number, touch: Touch = {}) {
    const rate = this.context.sampleRate, length = Math.max(2, Math.round(rate / pitch - 0.5));
    let buffer = this.strings.get(length);
    if (!buffer) {
      buffer = this.context.createBuffer(1, Math.ceil(rate * 1.7), rate);
      const data = buffer.getChannelData(0), keep = 0.02 ** (length / data.length);
      let last = 0;
      // Smoothed once, because the finger is softer than a nail
      for (let i = 0; i < length; i++) data[i] = last = last * 0.45 + (Math.random() * 2 - 1) * 0.75;
      // A string swings around its middle. Off centre it would thump
      const middle = data.subarray(0, length).reduce((sum, v) => sum + v, 0) / length;
      for (let i = 0; i < length; i++) data[i]! -= middle;
      for (let i = length; i < data.length; i++) data[i] = keep * 0.5 * (data[i - length]! + data[i === length ? length - 1 : i - length - 1]!);
      this.strings.set(length, buffer);
    }
    const src = this.context.createBufferSource();
    src.buffer = buffer;
    src.playbackRate.value = pitch / (rate / (length + 0.5));
    this.play(src, src, seconds, gain, { attack: 0.002, hall: 0.25, ...touch }, 0);
  }

  /** Two blocks of hard wood struck together. */
  wood(pitch: number, gain: number, touch: Touch = {}) {
    this.tone("sine", pitch, pitch * 0.97, 0.07, gain, { attack: 0.001, ...touch });
    this.tone("sine", pitch * 2.71, pitch * 2.6, 0.035, gain * 0.5, { attack: 0.001, ...touch });
    this.air(pitch * 3, pitch * 2, 0.014, gain * 0.7, { attack: 0.001, ...touch });
  }

  steel(pitch: number, seconds: number, gain: number, touch: Touch = {}) {
    for (const [ratio, level, length] of STEEL) this.tone("sine", pitch * ratio, pitch * ratio * 1.006, seconds * length, gain * level * 0.4, { attack: 0.002, hall: 0.22, ...touch });
  }

  bell(pitch: number, seconds: number, gain: number, touch: Touch = {}) {
    for (const [ratio, level, length] of BELL) this.tone("sine", pitch * ratio, pitch * ratio * 0.998, seconds * length, gain * level, { hall: 0.2, ...touch });
  }

  /** A bamboo flute: a trembling tone, and the breath of whoever plays it. */
  flute(from: number, to: number, seconds: number, gain: number, touch: Touch = {}) {
    const c = this.context, t = c.currentTime + (touch.delay ?? 0), osc = c.createOscillator(), shake = c.createOscillator(), depth = c.createGain(), attack = Math.min(0.09, seconds / 3);
    osc.type = "triangle";
    osc.frequency.setValueAtTime(from * 0.97, t);
    osc.frequency.exponentialRampToValueAtTime(from, t + attack);
    osc.frequency.exponentialRampToValueAtTime(to, t + seconds);
    shake.frequency.value = 5.2;
    depth.gain.setValueAtTime(0, t);
    depth.gain.linearRampToValueAtTime(from * 0.016, t + seconds);
    shake.connect(depth).connect(osc.frequency);
    shake.start(t);
    shake.stop(t + seconds + 0.05);
    this.play(osc, osc, seconds, gain, { hall: 0.4, ...touch, attack });
    this.air(from * 2, to * 2, seconds * 0.8, gain * 0.35, { q: 5, hall: 0.4, ...touch, attack });
  }
}
