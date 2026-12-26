import pg from "pg";
import { afterAll, beforeAll, beforeEach, describe, expect, inject, it } from "vitest";

// Everything here runs as the restricted user the game uses, except where it says "owner"
let app: pg.Pool, owner: pg.Pool;
beforeAll(() => {
  app = new pg.Pool({ connectionString: inject("appUrl"), max: 10 });
  owner = new pg.Pool({ connectionString: inject("ownerUrl"), max: 2 });
});
afterAll(async () => { await app.end(); await owner.end(); });

let n = 0;
const unique = () => `${process.pid}-${Date.now().toString(36)}-${n++}`;
const id = async (sql: string, values: unknown[] = [], pool = app): Promise<string> => (await pool.query(sql, values)).rows[0].id;

let account: string, character: string, purse: string, mint: string;
beforeEach(async () => {
  const name = `T${unique()}`.replaceAll("-", "").slice(-14);
  account = await id("insert into accounts (display_name) values ($1) returning id", [name]);
  character = await id("insert into characters (account_id, name, discipline, element_1) values ($1, $2, 'edge', 'ember') returning id", [account, name]);
  purse = await id("insert into wallets (owner_kind, owner_id, currency) values ('character', $1, 'mon') returning id", [character]);
  mint = await id("insert into wallets (owner_kind, system_key, currency) values ('system', $1, 'mon') returning id", [`mint:${unique()}`]);
});

async function post(key: string, legs: [wallet: string, amount: number][]) {
  const c = await app.connect();
  try {
    await c.query("begin");
    const tx = (await c.query("insert into ledger_transactions (idempotency_key, reason) values ($1, 'test') returning id", [key])).rows[0].id;
    for (const [wallet, amount] of legs) await c.query("insert into ledger_entries (transaction_id, wallet_id, amount) values ($1, $2, $3)", [tx, wallet, amount]);
    await c.query("commit");
  } catch (error) {
    await c.query("rollback");
    throw error;
  } finally {
    c.release();
  }
}
const balance = async () => Number((await app.query("select balance from wallets where id = $1", [purse])).rows[0].balance);

describe("ledger", () => {
  it("moves money and keeps the balance", async () => {
    await post(unique(), [[purse, 100], [mint, -100]]);
    expect(await balance()).toBe(100);
  });
  it("pays the same reward only once", async () => {
    const key = unique();
    await post(key, [[purse, 100], [mint, -100]]);
    await expect(post(key, [[purse, 100], [mint, -100]])).rejects.toThrow(/duplicate/);
    expect(await balance()).toBe(100);
  });
  it("refuses entries that do not add up to zero", async () => {
    await expect(post(unique(), [[purse, 999]])).rejects.toThrow(/does not balance/);
  });
  it("refuses overspending", async () => {
    await expect(post(unique(), [[purse, -1], [mint, 1]])).rejects.toThrow(/wallet_not_overdrawn/);
  });
  it("refuses exchanging chimes for mon, even when both sides balance", async () => {
    const chimes = await id("insert into wallets (owner_kind, owner_id, currency) values ('account', $1, 'chime_paid') returning id", [account]);
    const sale = await id("insert into wallets (owner_kind, system_key, currency) values ('system', $1, 'chime_paid') returning id", [`sale:${unique()}`]);
    await post(unique(), [[chimes, 50], [sale, -50]]);
    await expect(post(unique(), [[chimes, -50], [sale, 50], [purse, 500], [mint, -500]])).rejects.toThrow(/mixes chimes/);
  });
  it("cannot be edited or erased, even by the owner", async () => {
    await post(unique(), [[purse, 5], [mint, -5]]);
    await expect(owner.query("update ledger_entries set amount = 1")).rejects.toThrow(/append-only/);
    await expect(owner.query("delete from ledger_transactions")).rejects.toThrow(/append-only/);
  });
  it("agrees with the sum of its entries for every wallet", async () => {
    const { rows } = await app.query("select id from wallets w where owner_kind <> 'system' and balance <> coalesce((select sum(amount) from ledger_entries e where e.wallet_id = w.id), 0)");
    expect(rows).toEqual([]);
  });
});

