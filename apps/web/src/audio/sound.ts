import type { Element } from "@bell/engine";

/** One tone per element, on a five-note scale, so any two sound well together. */
const TONE: Record<Element, number> = { ember: 293.66, thorn: 349.23, stone: 220, storm: 523.25, tide: 392 };

/** Loudness and length of a temple bell's overtones, relative to its named pitch. */
const PARTIALS: [ratio: number, gain: number, length: number][] = [
  [0.5, 0.55, 1], [1, 1, 0.8], [1.19, 0.5, 0.65], [1.5, 0.28, 0.5], [2, 0.45, 0.45], [2.52, 0.2, 0.3], [3.01, 0.16, 0.22], [4.17, 0.1, 0.14],
];

const STORAGE_KEY = "sound";

/** Every sound is made on the spot, so there is nothing to download. */
class Sound {
  private context: AudioContext | null = null;
  private out: GainNode | null = null;
  private noise: AudioBuffer | null = null;
  enabled = localStorage.getItem(STORAGE_KEY) !== "off";

  /** Browsers only allow sound after the player has touched the page. */
  unlock() {
    if (!this.enabled) return;
    if (!this.context) {
      const c = (this.context = new AudioContext());
      const limiter = c.createDynamicsCompressor();
      this.out = c.createGain();
      this.out.gain.value = 0.5;
      this.out.connect(limiter).connect(c.destination);
      this.noise = c.createBuffer(1, c.sampleRate, c.sampleRate);
      const data = this.noise.getChannelData(0);
      for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
    }
    void this.context.resume();
  }

  toggle(): boolean {
    this.enabled = !this.enabled;
    localStorage.setItem(STORAGE_KEY, this.enabled ? "on" : "off");
    if (this.enabled) this.unlock();
    else void this.context?.suspend();
    return this.enabled;
  }

  private tone(type: OscillatorType, from: number, to: number, seconds: number, gain: number, delay = 0) {
    const c = this.context;
    if (!c || !this.out || !this.enabled) return;
    const t = c.currentTime + delay, osc = c.createOscillator(), amp = c.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(from, t);
    osc.frequency.exponentialRampToValueAtTime(to, t + seconds);
    amp.gain.setValueAtTime(0, t);
    amp.gain.linearRampToValueAtTime(gain, t + 0.004);
    amp.gain.exponentialRampToValueAtTime(0.0001, t + seconds);
    osc.connect(amp).connect(this.out);
    osc.start(t);
    osc.stop(t + seconds + 0.02);
  }

  private hiss(from: number, to: number, seconds: number, gain: number, delay = 0, q = 0.8) {
    const c = this.context;
    if (!c || !this.out || !this.noise || !this.enabled) return;
    const t = c.currentTime + delay, src = c.createBufferSource(), band = c.createBiquadFilter(), amp = c.createGain();
    src.buffer = this.noise;
    band.type = "bandpass";
    band.Q.value = q;
    band.frequency.setValueAtTime(from, t);
    band.frequency.exponentialRampToValueAtTime(to, t + seconds);
    amp.gain.setValueAtTime(gain, t);
    amp.gain.exponentialRampToValueAtTime(0.0001, t + seconds);
    src.connect(band).connect(amp).connect(this.out);
    src.start(t, Math.random() * 0.5, seconds + 0.02);
  }

  bell(pitch: number, seconds = 1.6, gain = 0.2, delay = 0) {
    for (const [ratio, level, length] of PARTIALS) this.tone("sine", pitch * ratio, pitch * ratio * 0.998, seconds * length, gain * level, delay);
  }

  press() { this.tone("triangle", 660, 520, 0.06, 0.07); }
  swing(heavy = false) { this.hiss(heavy ? 500 : 900, heavy ? 1800 : 3600, heavy ? 0.24 : 0.14, 0.35); }
  seal(element: Element | null) {
    const p = element ? TONE[element] : 330;
    [1, 1.5, 2].forEach((r, i) => this.tone("triangle", p * r, p * r, 0.18, 0.09, i * 0.05));
  }
  hit(heavy: boolean, element: Element | null) {
    this.tone("sine", heavy ? 170 : 210, 48, heavy ? 0.34 : 0.2, heavy ? 0.8 : 0.5);
    this.hiss(2200, 380, heavy ? 0.2 : 0.11, heavy ? 0.6 : 0.4);
    if (element) this.tone("triangle", TONE[element] * 2, TONE[element], 0.2, 0.08);
  }
  ring(element: Element) { this.bell(TONE[element], 1.4, 0.12); }
  resonance(from: Element, into: Element) {
    this.bell(TONE[from], 1.8, 0.2);
    this.bell(TONE[into], 2, 0.2, 0.09);
    this.bell(TONE[into] / 2, 2.4, 0.16, 0.09);
  }
  finalToll() { this.bell(98, 4.5, 0.5); this.bell(147, 3.5, 0.2, 0.05); }
  miss() { this.hiss(3000, 900, 0.16, 0.2); }
  ward() { this.bell(587, 0.8, 0.09); }
  shatter() { for (let i = 0; i < 5; i++) this.tone("triangle", 1800 + i * 430, 900 + i * 300, 0.12, 0.08, i * 0.025); this.hiss(5000, 1500, 0.22, 0.3); }
  burn() { this.hiss(700, 1600, 0.2, 0.18, 0, 0.5); }
  warn() { this.bell(82, 1.4, 0.3); this.tone("sawtooth", 62, 58, 0.5, 0.1); }
  won() { [293.66, 392, 440, 587.33].forEach((p, i) => this.bell(p, 2.4, 0.16, i * 0.16)); }
  lost() { this.bell(110, 3.6, 0.3); this.bell(103.8, 3.6, 0.2, 0.3); }
}

export const sound = new Sound();
