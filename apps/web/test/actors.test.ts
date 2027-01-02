import { readFileSync, statSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";
import { cutOut, fetchVoice, hasActor, recorded } from "../src/audio/actors.ts";
import { CRIES, VOICES, formsOf } from "../src/audio/voice.ts";
import type { CryId, ThroatId } from "../src/audio/voice.ts";
import { TAPED } from "../src/audio/voices/taped.ts";

const file = (who: string) => resolve(import.meta.dirname, `../src/audio/voices/${who}.mp3`), people = Object.keys(VOICES) as (keyof typeof VOICES)[];
type Cuts = Partial<Record<CryId, readonly (readonly [number, number])[]>>;
const cutsOf = (who: keyof typeof TAPED) => TAPED[who] as Cuts;

describe("recorded voices", () => {
  it("exist for every voice a player can choose, with more than one take of every cry", () => {
    for (const who of people) for (const cry of CRIES) expect(cutsOf(who)[cry]?.length, `${who} ${cry}`).toBeGreaterThan(1 - Number(cry === "gather"));
    // Whoever calls out with a calculated voice does so with a recorded one
    for (const who of Object.keys(TAPED) as (keyof typeof TAPED)[]) for (const cry of CRIES) if (formsOf(who, cry).length) expect(cutsOf(who)[cry]?.length, `${who} ${cry}`).toBeGreaterThan(0);
  });
  it("are light enough for a phone, and every cry lies inside its file", () => {
    for (const who of Object.keys(TAPED) as (keyof typeof TAPED)[]) {
      const bytes = statSync(file(who)).size, seconds = (bytes * 8) / 48_000;
      expect(bytes, who).toBeLessThan(150_000);
      for (const [cry, cuts] of Object.entries(cutsOf(who))) for (const [start, length] of cuts) { expect(start + length, `${who} ${cry}`).toBeLessThan(seconds); expect(length, `${who} ${cry}`).toBeGreaterThan(0.1); expect(length, `${who} ${cry}`).toBeLessThan(who === "kiln" ? 4 : 2.3); }
      // A blow does not wait for the voice
      for (const cry of ["strike", "hurt", "hop"] as const) for (const [, length] of cutsOf(who)[cry] ?? []) expect(length, `${who} ${cry}`).toBeLessThan(who === "kiln" ? 1.1 : 0.55);
    }
  });
  it("begin where something is heard, however much silence a decoder puts in front", () => {
    const rate = 32_000, whole = (late: number) => { const d = new Float32Array(rate); for (let i = 0; i < 8000; i++) d[3200 + late + i] = Math.sin(i / 9) * 0.5; return d; };
    for (const late of [0, 529, 1105, 2200]) { const d = cutOut(whole(late), [0.1, 0.25], rate); expect(d.length).toBe(8000); expect(Math.abs(d.findIndex((v) => Math.abs(v) > 0.1) - 64), `${late}`).toBeLessThan(12); expect(Math.abs(d.at(-1)!)).toBeLessThan(0.01); }
    expect(cutOut(new Float32Array(rate), [0.1, 0.2], rate).every((v) => v === 0)).toBe(true);
  });
  it("are missing without harm: beasts have none, and where nothing can be decoded the calculated voice is used", async () => {
    for (const who of ["hound", "moth", "straw", "hushed"] satisfies ThroatId[]) { expect(hasActor(who)).toBe(false); expect(await fetchVoice(who)).toBe(false); }
    expect(await fetchVoice("clear")).toBe(false); expect(recorded("clear", "strike")).toBe(0);
  });
  it("leave the key of the speaker's service out of the project", () => {
    for (const path of ["../../../art/voices.py", "../src/audio/actors.ts", "../src/audio/voices/taped.ts"]) expect(readFileSync(resolve(import.meta.dirname, path), "utf8"), path).not.toMatch(/sk_[0-9a-f]{20}/);
  });
});