describe("the game's database user", () => {
  it.each([
    ["set a balance", "update wallets set balance = 1000000"],
    ["open a wallet with money in it", "insert into wallets (owner_kind, owner_id, currency, balance) values ('character', gen_random_uuid(), 'mon', 1000)"],
    ["edit the ledger", "update ledger_entries set amount = 1"],
    ["erase recorded turns", "delete from battle_actions"],
    ["edit the audit log", "update audit_log set action = ''"],
    ["change what a purchase grants", "insert into product_grants values ('x', 'cosmetic', 'y', 1)"],
    ["change prices", "update product_prices set amount_minor = 1"],
  ])("cannot %s", async (_what, sql) => {
    await expect(app.query(sql)).rejects.toThrow(/permission denied/);
  });
  it.each([
    ["switch off triggers", "alter table ledger_entries disable trigger all"],
    ["drop a table", "drop table ledger_entries"],
    ["empty a table", "truncate ledger_entries"],
    ["bypass triggers for its session", "set session_replication_role = replica"],
  ])("cannot %s", async (_what, sql) => {
    await expect(app.query(sql)).rejects.toThrow(/must be owner|permission denied/);
  });
});

describe("items, purchases and fights", () => {
  it("grants the same drop only once", async () => {
    const drop = [character, `battle:${unique()}:drop:0`];
    const sql = "insert into items (character_id, item_def, origin_key) values ($1, 'blade.kiln', $2)";
    await app.query(sql, drop);
    await expect(app.query(sql, drop)).rejects.toThrow(/duplicate/);
  });
  it("cannot define a purchase that grants power, even as the owner", async () => {
    const product = `test.${unique()}`;
    await owner.query("insert into products values ($1, 'cosmetic_bundle', true)", [product]);
    for (const kind of ["item", "mon", "xp", "material", "stat"]) {
      await expect(owner.query("insert into product_grants values ($1, $2, 'x', 1)", [product, kind])).rejects.toThrow(/purchases_never_grant_power/);
    }
  });
  it("ignores a replayed payment message", async () => {
    const event = [unique()];
    await app.query("insert into payment_events (provider, event_id, payload) values ('stripe', $1, '{}')", event);
    await expect(app.query("insert into payment_events (provider, event_id, payload) values ('stripe', $1, '{}')", event)).rejects.toThrow(/duplicate/);
  });
  it("never bills one account twice", async () => {
    const product = `emblem.${unique()}`;
    await owner.query("insert into products values ($1, 'membership', true)", [product]);
    const subscribe = () => app.query("insert into subscriptions (account_id, product_id, provider, provider_ref, status, current_period_end) values ($1, $2, 'stripe', $3, 'active', now() + interval '30 days')", [account, product, unique()]);
    await subscribe();
    await expect(subscribe()).rejects.toThrow(/one_live_subscription/);
    await expect(owner.query("delete from accounts where id = $1", [account])).rejects.toThrow(/foreign key/); // payment records outlive the account
  });
  it("accepts one action per turn, and no finished fight without a result", async () => {
    const battle = await id("insert into battles (mode, engine_version, content_version, seed, setup, state) values ('story', '1', '1', '\\x00', '{}', '{}') returning id");
    const act = () => app.query("insert into battle_actions (battle_id, seq, actor, action, state_hash) values ($1, 1, 'you', '{}', '\\x00')", [battle]);
    await act();
    await expect(act()).rejects.toThrow(/duplicate/);
    await expect(app.query("update battles set status = 'finished' where id = $1", [battle])).rejects.toThrow(/check/);
  });
});

describe("many requests at the same moment", () => {
  const together = async (count: number, run: (i: number) => Promise<unknown>) => {
    const results = await Promise.allSettled(Array.from({ length: count }, (_, i) => run(i)));
    return results.filter((r) => r.status === "fulfilled").length;
  };
  it("50 identical reward claims: exactly one is paid", async () => {
    const key = unique();
    expect(await together(50, () => post(key, [[purse, 100], [mint, -100]]))).toBe(1);
    expect(await balance()).toBe(100);
  });
  it("50 purchases with money for ten: exactly ten succeed", async () => {
    await post(unique(), [[purse, 100], [mint, -100]]);
    expect(await together(50, (i) => post(`${unique()}:${i}`, [[purse, -10], [mint, 10]]))).toBe(10);
    expect(await balance()).toBe(0);
  });
  it("50 different rewards: none is lost", async () => {
    expect(await together(50, (i) => post(`${unique()}:${i}`, [[purse, 7], [mint, -7]]))).toBe(50);
    expect(await balance()).toBe(350);
  });
});
