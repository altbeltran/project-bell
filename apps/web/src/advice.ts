import { ATTRIBUTES, POINT_LIMIT, SLOTS, bonusOf, canWear, itemById, pointsAt, spent } from "@bell/content";
import type { Attribute, Attributes, Character, Discipline, OwnedItem, Slot } from "@bell/content";

// What the game suggests to somebody who does not want to count. Nothing here is saved before the player says so, and the server checks it like any other choice.

/** Where each discipline puts its points, one after the other and then from the start again. Attributes named twice grow twice as fast. */
const LEAN: Record<Discipline, readonly Attribute[]> = {
  edge: ["strength", "precision", "vitality", "strength", "swiftness"],
  weaver: ["strength", "vitality", "strength", "resolve", "precision"],
  veil: ["swiftness", "strength", "vitality", "swiftness", "precision"],
  warden: ["vitality", "resolve", "strength", "vitality", "resolve"],
};

/** Spends every point that is left. It only adds: what is spent already stays where it is. */
export function suggestPoints(hero: Pick<Character, "discipline" | "level">, from: Attributes): Attributes {
  const to = { ...from }, lean = LEAN[hero.discipline];
  let left = pointsAt(hero.level) - spent(from);
  for (let i = 0; left > 0 && ATTRIBUTES.some((a) => to[a] < POINT_LIMIT); i++) {
    // Once everything a discipline likes is full, the rest goes wherever there is room
    const a = lean[i % lean.length]!, at = to[a] < POINT_LIMIT ? a : lean.every((x) => to[x] >= POINT_LIMIT) ? ATTRIBUTES.find((x) => to[x] < POINT_LIMIT)! : null;
    if (!at) continue;
    to[at]++;
    left--;
  }
  return to;
}

type Piece = Pick<OwnedItem, "def" | "enhancement">;
/** Whether a piece is at least as good as another in everything, and better in something. Two pieces that are only different are a matter of taste. */
export function outdoes(piece: Piece, other: Piece | undefined): boolean {
  if (!other) return true;
  const a = bonusOf(itemById(piece.def)!, piece.enhancement), b = bonusOf(itemById(other.def)!, other.enhancement), keys = Object.keys(a) as (keyof typeof a)[];
  return keys.every((k) => a[k] >= b[k]) && keys.some((k) => a[k] > b[k]);
}

/** For every slot, the piece that is plainly better than what is worn there. An empty slot takes anything that fits. */
export function betterGear(hero: Pick<Character, "discipline" | "gear">, items: readonly OwnedItem[]): { slot: Slot; item: OwnedItem }[] {
  return SLOTS.flatMap((slot) => {
    const worn = items.find((o) => o.id === hero.gear[slot]);
    const best = items.filter((o) => { const def = itemById(o.def); return def?.slot === slot && canWear(def, hero.discipline); }).reduce((top, o) => (outdoes(o, top) ? o : top), worn);
    return best && best !== worn ? [{ slot, item: best }] : [];
  });
}
