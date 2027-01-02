import { finish } from "./dsp.ts";
import { FOLEY } from "./foley.ts";
import type { FoleyId } from "./foley.ts";
import { formsOf, speak } from "./voice.ts";
import type { CryId, ThroatId } from "./voice.ts";

// What was calculated once and is kept. It takes a few thousandths of a second each, so a fight has its sounds
// prepared while the fighters walk in, and nobody has to wait for a blow to be heard.

export const RATE = 32000;
/** How many forms there are of the same blow. */
export const TAKES = 3;
/** `/` and a number is a calculated sound, `@` and a number a recorded one. */
export type TapeId = `${FoleyId}/${number}` | `${ThroatId}:${CryId}/${number}` | `${ThroatId}:${CryId}@${number}`;

const kept = new Map<TapeId, Float32Array>();
/** Puts a recording beside what is calculated. */
export const keep = (id: TapeId, data: Float32Array): void => void kept.set(id, data);
export function tape(id: TapeId): Float32Array {
  let data = kept.get(id);
  if (!data) {
    const [name, n] = id.split("/") as [string, string], [who, cry] = name.split(":") as [ThroatId, CryId | undefined], take = Number(n), forms = cry ? formsOf(who, cry).length : 0;
    kept.set(id, (data = finish(cry ? speak(who, cry, take % forms, take, RATE) : FOLEY[name as FoleyId](take, RATE), RATE)));
  }
  return data;
}
/** Every cry has at least two takes, also when there is only one form of it. */
export const takesOf = (who: ThroatId, cry: CryId): number => { const n = formsOf(who, cry).length; return n && Math.max(2, n); };

/** One of `count`, but never the same twice in a row. */
const last = new Map<string, number>();
export function another(key: string, count: number): number {
  const was = last.get(key), n = was === undefined ? Math.floor(Math.random() * count) : (was + 1 + Math.floor(Math.random() * (count - 1))) % count;
  last.set(key, n);
  return n;
}

let helper: Worker | null = null;
/** Has these calculated by another core of the processor, so that the picture never waits. What is needed before that is calculated here. */
export function prepare(ids: readonly TapeId[]): void {
  const missing = ids.filter((id) => !kept.has(id));
  if (!missing.length || typeof Worker === "undefined") return;
  if (!helper) {
    helper = new Worker(new URL("./helper.ts", import.meta.url), { type: "module" });
    helper.onmessage = ({ data: [id, data] }: MessageEvent<[TapeId, Float32Array]>) => { if (!kept.has(id)) kept.set(id, data); };
    // Some browsers have no helpers. Then every sound is made when it is first heard
    helper.onerror = () => { helper = null; };
  }
  helper.postMessage(missing);
}
