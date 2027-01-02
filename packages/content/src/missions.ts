import type { BattleSetup, FighterSetup } from "@bell/engine";
import { alone, cinderMoth, deserterSmith, hushedAcolyte, kilnMother, reiTsuzumi, roadBandit, slagHound, strawSentinel, weakened } from "./foes.ts";
import { weaponOf } from "./items.ts";
import type { Discipline } from "./jutsu.ts";
import { foeAt } from "./progression.ts";
import type { PersonId, Place } from "./world.ts";

export const MISSION_RANKS = ["D", "C", "B"] as const;
export type MissionRank = (typeof MISSION_RANKS)[number];
export const CATEGORY_NAMES = { story: "Story", boss: "Boss", daily: "Daily", hunting: "Hunting", escort: "Escort", training: "Training" } as const;
export type Category = keyof typeof CATEGORY_NAMES;

export interface Stage {
  name: string;
  place: Place;
  foes: () => FighterSetup[];
}

export interface MissionDef {
  id: string;
  name: string;
  rank: MissionRank;
  category: Category;
  /** Recommended level, and the level of everyone you meet. */
  level: number;
  /** One to five, as shown on the board. */
  difficulty: 1 | 2 | 3 | 4 | 5;
  from: PersonId;
  brief: string;
  objective: string;
  /** Said when the mission is done. */
  after: string;
  needs?: { mission?: string; level?: number };
  stages: readonly Stage[];
  xp: number;
  gold: number;
  /** Given once, for the first completion. A number is a weapon tier, matched to the discipline. */
  item?: string | 2 | 3;
  /**
   * "story" pays in full once, then half. "daily" can be done once a day. "always" pays in full every time.
   */
  repeat: "story" | "daily" | "always";
}

export const REPLAY_PERCENT = 50;
/** Side missions that pay double. Six more are added every day, up to three days' worth. */
export const RESTED = { perDay: 6, most: 18, multiplier: 2 } as const;

const stage = (name: string, place: Place, foes: () => FighterSetup[]): Stage => ({ name, place, foes });

