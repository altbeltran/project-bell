import type { Instruments } from "./instruments.ts";
import { RATE } from "./tapes.ts";
import { TRACKS } from "./tracks.ts";
import type { Track } from "./tracks.ts";

// Plays the music. It was composed for this game and is written by scripts/music.ts, see art/music/pieces.ts. Each piece is
// made of parts of a few bars. They are fetched one after the other, and each one begins exactly when the last bar of the
// one before is over, while that still rings. So a piece goes on for ever, and only two parts of it are in memory.
//
// A piece is never begun again. Whoever leaves the village for a fight and comes back hears it go on where it was, and the
// old piece plays until the new one is ready. So there is music for as long as the game is open.

export type Mood = keyof typeof TRACKS;
export const MOODS = Object.keys(TRACKS) as Mood[];
const trackOf = (mood: Mood): Track => TRACKS[mood];
/** Which part comes at place `n`: the opening once, and then round and round. */
export function partAt(mood: Mood, n: number): string { const { opening, round } = trackOf(mood); return n < opening.length ? opening[n]! : round[(n - opening.length) % round.length]!; }
/** The mark changes with the music, so nobody hears an old part among new ones. */
export const addressOf = (mood: Mood, part: string): string => `/audio/music/${mood}/${part}.mp3?${trackOf(mood).mark}`;

/** Where a piece was left: in which part, and how many seconds after its first beat. */
export interface Place { readonly place: number; readonly into: number }
export type Places = Partial<Record<Mood, Place>>;
const START: Place = { place: 0, into: 0 };
/** A phone may throw a page away and load it again. Whoever opens the game after a longer time hears it from the beginning. */
const KEPT = "music-places", REMEMBERED = 30 * 60_000;
type Shelf = Pick<Storage, "getItem" | "setItem">;
export function readPlaces(shelf: Shelf, now = Date.now()): Places {
  try {
    const kept = JSON.parse(shelf.getItem(KEPT) ?? "null") as { at: number; places: Record<string, Place> } | null, good: Places = {};
    if (!kept || !(Math.abs(now - kept.at) < REMEMBERED)) return {};
    for (const mood of MOODS) { const { place, into } = kept.places[mood] ?? {}; if (Number.isInteger(place) && place! >= 0 && into! >= 0 && into! < trackOf(mood).parts[partAt(mood, place!)]!) good[mood] = { place: place!, into: into! }; }
    return good;
  } catch { return {}; }
}
export function keepPlaces(shelf: Shelf, places: Places, now = Date.now()): void { try { shelf.setItem(KEPT, JSON.stringify({ at: now, places })); } catch { /* Then it is forgotten with the page */ } }

/** Seconds. A part is handed over long before it begins, because a phone may stop to think while a fight is loaded, and the next one is unpacked when it is needed soon. */
const AHEAD = 5, SOON = 11;
/** Seconds in which one piece makes way for the other. */
const FADE = 0.35;
/** Milliseconds until a part that could not be fetched is asked for again. */
const PATIENCE = 5000;
type Decoder = (file: ArrayBuffer) => Promise<AudioBuffer>;
/** At the same rate as all other recordings. Twice as much would take twice the memory and sound the same on a phone. */
const unpack: Decoder = (file) => new OfflineAudioContext(2, 1, RATE).decodeAudioData(file);

interface Sounding { readonly source: AudioBufferSourceNode; readonly place: number; /** When its first beat was, or would have been. */ readonly since: number }

export class Score {
  /** What is wanted. What is heard follows as soon as it is there. */
  mood: Mood | null = null;
  private heard: Mood | null = null;
  private timer: ReturnType<typeof setInterval> | null = null;
  private out: GainNode | null = null;
  private sources: Sounding[] = [];
  /** When the next part begins, and how many there have been. */
  private next = 0;
  private place = 0;
  private readonly left: Places;
  /** As they came from the server, and ready to be played. */
  private readonly files = new Map<string, Promise<ArrayBuffer>>();
  private readonly ready = new Map<string, AudioBuffer | "soon">();
  private readonly instruments: Instruments;
  private readonly fetcher: (url: string) => Promise<Response>;
  private readonly decode: Decoder;
  constructor(instruments: Instruments, fetcher: (url: string) => Promise<Response> = (url) => fetch(url), decode: Decoder = unpack, left: Places = {}) { this.instruments = instruments; this.fetcher = fetcher; this.decode = decode; this.left = { ...left }; }

  /** Changes to another piece, or to none. */
  play(mood: Mood | null): void {
    if (mood === this.mood) return;
    this.mood = mood;
    if (!mood) return this.rest();
    this.timer ??= setInterval(() => this.go(), 400);
    this.go();
  }

