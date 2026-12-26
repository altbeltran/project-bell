import { createHmac, randomBytes } from "node:crypto";
import type { Rng } from "@bell/engine";

export const newSeed = () => randomBytes(32);

/**
 * Each roll is a keyed hash of its position. Seeing any number of results reveals nothing about the
 * next one without the seed, and the same seed always replays the same fight.
 */
export function battleRng(seed: Buffer): Rng {
  const at = (stream: string) => (index: number) => createHmac("sha256", seed).update(`${stream}:${index}`).digest().readUInt32BE(0);
  return { combat: at("combat"), ai: at("ai") };
}
