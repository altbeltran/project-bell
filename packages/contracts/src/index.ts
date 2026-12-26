import { z } from "zod";
import { DISCIPLINES } from "@bell/content";
import { ELEMENTS } from "@bell/engine";
import type { BattleEvent, BattleSetup, BattleState } from "@bell/engine";

const id = z.string().min(1).max(64);

export const StartBattle = z.strictObject({
  encounter: id,
  discipline: z.enum(DISCIPLINES),
  elements: z.tuple([z.enum(ELEMENTS), z.enum(ELEMENTS)]).refine(([a, b]) => a !== b, "Choose two different elements"),
});
export type StartBattle = z.infer<typeof StartBattle>;

/** `turn` is the turn the player was looking at. If the fight has moved on, nothing happens. */
export const TakeTurn = z.strictObject({ turn: z.int().min(0).max(10_000), action: id, target: id });
export type TakeTurn = z.infer<typeof TakeTurn>;

export interface Me {
  name: string;
  mon: number;
  build: { discipline: StartBattle["discipline"]; elements: StartBattle["elements"] } | null;
}

export interface BattleView {
  id: string;
  encounter: string;
  turn: number;
  status: "active" | "finished";
  setup: BattleSetup;
  state: BattleState;
  result: { winner: 0 | 1; reason: "fought" | "forfeit"; reward: number } | null;
}

export interface TurnResult {
  battle: BattleView;
  events: BattleEvent[];
}

export type ErrorCode = "bad_request" | "signed_out" | "not_found" | "illegal_action" | "turn_passed" | "already_fighting" | "too_many_requests" | "server_error";

export interface ApiErrorBody {
  error: ErrorCode;
  message: string;
  /** Sent with turn_passed and already_fighting, so the client can catch up at once. */
  battle?: BattleView;
}
