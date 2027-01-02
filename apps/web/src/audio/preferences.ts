// What the player has chosen to hear. Kept by the browser, like every other setting.

export const VOLUMES = ["master", "music", "voice", "sfx"] as const;
export type Volume = (typeof VOLUMES)[number];
export interface AudioPreferences {
  /** From 0 to 100. */
  readonly volume: Readonly<Record<Volume, number>>;
  /** Everything at once. */
  readonly on: boolean;
  readonly voices: boolean;
  /** Blows, jutsu and everything else in a fight. Menus are heard all the same. */
  readonly effects: boolean;
}
export const USUAL: AudioPreferences = { volume: { master: 100, music: 60, voice: 100, sfx: 100 }, on: true, voices: true, effects: true };

/** The first two were there before, and players have them in their browsers. */
const KEYS = { on: "sound", voices: "voices", effects: "effects", volume: "volume" } as const;
type Shelf = Pick<Storage, "getItem" | "setItem">;
/** A browser may refuse to keep anything. Then the choice lasts as long as the page. */
const ask = (shelf: Shelf, key: string) => { try { return shelf.getItem(key); } catch { return null; } };

export function readPreferences(shelf: Shelf): AudioPreferences {
  const volume = { ...USUAL.volume };
  try {
    const kept = JSON.parse(ask(shelf, KEYS.volume) ?? "{}") as Partial<Record<Volume, unknown>> | null;
    for (const v of VOLUMES) { const n = kept?.[v]; if (typeof n === "number" && Number.isFinite(n)) volume[v] = Math.round(Math.max(0, Math.min(100, n))); }
  } catch { /* Somebody else wrote there. The usual volumes are fine */ }
  return { volume, on: ask(shelf, KEYS.on) !== "off", voices: ask(shelf, KEYS.voices) !== "off", effects: ask(shelf, KEYS.effects) !== "off" };
}
export function keepPreferences(shelf: Shelf, p: AudioPreferences): void {
  try { for (const k of ["on", "voices", "effects"] as const) shelf.setItem(KEYS[k], p[k] ? "on" : "off"); shelf.setItem(KEYS.volume, JSON.stringify(p.volume)); } catch { /* See above */ }
}
/** Ears hear in steps of their own: half of the slider should sound half as loud. */
export const loudnessOf = (percent: number): number => (percent / 100) ** 1.7;