export const MISSIONS: readonly MissionDef[] = [
  // ───────────── Chapter one: The Bell That Rang Backwards ─────────────
  {
    id: "first-toll", name: "First Toll", rank: "D", category: "story", level: 1, difficulty: 1, from: "doju", repeat: "story", xp: 100, gold: 40,
    brief: "You say you trained in a village nobody remembers. Fine. Show me what it taught you.",
    objective: "Defeat the Straw Sentinel", after: "That was no beginner's strike. Who are you?",
    stages: [stage("The Straw Sentinel", "training-yard", () => [alone(strawSentinel())])],
  },
  {
    id: "ash-road", name: "Smoke on the Ash Road", rank: "D", category: "story", level: 1, difficulty: 1, from: "sae", needs: { mission: "first-toll" }, repeat: "story", xp: 170, gold: 60, item: "ash-sandals",
    brief: "Slag hounds never leave the caldera. One is sitting on my road and eating my deliveries.",
    objective: "Drive off the slag hound", after: "It was running from something. So what frightens a hound made of fire?",
    stages: [stage("The Hungry Hound", "ash-road", () => [alone(slagHound())])],
  },
  {
    id: "toll-thieves", name: "The Toll Thieves", rank: "D", category: "story", level: 2, difficulty: 2, from: "sae", needs: { mission: "ash-road" }, repeat: "story", xp: 240, gold: 80, item: "wardens-hood",
    brief: "Somebody is robbing travellers, and only taking the bells from their belts. Find out who.",
    objective: "Defeat the lookout, then the thieves", after: "A sack of little bells, every one stuffed with wax. Who would pay for silence?",
    stages: [
      stage("The Lookout", "ash-road", () => [alone(roadBandit())]),
      stage("The Camp", "bandit-camp", () => ["bandit-1", "bandit-2"].map((id) => weakened(roadBandit(id), 88))),
    ],
  },
  {
    id: "rivals-courtesy", name: "A Rival's Courtesy", rank: "D", category: "story", level: 3, difficulty: 3, from: "doju", needs: { mission: "toll-thieves" }, repeat: "story", xp: 330, gold: 100, item: 2,
    brief: "Rei Tsuzumi has asked to test the newcomer. Politely. That is what worries me.",
    objective: "Win a duel with Rei Tsuzumi", after: "“Not bad, for somebody from nowhere. Take this. You will need it below.”",
    stages: [stage("Rei Tsuzumi", "old-dojo", () => [reiTsuzumi(3)])],
  },
  {
    id: "broken-forge", name: "The Broken Forge", rank: "C", category: "story", level: 4, difficulty: 3, from: "sae", needs: { mission: "rivals-courtesy" }, repeat: "story", xp: 500, gold: 140, item: "forge-wraps",
    brief: "One of our smiths walked out and took his hounds. He knows who is buying the wax.",
    objective: "Defeat the deserter and his hound", after: "“They came up from the kilns,” he said. “White masks. No mouths.”",
    stages: [stage("The Deserter", "forge", () => [deserterSmith(), slagHound()])],
  },
  {
    id: "moth-lanterns", name: "Moth Lanterns", rank: "C", category: "story", level: 5, difficulty: 3, from: "homare", needs: { mission: "broken-forge" }, repeat: "story", xp: 700, gold: 180, item: "moth-lantern",
    brief: "The valley lanterns guide the lost home. Tonight they are covered in burning wings.",
    objective: "Clear the lanterns of cinder moths", after: "In the last lantern sat a small white mask, still warm.",
    stages: [
      stage("The Lower Lanterns", "lantern-valley", () => [cinderMoth("moth-1"), cinderMoth("moth-2")]),
      stage("The Great Lantern", "lantern-valley", () => ["moth-1", "moth-2", "moth-3"].map((id) => weakened(cinderMoth(id), 86))),
    ],
  },
  {
    id: "voices-below", name: "Voices Below", rank: "C", category: "story", level: 6, difficulty: 4, from: "homare", needs: { mission: "moth-lanterns" }, repeat: "story", xp: 950, gold: 220, item: "cracked-bell",
    brief: "There is singing under the old kiln, and it stops whenever our bell rings. Go and listen.",
    objective: "Stop the Hushed ritual", after: "They were not breaking the bell. They were waking something with it.",
    stages: [
      stage("Hired Knives", "first-kilns", () => [roadBandit("bandit-1"), roadBandit("bandit-2")]),
      stage("The Hushed", "old-temple", () => [hushedAcolyte()]),
    ],
  },
  {
    id: "kiln-mother", name: "The Kiln Mother", rank: "B", category: "boss", level: 7, difficulty: 5, from: "homare", needs: { mission: "voices-below" }, repeat: "story", xp: 1200, gold: 400, item: 3,
    brief: "She fired the first bell of Kagaribi, and she sleeps in the heart of the kiln. She is awake now. Cool her, or dodge her breath.",
    objective: "Defeat the Kiln Mother", after: "Her fire burns low and even again. And far away, a second bell rings backwards.",
    stages: [stage("The Kiln Mother", "kiln-heart", () => [weakened(kilnMother, 93)])],
  },
  // ───────────── Side missions ─────────────
  {
    id: "form-practice", name: "Form Practice", rank: "D", category: "training", level: 1, difficulty: 1, from: "doju", needs: { mission: "first-toll" }, repeat: "always", xp: 45, gold: 15,
    brief: "The sentinel does not get bored. You will. Do it anyway.",
    objective: "Defeat the Straw Sentinel", after: "Again tomorrow.",
    stages: [stage("Morning Forms", "training-yard", () => [alone(strawSentinel())])],
  },
  {
    id: "night-watch", name: "Night Watch", rank: "D", category: "daily", level: 2, difficulty: 2, from: "sae", needs: { mission: "ash-road" }, repeat: "daily", xp: 150, gold: 80,
    brief: "Walk the road until dawn. Whatever is out there should be more afraid than you are.",
    objective: "Keep the Ash Road safe tonight", after: "A quiet road. Same again tomorrow night.",
    stages: [stage("Eyes in the Dark", "ash-road", () => [alone(slagHound())]), stage("Before Dawn", "withered-wood", () => [alone(roadBandit())])],
  },
  {
    id: "hound-hunt", name: "Hound Hunt", rank: "D", category: "hunting", level: 3, difficulty: 2, from: "sae", needs: { mission: "toll-thieves" }, repeat: "always", xp: 130, gold: 50,
    brief: "There are more of them this week. The smiths pay for the slag.",
    objective: "Defeat a pair of slag hounds", after: "Two fewer. They will not be missed.",
    stages: [stage("The Pair", "withered-wood", () => [slagHound("hound-1"), slagHound("hound-2")])],
  },
  {
    id: "glass-cart", name: "The Glassblower's Cart", rank: "D", category: "escort", level: 3, difficulty: 3, from: "sae", needs: { mission: "toll-thieves" }, repeat: "story", xp: 280, gold: 120, item: "travel-coat",
    brief: "Forty lanterns, one cart, one bad road. If they arrive in pieces, so do you.",
    objective: "Bring the cart through two ambushes", after: "Thirty-nine lanterns arrived whole. The glassblower says the last one is yours, with a coat to match.",
    stages: [stage("The First Bend", "ash-road", () => [alone(roadBandit())]), stage("The Narrow Bridge", "wind-pass", () => [roadBandit(), slagHound()])],
  },
  {
    id: "lantern-patrol", name: "Lantern Patrol", rank: "C", category: "daily", level: 5, difficulty: 3, from: "homare", needs: { mission: "moth-lanterns" }, repeat: "daily", xp: 330, gold: 130,
    brief: "Relight what has gone out, and be polite to anything that is only passing through.",
    objective: "Relight the valley lanterns", after: "The whole valley is glowing. Well done.",
    stages: [stage("Dark Lanterns", "lantern-valley", () => [cinderMoth(), slagHound()])],
  },
  {
    id: "deserter-bounty", name: "Deserter's Bounty", rank: "C", category: "hunting", level: 6, difficulty: 4, from: "sae", needs: { mission: "broken-forge" }, repeat: "always", xp: 270, gold: 100,
    brief: "He was not the only smith to walk out. Bring back their hammers.",
    objective: "Defeat the deserter and his hired knife", after: "Another hammer for the wall.",
    stages: [stage("The Cold Forge", "forge", () => [deserterSmith(), roadBandit()])],
  },
];

