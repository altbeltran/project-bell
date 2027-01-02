import { z } from "zod";
import { APPEARANCE, ATTRIBUTES, DISCIPLINES, FORMATS, MAX_ENHANCEMENT, PARTNERS, POINT_LIMIT, SLOTS, formatById } from "@bell/content";
import type { Appearance, AppearanceKey, Attribute, Character, FormatId, OwnedItem } from "@bell/content";
import { ELEMENTS } from "@bell/engine";
import type { BattleEvent, BattleSetup, BattleState, Outcome } from "@bell/engine";

const id = z.string().min(1).max(64);

// ───────────── What the browser may ask for. Choices only: never an amount, a price or a result. ─────────────

/** Continues a session, or starts a guest. While the game is tested, only those who know the code can start one. */
export const OpenSession = z.object({ code: z.string().max(64).optional() });
export type OpenSession = z.infer<typeof OpenSession>;

/** Letters and digits, with single spaces, hyphens or apostrophes between them. */
export const CharacterName = z.string().min(3, "Use at least 3 characters").max(16, "Use at most 16 characters")
  .regex(/^[A-Za-zÀ-ÖØ-öø-ÿ][A-Za-zÀ-ÖØ-öø-ÿ0-9]*(?:[ '-][A-Za-zÀ-ÖØ-öø-ÿ0-9]+)*$/, "Use letters and numbers, starting with a letter")
  .refine((n) => !/^unsworn/i.test(n), "That name is reserved");

const Looks = z.strictObject(Object.fromEntries(Object.entries(APPEARANCE).map(([key, options]) => [key, z.enum(options)])) as unknown as { [K in AppearanceKey]: z.ZodType<Appearance[K]> });

export const CreateCharacter = z.strictObject({ name: CharacterName, discipline: z.enum(DISCIPLINES), element: z.enum(ELEMENTS), appearance: Looks });
export type CreateCharacter = z.infer<typeof CreateCharacter>;

/** The whole look at once. Whether each piece has been earned is for the server to know, so nothing here claims it. */
export const ChangeLooks = z.strictObject({ appearance: Looks });
export type ChangeLooks = z.infer<typeof ChangeLooks>;

const points = z.int().min(0).max(POINT_LIMIT);
/** The whole spread at once, so that spending and resetting are the same request. */
export const SetAttributes = z.strictObject(Object.fromEntries(ATTRIBUTES.map((a) => [a, points])) as Record<Attribute, typeof points>);
export type SetAttributes = z.infer<typeof SetAttributes>;

export const ChooseElement = z.strictObject({ element: z.enum(ELEMENTS) });
export type ChooseElement = z.infer<typeof ChooseElement>;

export const WearItem = z.strictObject({ slot: z.enum(SLOTS), item: z.uuid().nullable() });
export type WearItem = z.infer<typeof WearItem>;

/** Names the step being bought, so that a repeated request cannot buy a second one. */
export const Enhance = z.strictObject({ to: z.int().min(1).max(MAX_ENHANCEMENT) });
export type Enhance = z.infer<typeof Enhance>;

export const AcceptMission = z.strictObject({ mission: id });
export type AcceptMission = z.infer<typeof AcceptMission>;

const style = {
  discipline: z.enum(DISCIPLINES),
  elements: z.tuple([z.enum(ELEMENTS), z.enum(ELEMENTS)]).refine(([a, b]) => a !== b, "Choose two different elements"),
};
/** A practice fight at the Training Ground. */
export const StartBattle = z.strictObject({ encounter: id, ...style });
export type StartBattle = z.infer<typeof StartBattle>;

const row = z.enum(["front", "back"]);
/**
 * A practice fight between two teams. Everybody but the player is played by the AI. The player arranges their own
 * side, and the server finds the rivals. In a duel nobody has a row, so it is ignored there.
 */
export const StartTeamBattle = z.strictObject({
  format: z.enum(FORMATS.map((f) => f.id) as [FormatId, ...FormatId[]]), ...style, row,
  allies: z.array(z.strictObject({ partner: z.enum(PARTNERS), ...style, row })).max(4),
}).refine((t) => t.allies.length === formatById(t.format)!.size - 1, "This format needs a different number of allies")
  .refine((t) => new Set(t.allies.map((a) => a.partner)).size === t.allies.length, "Nobody can stand in two places")
  .refine((t) => t.format === "1v1" || [t, ...t.allies].some((m) => m.row === "front"), "Somebody has to stand in front");
export type StartTeamBattle = z.infer<typeof StartTeamBattle>;

/** A search for a rival: a real person, never the AI. Two people who type the same word only meet each other. */
export const FindRival = z.strictObject({ ...style, word: z.string().trim().toLowerCase().regex(/^[\p{L}\p{N}]{3,16}$/u, "Use 3 to 16 letters or numbers").optional() });
export type FindRival = z.infer<typeof FindRival>;

export const MAX_MESSAGE = 200;
/** Links and addresses are how strangers lead others out of the game, so nobody can send them. */
const LINK = /https?:|www\.|\S@\S+\.\S|[\p{L}\p{N}-]\.(?:com|net|org|gg|io|me|ly|co|app|xyz|ru|ph|uk|info|link|site|shop|tv|to)(?![\p{L}\p{N}])/iu;
/** One line of plain text. Signs that nobody can see, or that turn the writing around, are taken out. */
export const Say = z.strictObject({
  words: z.string().max(1000).transform((t) => t.normalize("NFC").replace(/[\p{Cf}\p{Co}\p{Cn}]/gu, "").replace(/[\p{Cc}\s]+/gu, " ").trim())
    .pipe(z.string().min(1, "Write something first").max(MAX_MESSAGE, `Use at most ${MAX_MESSAGE} letters`).refine((t) => !LINK.test(t), "Links and addresses are not allowed here")),
});
export type Say = z.input<typeof Say>;

/** `turn` is the turn the player was looking at. If the fight has moved on, nothing happens. */
export const TakeTurn = z.strictObject({ turn: z.int().min(0).max(10_000), action: id, target: id });
export type TakeTurn = z.infer<typeof TakeTurn>;

// ───────────── What the server answers ─────────────

export interface Me {
  name: string;
  /** Null until the player has created their character. */
  character: Character | null;
  gold: number;
  items: OwnedItem[];
  /** Missions done at least once. `today` matters for daily missions. */
  missions: Record<string, { times: number; today: boolean }>;
  run: { mission: string; stage: number } | null;
  /** Side missions that will still pay double. */
  rested: number;
  record: { won: number; lost: number };
  /** Pieces of the wardrobe that belong to the account, whatever the character has done. */
  cosmetics: string[];
}

export interface Standing {
  level: number;
  xp: number;
}

export interface BattleResult {
  winner: Outcome;
  /** "left": somebody let too many of their turns pass. */
  reason: "fought" | "forfeit" | "left";
  /** Only for fights that belong to a mission. */
  mission?: {
    id: string;
    /** The stage just fought, counted from zero. */
    stage: number;
    done: boolean;
    /** Sent when the mission is done. */
    reward?: { xp: number; gold: number; rested: boolean; item: string | null; from: Standing; to: Standing };
  };
}

/** Somebody in a fight between people, as everybody in it sees them. */
export interface Contender {
  level: number;
  appearance: Appearance;
  /** How fine their weapon is, from 1 to 3. */
  tier: number;
}

export interface BattleView {
  id: string;
  /** Only in a fight between people: who they are, by seat, and how many milliseconds are left for this turn. */
  rivals?: { people: Record<string, Contender>; left: number | null };
  /** A practice fight, "mission/stage", or a format such as "3v3". */
  encounter: string;
  /** The fighter who is yours. Your side is always shown on the left, whichever it is. */
  seat: string;
  turn: number;
  status: "active" | "finished";
  setup: BattleSetup;
  state: BattleState;
  result: BattleResult | null;
}

export interface TurnResult {
  battle: BattleView;
  events: BattleEvent[];
}

/** News about a fight between people: what the other one did, or that it has begun. */
export interface FightNews extends TurnResult {
  /** The turn that the events follow on. Whoever has missed something in between shows the result directly. */
  from: number;
  /** The seat of somebody whose time was up. They dodged, or gathered chakra. */
  missed?: string;
}

/** Real numbers: everybody who has the game open, and everybody who is looking for a rival. */
export interface Crowd {
  online: number;
  waiting: number;
}

export interface ArenaNews extends Crowd {
  /** Fights against people only. */
  record: { won: number; lost: number; drawn: number };
  last: { rival: string; outcome: "won" | "lost" | "drawn"; reason: BattleResult["reason"]; at: string }[];
}

export interface ChatMessage {
  id: string;
  name: string;
  level: number;
  words: string;
  at: string;
}
export interface ChatNews {
  messages: ChatMessage[];
  /** Names of those whose messages this player does not want to see. */
  blocked: string[];
}

/** What the server tells a browser without being asked, by the name of the event. */
export interface LiveEvents {
  /** The first word on every connection. After a gap it says what the browser has to ask for. */
  hello: Crowd & { searching: boolean; fight: string | null };
  crowd: Crowd;
  fight: FightNews;
  chat: ChatMessage;
  /** A message was taken away. */
  unsaid: { id: string };
}

export type ErrorCode =
  | "bad_request" | "signed_out" | "not_found" | "illegal_action" | "turn_passed" | "already_fighting"
  | "name_taken" | "needs_code" | "slow_down" | "not_allowed" | "not_enough_gold" | "too_many_requests" | "server_error";

export interface ApiErrorBody {
  error: ErrorCode;
  message: string;
  /** Sent with turn_passed and already_fighting, so the client can catch up at once. */
  battle?: BattleView;
}