  /** Hands over whatever begins soon. Time stands still while the sound is paused, and so does the music. */
  go(): void {
    const { mood } = this; if (!mood) return;
    if (mood !== this.heard) this.change(mood);
    const { heard } = this; if (!heard) return;
    const now = this.instruments.context.currentTime, part = partAt(heard, this.place);
    if (this.next - now < SOON) this.prepare(heard, part);
    const buffer = this.ready.get(addressOf(heard, part));
    if (!buffer || buffer === "soon" || this.next > now + AHEAD) return;
    // If the network was too slow, it goes on as soon as it can
    this.hand(heard, buffer, Math.max(this.next, now + 0.08), 0);
  }

  /** The old piece plays on until the new one is there. Then they pass each other. */
  private change(mood: Mood): void {
    const { place, into } = this.left[mood] ?? START, part = partAt(mood, place), buffer = this.ready.get(addressOf(mood, part));
    if (!buffer || buffer === "soon") return this.prepare(mood, part);
    this.leave();
    const now = this.instruments.context.currentTime, out = (this.out = this.instruments.seat("music"));
    this.heard = mood; this.place = place;
    // In the middle of a part it comes in softly. A beginning is meant to be heard as one
    if (into) { out.gain.setValueAtTime(0.0001, now); out.gain.setTargetAtTime(1, now + 0.08, FADE); }
    this.hand(mood, buffer, now + 0.08, into);
  }

  private hand(mood: Mood, buffer: AudioBuffer, at: number, into: number): void {
    const source = this.instruments.context.createBufferSource(), { place } = this, one: Sounding = { source, place, since: at - into };
    source.buffer = buffer; source.connect(this.out!); source.start(at, into); source.stop(one.since + buffer.length / RATE);
    source.onended = () => { this.sources = this.sources.filter((s) => s !== one); };
    this.sources.push(one);
    this.next = one.since + trackOf(mood).parts[partAt(mood, place)]!; this.place++;
    const following = partAt(mood, this.place), wanted = this.mood && this.mood !== mood ? addressOf(this.mood, partAt(this.mood, (this.left[this.mood] ?? START).place)) : null;
    for (const p of this.ready.keys()) if (p !== addressOf(mood, following) && p !== wanted) this.ready.delete(p);
    // Fetched now, and unpacked later
    void this.file(mood, following).catch(() => {});
  }

  private file(mood: Mood, part: string): Promise<ArrayBuffer> {
    const url = addressOf(mood, part), known = this.files.get(url); if (known) return known;
    const coming = this.fetcher(url).then((r) => { if (!r.ok) throw new Error(`${r.status} for ${url}`); return r.arrayBuffer(); });
    this.files.set(url, coming); coming.catch(() => setTimeout(() => this.files.delete(url), PATIENCE));
    return coming;
  }
  private prepare(mood: Mood, part: string): void {
    const url = addressOf(mood, part), needed = () => mood === this.mood || (mood === this.heard && this.mood !== null); if (this.ready.has(url)) return;
    this.ready.set(url, "soon");
    // Unpacking uses the file up, so it gets a copy
    void this.file(mood, part).then((f) => this.decode(f.slice(0))).then((b) => { if (!needed()) { this.ready.delete(url); return; } this.ready.set(url, b); this.go(); }, () => { setTimeout(() => this.ready.delete(url), PATIENCE); });
  }

  /** Where everything is right now, to be kept for later. */
  places(): Places {
    const { heard } = this; if (!heard) return { ...this.left };
    const now = this.instruments.context.currentTime, one = this.sources.filter((s) => s.since <= now).at(-1) ?? this.sources[0];
    if (!one) return { ...this.left, [heard]: { place: this.place, into: 0 } };
    const into = Math.max(0, now - one.since);
    return { ...this.left, [heard]: into < trackOf(heard).parts[partAt(heard, one.place)]! ? { place: one.place, into } : { place: one.place + 1, into: 0 } };
  }
  /** Lets the piece fade away, and remembers where it was. */
  private leave(): void {
    Object.assign(this.left, this.places());
    const now = this.instruments.context.currentTime, gain = this.out?.gain; gain?.cancelScheduledValues(now); gain?.setTargetAtTime(0.0001, now, FADE);
    for (const { source } of this.sources) source.stop(now + FADE * 6);
    this.sources = []; this.out = this.heard = null; this.next = 0;
  }
  private rest(): void { if (this.timer !== null) clearInterval(this.timer); this.timer = null; this.leave(); this.ready.clear(); }
  stop(): void { this.play(null); }
}
