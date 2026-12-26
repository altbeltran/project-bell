import { Kysely, PostgresDialect } from "kysely";
import type { ColumnType, Generated, Transaction } from "kysely";
import pg from "pg";
import type { Action, BattleSetup, BattleState } from "@bell/engine";
import type { Discipline } from "@bell/content";

// Only the tables and columns the code uses so far. The full schema is in migrations/.
type Json<T> = ColumnType<T, string, string>;

export interface Database {
  accounts: { id: Generated<string>; email: string | null; display_name: string; status: Generated<string>; created_at: Generated<Date> };
  sessions: { token_hash: Buffer; account_id: string; created_at: Generated<Date>; expires_at: Date };
  characters: {
    id: Generated<string>; account_id: string; name: string; discipline: Discipline; element_1: string; element_2: string | null;
    active_battle_id: string | null; version: Generated<number>;
  };
  battles: {
    id: Generated<string>; mode: string; encounter_def: string | null; engine_version: string; content_version: string; seed: Buffer;
    setup: Json<BattleSetup>; state: Json<BattleState>; version: Generated<number>; status: Generated<"active" | "finished" | "expired" | "void">;
    result: Json<BattleResult> | null; turn_deadline: Date | null; created_at: Generated<Date>; finished_at: Date | null;
  };
  battle_participants: { battle_id: string; character_id: string; side: number; controlled: Generated<boolean> };
  battle_actions: { battle_id: string; seq: number; actor: string; action: Json<Action>; state_hash: Buffer; created_at: Generated<Date> };
  wallets: { id: Generated<string>; owner_kind: string; owner_id: string | null; system_key: string | null; currency: string; balance: Generated<string> };
  ledger_transactions: { id: Generated<string>; idempotency_key: string; reason: string; ref: Json<object>; created_at: Generated<Date> };
  ledger_entries: { id: Generated<string>; transaction_id: string; wallet_id: string; amount: number };
}

export interface BattleResult {
  winner: 0 | 1;
  reason: "fought" | "forfeit";
  reward: number;
}

export type Db = Kysely<Database>;
export type Tx = Transaction<Database>;

export function openDatabase(url: string, max = 10): Db {
  return new Kysely<Database>({ dialect: new PostgresDialect({ pool: new pg.Pool({ connectionString: url, max }) }) });
}

/** True when the error is a unique-constraint violation, optionally on one named constraint. */
export const isDuplicate = (error: unknown, constraint?: string): boolean => {
  const e = error as { code?: string; constraint?: string };
  return e.code === "23505" && (constraint === undefined || e.constraint === constraint);
};
