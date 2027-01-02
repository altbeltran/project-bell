import { RATE, keep } from "./tapes.ts";
import type { TapeId } from "./tapes.ts";
import type { CryId, ThroatId } from "./voice.ts";
import { TAPED } from "./voices/taped.ts";

// Voices that were recorded. Each is one file with all its cries behind one another, fetched when somebody with this voice
// enters a fight. Until it is there, or if it never comes, the calculated voice is heard. Nobody waits for it.

type Cut = readonly [start: number, length: number];
const LISTS: Partial<Record<ThroatId, Partial<Record<CryId, readonly Cut[]>>>> = TAPED;
const FILES: Partial<Record<ThroatId, string>> = {
  bright: new URL("./voices/bright.mp3", import.meta.url).href, soft: new URL("./voices/soft.mp3", import.meta.url).href, clear: new URL("./voices/clear.mp3", import.meta.url).href, calm: new URL("./voices/calm.mp3", import.meta.url).href,
  deep: new URL("./voices/deep.mp3", import.meta.url).href, rough: new URL("./voices/rough.mp3", import.meta.url).href, smith: new URL("./voices/smith.mp3", import.meta.url).href, kiln: new URL("./voices/kiln.mp3", import.meta.url).href,
};

/**
 * One cry out of the whole recording. Decoders put a little silence in front of an MP3, each a different amount, and a cry
 * that comes late no longer belongs to the blow. So it begins where something is heard.
 */
export function cutOut(whole: Float32Array, [start, length]: Cut, rate = RATE): Float32Array {
  const from = Math.max(0, Math.round((start - 0.02) * rate)), to = Math.min(whole.length, Math.round((start + 0.075) * rate));
  let at = from;
  while (at < to && Math.abs(whole[at]!) < 0.012) at++;
  const begin = at === to ? Math.round(start * rate) : Math.max(0, at - Math.round(rate * 0.002)), out = whole.slice(begin, begin + Math.round(length * rate)), soft = Math.min(out.length >> 2, Math.round(rate * 0.012));
  for (let i = 0; i < soft; i++) out[out.length - 1 - i]! *= i / soft;
  return out;
}

const there = new Set<ThroatId>(), coming = new Map<ThroatId, Promise<boolean>>();
/** How many recordings there are of a cry, or none if they have not arrived. */
export const recorded = (who: ThroatId, cry: CryId): number => (there.has(who) ? (LISTS[who]?.[cry]?.length ?? 0) : 0);
export const hasActor = (who: ThroatId): boolean => who in LISTS;

/** Fetches a voice once. Says whether it is there. After a failure the next fight may try again. */
export function fetchVoice(who: ThroatId): Promise<boolean> {
  const list = LISTS[who], file = FILES[who];
  if (!list || !file || typeof OfflineAudioContext === "undefined") return Promise.resolve(false);
  const known = coming.get(who); if (known) return known;
  const made = (async () => {
    const answer = await fetch(file); if (!answer.ok) throw new Error(`${answer.status} for the voice ${who}`);
    const whole = (await new OfflineAudioContext(1, 1, RATE).decodeAudioData(await answer.arrayBuffer())).getChannelData(0);
    for (const [cry, cuts] of Object.entries(list) as [CryId, readonly Cut[]][]) cuts.forEach((cut, n) => keep(`${who}:${cry}@${n}` satisfies TapeId, cutOut(whole, cut)));
    there.add(who);
    return true;
  })().catch(() => { coming.delete(who); return false; });
  coming.set(who, made);
  return made;
}
