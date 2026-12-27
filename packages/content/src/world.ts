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
  "bandit-camp": "Bandit Camp",
  forge: "Broken Forge",
  "lantern-valley": "Lantern Valley",
  "old-temple": "Hushed Temple",
  "kiln-heart": "Heart of the Kiln",
} as const;
export type Place = keyof typeof PLACES;

/** What travellers say about them. */
export const PLACE_LINES: Record<Place, string> = {
  "training-yard": "Straw, sweat, and Master Doju. Everybody starts here.",
  "ash-road": "The mountain road that brings the village its bread. Slag hounds have learned that too.",
  "bandit-camp": "Tents behind a fence of stolen timber. The bell on the watchtower has no voice.",
  forge: "Cold for the first time in ninety years. The roof fell in after the smith walked out.",
  "lantern-valley": "One lantern for everybody who never came home.",
  "old-temple": "Older than Kagaribi, and buried under it. Whoever prays here moves no lips.",
  "kiln-heart": "Where the first bell was fired. Nobody goes down there unless something wakes.",
};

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
