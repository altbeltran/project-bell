import { Kysely, PostgresDialect } from "kysely";
import type { ColumnType, Generated, Transaction } from "kysely";
import pg from "pg";
import type { Action, BattleSetup, BattleState, Side } from "@bell/engine";
import type { Attributes, Character, Discipline } from "@bell/content";
import type { BattleResult, Contender } from "@bell/contracts";

// Only the tables and columns the code uses so far. The full schema is in migrations/.
type Json<T> = ColumnType<T, string, string>;

export interface Database {
  accounts: { id: Generated<string>; email: string | null; display_name: string; status: Generated<string>; created_at: Generated<Date> };
  sessions: { token_hash: Buffer; account_id: string; created_at: Generated<Date>; expires_at: Date };
  characters: {
    id: Generated<string>; account_id: string; name: string; discipline: Discipline; element_1: string; element_2: string | null;
    village: string | null; level: Generated<number>; xp: Generated<number>; rested: Generated<number>; rested_on: Generated<Date>;
    appearance: ColumnType<unknown, string | undefined, string>; sworn_at: ColumnType<Date | null, Date | undefined, Date>; active_battle_id: string | null; version: Generated<number>;
  };
  loadouts: { character_id: string; slot: number; name: string; attributes: Json<Attributes>; gear: Json<Character["gear"]> };
  items: { id: Generated<string>; character_id: string; item_def: string; enhancement: Generated<number>; origin_key: string; created_at: Generated<Date>; destroyed_at: ColumnType<Date | null, undefined, Date> };
  cosmetics_owned: { account_id: string; cosmetic_def: string; source: string; granted_at: Generated<Date> };
  story_progress: { character_id: string; mission_def: string; completions: number; first_clear: Date | null; last_clear: Date | null };
  mission_runs: {
    id: Generated<string>; character_id: string; mission_def: string; stage: Generated<number>;
    status: Generated<"active" | "completed" | "abandoned">; accepted_at: Generated<Date>; ended_at: Date | null;
  };
  battles: {
    id: Generated<string>; mode: string; encounter_def: string | null; engine_version: string; content_version: string; seed: Buffer;
    setup: Json<BattleSetup>; state: Json<BattleState>; version: Generated<number>; status: Generated<"active" | "finished" | "expired" | "void">;
    result: Json<BattleResult> | null; people: ColumnType<Record<string, Contender> | null, string | undefined, never>; mission_run_id: string | null; turn_deadline: Date | null; created_at: Generated<Date>; finished_at: Date | null;
  };
  battle_participants: { battle_id: string; character_id: string; side: Side; seat: Generated<string>; controlled: Generated<boolean>; missed: Generated<number> };
  battle_actions: { battle_id: string; seq: number; actor: string; action: Json<Action>; state_hash: Buffer; created_at: Generated<Date> };
  messages: { id: Generated<string>; channel: string; sender_id: string | null; body: string; created_at: Generated<Date>; hidden_at: ColumnType<Date | null, undefined, Date> };
  reports: { id: Generated<string>; reporter_id: string | null; target_kind: string; target_id: string; reason: string; status: Generated<"open" | "actioned" | "dismissed">; created_at: Generated<Date> };
  blocks: { account_id: string; blocked_id: string };
  wallets: { id: Generated<string>; owner_kind: string; owner_id: string | null; system_key: string | null; currency: string; balance: Generated<string> };
  ledger_transactions: { id: Generated<string>; idempotency_key: string; reason: string; ref: Json<object>; created_at: Generated<Date> };
  ledger_entries: { id: Generated<string>; transaction_id: string; wallet_id: string; amount: number };
}

export type Db = Kysely<Database>;
export type Tx = Transaction<Database>;

export function openDatabase(url: string, max = 10): Db {
  const pool = new pg.Pool({ connectionString: url, max });
  // A hosted database closes connections that nobody uses, for example when it goes to sleep. The next question opens a new one
  pool.on("error", (error) => console.warn(`The database closed a connection: ${error.message}`));
  return new Kysely<Database>({ dialect: new PostgresDialect({ pool }) });
}

/** True when the error is a unique-constraint violation, optionally on one named constraint. */
export const isDuplicate = (error: unknown, constraint?: string): boolean => {
  const e = error as { code?: string; constraint?: string };
  return e.code === "23505" && (constraint === undefined || e.constraint === constraint);
};
