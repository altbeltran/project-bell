import { z } from "zod";
import { APPEARANCE, ATTRIBUTES, DISCIPLINES, MAX_ENHANCEMENT, POINT_LIMIT, SLOTS } from "@bell/content";
import type { Appearance, AppearanceKey, Attribute, Character, OwnedItem } from "@bell/content";
import { ELEMENTS } from "@bell/engine";
import type { BattleEvent, BattleSetup, BattleState } from "@bell/engine";

const id = z.string().min(1).max(64);

// ───────────── What the browser may ask for. Choices only: never an amount, a price or a result. ─────────────

/** Letters and digits, with single spaces, hyphens or apostrophes between them. */
export const CharacterName = z.string().min(3, "Use at least 3 characters").max(16, "Use at most 16 characters")
  .regex(/^[A-Za-zÀ-ÖØ-öø-ÿ][A-Za-zÀ-ÖØ-öø-ÿ0-9]*(?:[ '-][A-Za-zÀ-ÖØ-öø-ÿ0-9]+)*$/, "Use letters and numbers, starting with a letter")
  .refine((n) => !/^unsworn/i.test(n), "That name is reserved");

const Looks = z.strictObject(Object.fromEntries(Object.entries(APPEARANCE).map(([key, options]) => [key, z.enum(options)])) as unknown as { [K in AppearanceKey]: z.ZodType<Appearance[K]> });

export const CreateCharacter = z.strictObject({ name: CharacterName, discipline: z.enum(DISCIPLINES), element: z.enum(ELEMENTS), appearance: Looks });
export type CreateCharacter = z.infer<typeof CreateCharacter>;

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

/** A practice fight at the Training Ground. */
export const StartBattle = z.strictObject({
  encounter: id,
  discipline: z.enum(DISCIPLINES),
  elements: z.tuple([z.enum(ELEMENTS), z.enum(ELEMENTS)]).refine(([a, b]) => a !== b, "Choose two different elements"),
});
export type StartBattle = z.infer<typeof StartBattle>;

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
}

export interface Standing {
  level: number;
  xp: number;
}

export interface BattleResult {
  winner: 0 | 1;
  reason: "fought" | "forfeit";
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

export interface BattleView {
  id: string;
  /** A practice fight, or "mission/stage". */
  encounter: string;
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

export type ErrorCode =
  | "bad_request" | "signed_out" | "not_found" | "illegal_action" | "turn_passed" | "already_fighting"
  | "name_taken" | "not_allowed" | "not_enough_gold" | "too_many_requests" | "server_error";

export interface ApiErrorBody {
  error: ErrorCode;
  message: string;
  /** Sent with turn_passed and already_fighting, so the client can catch up at once. */
  battle?: BattleView;
}
