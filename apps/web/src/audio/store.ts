import { RATE } from "./tapes.ts";
import { RECORDINGS } from "./recordings.ts";

// Recordings made with ElevenLabs while the game is developed. Each file holds many of them behind one another, because a
// hundred small files would take a phone much longer than one. A file is fetched once it is needed, and only what somebody
// in this fight can say is kept. Whatever is missing or fails is calculated instead, so nobody ever waits for it.

type Cut = readonly [start: number, length: number];
export type PackId = keyof typeof RECORDINGS;
const PACKS = RECORDINGS as Record<string, { readonly mark: string; readonly clips: Readonly<Record<string, Cut>> }>;
export const packOf = (id: string): PackId | undefined => (id in PACKS ? (id as PackId) : undefined);
/** Which recordings a file holds, whether it has been fetched or not. */
export const clipsIn = (pack: string): readonly string[] => Object.keys(PACKS[pack]?.clips ?? {});
/** In which file a sound effect is. Their names are different in all files, unlike those of voices. */
const HOLDING = new Map(Object.entries(PACKS).flatMap(([pack, { clips }]) => (pack.startsWith("sfx/") ? Object.keys(clips).map((c) => [c, pack as PackId] as const) : [])));
export const packHolding = (clip: string): PackId | undefined => HOLDING.get(clip);
/** The mark changes with the file, so nobody hears an old one with a new list. */
export const addressOf = (pack: PackId): string => `/audio/${pack}.mp3?${PACKS[pack]!.mark}`;

/**
 * One recording out of the whole file. Decoders put a little silence in front of an MP3, each a different amount, and a cry
 * that comes late no longer belongs to the blow. So it begins where something is heard.
 */
export function cutOut(whole: Float32Array, [start, length]: Cut, rate = RATE): Float32Array<ArrayBuffer> {
  const from = Math.max(0, Math.round((start - 0.02) * rate)), to = Math.min(whole.length, Math.round((start + 0.075) * rate));
  let at = from;
  while (at < to && Math.abs(whole[at]!) < 0.012) at++;
  const begin = at === to ? Math.round(start * rate) : Math.max(0, at - Math.round(rate * 0.002)), out = new Float32Array(whole.subarray(begin, begin + Math.round(length * rate))), soft = Math.min(out.length >> 2, Math.round(rate * 0.012));
  for (let i = 0; i < soft; i++) out[out.length - 1 - i]! *= i / soft;
  return out;
}

interface Shelf { readonly clips: Map<string, AudioBuffer>; readonly asked: Set<string>; loading: Promise<boolean> }
/** Takes care of fetching, decoding and letting go. */
export class RecordingStore {
  private readonly shelves = new Map<PackId, Shelf>();
  private readonly fetcher: (url: string) => Promise<Response>;
  constructor(fetcher: (url: string) => Promise<Response> = (url) => fetch(url)) { this.fetcher = fetcher; }

  /** Ready to be played, or nothing. Never waits. */
  get(pack: string, clip: string): AudioBuffer | undefined { return this.shelves.get(pack as PackId)?.clips.get(clip); }
  has = (pack: string, clip: string): boolean => this.get(pack, clip) !== undefined;

  /** Fetches a file, or only what is `wanted` of it. Says whether it is there. After a failure the next fight may try again. */
  load(pack: string, wanted: readonly string[] = clipsIn(pack)): Promise<boolean> {
    const id = packOf(pack);
    if (!id || typeof OfflineAudioContext === "undefined") return Promise.resolve(false);
    const shelf = this.shelves.get(id) ?? { clips: new Map(), asked: new Set(), loading: Promise.resolve(true) } satisfies Shelf, news = wanted.filter((c) => c in PACKS[id]!.clips && !shelf.asked.has(c));
    if (!news.length) return shelf.loading;
    for (const c of news) shelf.asked.add(c);
    this.shelves.set(id, shelf);
    const before = shelf.loading;
    return (shelf.loading = (async () => {
      try {
        const answer = await this.fetcher(addressOf(id));
        if (!answer.ok) throw new Error(`${answer.status} for ${id}`);
        const desk = new OfflineAudioContext(1, 1, RATE), whole = (await desk.decodeAudioData(await answer.arrayBuffer())).getChannelData(0);
        // Nobody needs it any more
        if (this.shelves.get(id) !== shelf) return false;
        for (const c of news) { const data = cutOut(whole, PACKS[id]!.clips[c]!); if (!data.length) continue; const buffer = desk.createBuffer(1, data.length, RATE); buffer.getChannelData(0).set(data); shelf.clips.set(c, buffer); }
        return await before;
      } catch { for (const c of news) shelf.asked.delete(c); return false; }
    })());
  }

  /** Lets go of every file that is not among these. A phone has little memory. */
  keepOnly(packs: ReadonlySet<string>): void { for (const id of this.shelves.keys()) if (!packs.has(id)) this.shelves.delete(id); }
  get size(): number { return this.shelves.size; }
}