const byId = new Map(MISSIONS.map((m) => [m.id, m]));
export const missionById = (id: string): MissionDef | undefined => byId.get(id);
export const STORY = MISSIONS.filter((m) => m.category === "story" || m.category === "boss");

/** What still stands between a character and a mission. Null when it is open. */
export function lockedBy(m: MissionDef, level: number, done: (mission: string) => boolean): { mission: string } | { level: number } | null {
  if (m.needs?.mission && !done(m.needs.mission)) return { mission: m.needs.mission };
  if (m.needs?.level && level < m.needs.level) return { level: m.needs.level };
  return null;
}

export const rewardItem = (m: MissionDef, discipline: Discipline): string | null =>
  m.item === undefined ? null : typeof m.item === "number" ? weaponOf(discipline, m.item) : m.item;

/** Experience and gold for one completion. The server pays this, and the board shows it. */
export function payOf(m: MissionDef, at: { done: boolean; rested: boolean }): { xp: number; gold: number; rested: boolean } {
  const replay = m.repeat === "story" && at.done, first = m.repeat === "story" && !at.done;
  const rested = at.rested && !first, times = rested ? RESTED.multiplier : 1;
  const pay = (n: number) => Math.floor((n * (replay ? REPLAY_PERCENT : 100)) / 100) * times;
  return { xp: pay(m.xp), gold: pay(m.gold), rested };
}

export const missionFight = (m: MissionDef, stageIndex: number, player: FighterSetup): BattleSetup =>
  ({ mode: "pve", fighters: [player, ...m.stages[stageIndex]!.foes().map((f) => foeAt(f, m.level))] });
