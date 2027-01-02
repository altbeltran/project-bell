import type { Element } from "@bell/engine";
import type { Discipline } from "./jutsu.ts";

export const DISCIPLINE_INFO: Record<Discipline, { name: string; line: string }> = {
  edge: { name: "Weapon Arts", line: "Fast cuts, bleeding wounds, sudden finishes." },
  weaver: { name: "Ninjutsu", line: "Leave a seal, then set it off." },
  veil: { name: "Genjutsu", line: "Slow them, slip past them, steal their turn." },
  warden: { name: "Taijutsu", line: "Hold your ground and answer every blow." },
};

/** Where a fight or a conversation happens. Each has its own scene. */
export const PLACES = {
  "training-yard": "Training Yard",
  "ash-road": "Ash Road",
  "withered-wood": "Withered Wood",
  "old-dojo": "Old Dojo",
  "bandit-camp": "Bandit Camp",
  forge: "Broken Forge",
  "lantern-valley": "Lantern Valley",
  "old-temple": "Hushed Temple",
  "kiln-heart": "Heart of the Kiln",
  "first-kilns": "First Kilns",
  "wind-pass": "Streamer Pass",
  "stillfoot-falls": "Stillfoot Falls",
  "storm-rods": "Storm Rods",
  "bell-quarry": "Bell Quarry",
} as const;
export type Place = keyof typeof PLACES;

/** What travellers say about them. */
export const PLACE_LINES: Record<Place, string> = {
  "training-yard": "Straw, sweat, and Master Doju. Everybody starts here.",
  "ash-road": "The mountain road that brings the village its bread. Slag hounds have learned that too.",
  "withered-wood": "No leaf has grown here since the bell faltered. Somebody hangs little ones in the branches, for company.",
  "old-dojo": "The village guard trained here for two hundred years. The hatch leads down. The stairs lead to better views.",
  "bandit-camp": "Tents behind a fence of stolen timber. The bell on the watchtower has no voice.",
  forge: "Cold for the first time in ninety years. The roof fell in after the smith walked out.",
  "lantern-valley": "One lantern for everybody who never came home.",
  "old-temple": "Older than Kagaribi, and buried under it. Whoever prays here moves no lips.",
  "kiln-heart": "Where the first bell was fired. Nobody goes down there unless something wakes.",
  "first-kilns": "Cold since before the village had a name. Ferns grow where the fires were, and some nights something hums below.",
  "wind-pass": "The highest way out of the country. Travellers tie a strip of cloth to the ropes, and the wind reads it.",
  "stillfoot-falls": "Shinobi of Water learn to stand here first, and only then to fight.",
  "storm-rods": "Brass on a bare summit, put up to ask the sky for lightning. It answers.",
  "bell-quarry": "Every bell tower between the mountains and the sea was cut out of this one.",
};

/** The ground on which shinobi of each element train. Kagaribi is a village of fire. */
export const GROUNDS: Record<Element, Place> = { ember: "old-dojo", thorn: "wind-pass", stone: "bell-quarry", storm: "storm-rods", tide: "stillfoot-falls" };

export const HOME = { id: "kagaribi", name: "Kagaribi", line: "Village of Kilns" } as const;

export const PEOPLE = {
  sae: { name: "Captain Sae", role: "Mission desk" },
  doju: { name: "Master Doju", role: "Training yard" },
  homare: { name: "Elder Homare", role: "Keeper of the bell" },
} as const;
export type PersonId = keyof typeof PEOPLE;

/** What someone says in the village: the last line whose mission is done. The first line is for newcomers. */
const LINES: Record<PersonId, readonly [after: string | null, line: string][]> = {
  sae: [
    [null, "New face. Master Doju will want to see you fight before I send you anywhere."],
    ["first-toll", "Doju says you will do. The board is behind me, and the Ash Road needs walking."],
    ["toll-thieves", "Bells, of all things. Thieves take coin, not bells. Keep your eyes open."],
    ["broken-forge", "A smith does not leave his forge for nothing. Somebody paid him, or scared him."],
    ["voices-below", "White masks under my own village. Rest if you must, then go down there and end this."],
    ["kiln-mother", "The kilns are lit and the road is open. Kagaribi owes you, and I do not say that often."],
  ],
  doju: [
    [null, "Hoshigane? Never heard of it. But you stand like somebody taught you. Show me."],
    ["first-toll", "Good. Now stop admiring it and practise. The yard is open to any style."],
    ["rivals-courtesy", "Rei came back limping and smiling. I have not seen that before."],
    ["moth-lanterns", "Mark with one element, strike with another. If it rings, you did it right."],
    ["kiln-mother", "I have nothing left to teach you about standing still. Come and spar anyway."],
  ],
  homare: [
    [null, "You heard it as well, did you not? Our bell, ringing backwards. Nobody else will admit it."],
    ["ash-road", "Beasts come closer when a bell falters. Ours has faltered since the night you arrived."],
    ["toll-thieves", "Five bells hold five realms apart. A stolen one is not worth much. A silent one is."],
    ["voices-below", "The Hushed. I hoped they were a story we told to children."],
    ["kiln-mother", "Listen. Clear again, at last. But one of the other four just answered wrongly."],
  ],
};

export function lineOf(person: PersonId, done: (mission: string) => boolean): string {
  return LINES[person].findLast(([after]) => after === null || done(after))![1];
}
