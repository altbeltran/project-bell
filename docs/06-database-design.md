# Database design

The schema starts in [0001_core.sql](../apps/server/migrations/0001_core.sql), and [0003](../apps/server/migrations/0003_characters_and_missions.sql) adds missions: 35 tables for PostgreSQL 16 or later. [0005](../apps/server/migrations/0005_rivals_and_chat.sql) adds what fights between people need, and uses the tables for messages, blocks and reports for the first time. This page explains the parts that matter most.

**Status:** in use, and tested on a real PostgreSQL 19 server. The [checks](../apps/server/test/schema.test.ts) try to break it: double rewards, overspending, unbalanced entries, editing history, exchanging premium currency, selling gear, replayed payment messages, double billing and duplicate turns. They also send 50 identical reward claims at the same moment, of which exactly one is paid.

## Principle

If a bug or an attacker could cost players or the business money, the database itself refuses it. Application checks come first for good error messages; constraints are the backstop when those checks are wrong.

## Map

```mermaid
erDiagram
  accounts ||--o{ characters : owns
  accounts ||--o{ subscriptions : has
  accounts ||--o{ orders : places
  accounts ||--o{ emblem_periods : "membership history"
  accounts ||--o{ cosmetics_owned : owns
  characters ||--o{ loadouts : saves
  characters ||--o{ items : carries
  characters ||--o{ wallets : holds
  characters ||--o{ mission_runs : accepts
  mission_runs |o--o{ battles : "fought in"
  characters ||--o| clan_members : joins
  clans ||--o{ clan_members : has
  battles ||--o{ battle_participants : includes
  battles ||--o{ battle_actions : records
  ledger_transactions ||--|{ ledger_entries : contains
  wallets ||--o{ ledger_entries : "changed by"
  products ||--o{ product_grants : gives
```

## Money and rewards

Every change to a balance is a **transaction made of entries that add up to zero**. When a player earns 100 Gold (stored as `mon`), their wallet gains 100 and the system wallet `mint:mission` loses 100. Total currency created is the sum of the mint wallets' entries, so inflation is one query. System wallets keep no running total, because every reward in the game would then queue for the same row.

| Problem | What stops it |
| --- | --- |
| Same reward claimed twice | `idempotency_key` is unique, for example `mission:<run>:reward` |
| Currency from nowhere | Transactions that do not add up to zero fail at commit |
| Spending more than you have | `wallet_not_overdrawn` check |
| Covering tracks | Ledger rows cannot be edited or deleted; corrections are new transactions |
| Turning Chimes (premium currency) into Gold (earned currency) | A transaction may not mix the two |
| Same item dropped twice | `items.origin_key` is unique |
| Selling power | `purchases_never_grant_power`: a purchase can grant only cosmetics, Emblem time or Chimes |

Paid and free Chimes are kept in separate wallets, because refunds and withdrawal rights apply only to paid ones.

A nightly job compares each wallet with the sum of its entries. Any difference pages someone.

**The game cannot go around these rules.** It connects as [`game_app`](../apps/server/migrations/0002_app_role.sql), which has no right to change a balance, edit the ledger or recorded turns, change prices, alter tables or switch off triggers. Balances change only through `ledger_apply`, which runs with its owner's rights.

## Battles

- `setup` is a snapshot of both sides, including every action they can use. Changing gear mid-fight or patching a jutsu cannot affect a running fight.
- Each row of `battle_participants` has a `seat`: which fighter of the `setup` this character plays. One seat belongs to one character. Fighters without a row are played by the AI.
- In a fight between people (`mode` is `casual`), two characters point to the same fight. `people` keeps how they looked and their levels when it began, `turn_deadline` when the turn ends, and `missed` how many turns in a row somebody let pass.
- `battle_actions` is keyed by fight and turn number, so two submissions for one turn cannot both succeed.
- `seed` + `setup` + `battle_actions` recreate the whole fight. That gives replays, support answers and cheat checks from the same data.
- `state_hash` on every action proves the replay matches what happened.

**Size.** At 100,000 monthly players and about 330 actions a second at peak, this is the largest table. Keep 30 days live, then compress finished fights into one row each, and delete them after 180 days unless a player saved them or a dispute is open. Split the table by month before public launch.

## Missions

- `mission_runs` holds one row for each time a mission is accepted. A unique index allows only one active run per character.
- The run's id is part of the reward's key and of the item's `origin_key`, so finishing one run can never pay twice.
- `story_progress` counts completions. Daily missions compare its `last_clear` with today's date in UTC.

## Items

Unique gear gets one row per piece; materials are counted in stacks. Salvaging marks an item as destroyed instead of deleting it, so support can restore a mistake.

Item, jutsu and mission *definitions* are not in the database. They are versioned content files, and columns ending in `_def` hold their ids. The server refuses to start if live data refers to a definition that no longer exists.

## Membership and payments

- `payment_events` stores each provider message once, before acting on it.
- `subscriptions` mirrors the provider, which stays the source of truth for billing.
- `emblem_periods` is what the game reads to answer "is this player a member?". It also keeps the full history that loyalty milestones depend on, across lapses and provider changes.
- Only one live subscription per account is possible, so nobody is billed twice.
- `renewal_notice_at` records when a reminder was sent, as evidence of compliance.

## Personal data

| Data | Rule |
| --- | --- |
| Email | Guests have none. Needed later for login and receipts; removed on deletion |
| Birth year | Age checks only; full date of birth is never asked |
| Card details | Never reach our servers |
| Messages | Deleted after 7 days unless part of an open report |
| IP addresses | In security logs only, 30 days |

Deleting an account removes personal details and characters but keeps payment records without a name, because tax law generally requires them. The schema enforces the second half: an account with orders cannot be hard-deleted, only anonymised.

## Speed

Every frequent query has a matching index: live items for a character, recent messages in a channel, top of a ranking, fights past their deadline. Rankings read directly from `ratings` at first, then from a one-minute cache if needed.

## Changing the schema

Numbered SQL migrations, forward only, in three steps: add the new shape, move the data, remove the old shape in a later release. Each migration runs against a copy of production-sized data before release.
