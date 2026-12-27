import { isDuplicate } from "./db.ts";
import type { Db, Tx } from "./db.ts";

export type WalletOwner = { kind: "character"; id: string } | { kind: "system"; key: string };

export interface Posting {
  /** Names the event being paid for, such as "battle:<id>:reward". The same key can only ever post once. */
  key: string;
  reason: string;
  ref?: object;
  currency: "mon";
  from: WalletOwner;
  to: WalletOwner;
  amount: number;
}

export class AlreadyPosted extends Error {
  override name = "AlreadyPosted";
}

async function walletId(tx: Tx, owner: WalletOwner, currency: string): Promise<string> {
  const system = owner.kind === "system";
  const columns = { owner_kind: owner.kind, owner_id: system ? null : owner.id, system_key: system ? owner.key : null, currency };
  const find = () => tx
    .selectFrom("wallets").select("id").where("owner_kind", "=", owner.kind).where("currency", "=", currency)
    .where(system ? "system_key" : "owner_id", "=", system ? owner.key : owner.id)
    .executeTakeFirst();
  const existing = await find();
  if (existing) return existing.id;
  await tx.insertInto("wallets").values(columns).onConflict((c) => c.doNothing()).execute();
  return (await find())!.id;
}

/**
 * Moves currency as one balanced ledger transaction, inside the caller's database transaction, so
 * payment and purpose succeed or fail together. The database refuses overdrafts and imbalances.
 */
export async function post(tx: Tx, p: Posting): Promise<void> {
  if (!Number.isSafeInteger(p.amount) || p.amount <= 0) throw new Error(`Invalid amount ${p.amount}`);
  const from = await walletId(tx, p.from, p.currency), to = await walletId(tx, p.to, p.currency);
  let transaction;
  try {
    transaction = await tx.insertInto("ledger_transactions")
      .values({ idempotency_key: p.key, reason: p.reason, ref: JSON.stringify(p.ref ?? {}) }).returning("id").executeTakeFirstOrThrow();
  } catch (error) {
    if (isDuplicate(error, "ledger_transactions_idempotency_key_key")) throw new AlreadyPosted(p.key);
    throw error;
  }
  await tx.insertInto("ledger_entries").values([
    { transaction_id: transaction.id, wallet_id: from, amount: -p.amount },
    { transaction_id: transaction.id, wallet_id: to, amount: p.amount },
  ]).execute();
}

/** Gold a character holds. The wallet appears with the first payment. */
export async function balanceOf(db: Db | Tx, characterId: string): Promise<number> {
  const row = await db.selectFrom("wallets").select("balance").where("owner_kind", "=", "character").where("owner_id", "=", characterId).where("currency", "=", "mon").executeTakeFirst();
  return Number(row?.balance ?? 0);
}
