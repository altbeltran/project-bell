import type { Element } from "@bell/engine";
import { pieceOf, placesIn } from "./wardrobe.ts";
import type { Appearance, AppearanceKey, Group } from "./wardrobe.ts";
import { settle } from "./appearance.ts";
import type { Progress } from "./appearance.ts";
import type { Discipline } from "./jutsu.ts";

// Eight ready-made ninjas for the creator, for the outfitter and for rivals. Each is a choice that anybody could make by
// hand. They add no rules, and they leave the face, the skin and the hair alone.

export interface Archetype {
  id: string;
  name: string;
  /** Null when any will do. */
  element: Element | null;
  discipline: Discipline | null;
  line: string;
  /** What this one cannot do, because the game has no rules for it. */
  note?: string;
  frame: Appearance["frame"];
  /** Everything that is not named here is plain. */
  look: Partial<Omit<Appearance, "frame">>;
}

export const ARCHETYPES: readonly Archetype[] = [
  {
    id: "wind", name: "Wind", element: "thorn", discipline: "edge", line: "Never quite stands still. Two ribbons, light shoes, quick blades.", frame: "lithe",
    look: { outfit: "pathfinder", cloth: "teal", lower: "close", lowerCloth: "sand", shoes: "tabi", headwear: "cord", neck: "streamer", weapon: "twin-blades" },
  },
  {
    id: "fire", name: "Fire", element: "ember", discipline: "warden", line: "Broad shoulders and short sleeves. Stamps, and swings wide.", frame: "broad",
    look: { outfit: "pathfinder", cloth: "vermilion", lower: "wide", lowerCloth: "ink", shoes: "boots", headwear: "cloth", shoulders: "plates", arms: "gloves", waist: "rope" },
  },
  {
    id: "water", name: "Water", element: "tide", discipline: "veil", line: "Wide sleeves, and a cloth that falls like a river. Every step flows into the next.", frame: "lithe",
    look: { outfit: "mystic", cloth: "indigo", lower: "wrap", lowerCloth: "snow", shoes: "sandals", headwear: "hairpin", ears: "tassels", waist: "none" },
  },
  {
    id: "lightning", name: "Lightning", element: "storm", discipline: "weaver", line: "Quite still, then suddenly there. Carries brass rods into the storm.", frame: "lithe",
    look: { outfit: "duellist", cloth: "plum", lower: "close", lowerCloth: "slate", shoes: "boots", headwear: "crest", back: "rods" },
  },
  {
    id: "earth", name: "Earth", element: "stone", discipline: "warden", line: "Low, wide and patient. Heavy hands and heavier boots.", frame: "broad",
    look: { outfit: "sentinel", cloth: "sand", lower: "plated", lowerCloth: "forest", shoes: "fur", headwear: "cloth", neck: "beads" },
  },
  {
    id: "arsenal", name: "Weapon specialist", element: null, discipline: "edge", line: "One weapon for every question, all of them on the back.", frame: "broad",
    look: { outfit: "duellist", cloth: "slate", lower: "own", lowerCloth: "vermilion", shoes: "iron", headwear: "cord", arms: "guards", waist: "pouches", legs: "knees", back: "rack" },
  },
  {
    id: "shadow", name: "Shadow assassin", element: null, discipline: null, line: "A hood, a white mask and a bell that no longer rings.", note: "A look only. There are no shadow techniques.", frame: "lithe",
    look: { outfit: "nightwatch", cloth: "ink", lower: "close", lowerCloth: "ink", shoes: "tabi", headwear: "hood", mask: "bone", weapon: "kunai" },
  },
  {
    id: "healer", name: "Medical ninja", element: null, discipline: null, line: "Wrapped arms, a satchel full of herbs and careful hands.", note: "A look only. Nobody can heal in a fight yet.", frame: "lithe",
    look: { outfit: "pathfinder", cloth: "snow", lower: "split", lowerCloth: "forest", shoes: "wraps", headwear: "cloth", ears: "bells", waist: "satchel" },
  },
];

const DRESSED: readonly Group[] = ["clothes", "headwear", "extras", "weapon", "aura"];
/** The places that an archetype decides about. */
export const DRESS_KEYS: readonly AppearanceKey[] = DRESSED.flatMap(placesIn);
const PLAIN: Partial<Appearance> = { outfit: "pathfinder", cloth: "teal", lower: "own", lowerCloth: "own", shoes: "sandals", weapon: "own" };

/** Somebody dressed like this, as far as they may be. `later` is what they still have to earn for the whole picture. */
export function dressAs({ look }: Archetype, who: Appearance, p: Progress): { look: Appearance; later: { key: AppearanceKey; id: string }[] } {
  const wanted = { ...who, ...Object.fromEntries(DRESS_KEYS.map((key) => [key, PLAIN[key] ?? "none"])), ...look } as Appearance, worn = settle(wanted, p);
  return { look: worn, later: DRESS_KEYS.filter((key) => worn[key] !== wanted[key] && pieceOf(key, wanted[key])?.unlock).map((key) => ({ key, id: wanted[key] })) };
}
