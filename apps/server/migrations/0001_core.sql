-- Core schema. PostgreSQL 16 or later. Explained in docs/06-database-design.md.
-- Game content (jutsu, items, missions) lives in versioned
-- files, so *_def columns hold content ids that the application validates.

-- ───────────── Accounts ─────────────
create table accounts (
  id            uuid primary key default gen_random_uuid(),
  email         text,                           -- null for guests until they add a login
  display_name  text not null check (char_length(display_name) between 3 and 20),
  birth_year    smallint,                       -- age gate only; no full date of birth is stored
  region        text,                           -- for tax, consumer-law and age rules
  status        text not null default 'active' check (status in ('active','suspended','banned','deleted')),
  created_at    timestamptz not null default now(),
  deleted_at    timestamptz
);
create unique index accounts_email_key on accounts (lower(email));
create unique index accounts_name_key  on accounts (lower(display_name));

create table auth_identities (
  account_id  uuid not null references accounts on delete cascade,
  provider    text not null,                    -- 'password', 'discord', 'google'
  subject     text not null,                    -- provider user id; the account id for 'password'
  secret_hash text,                             -- argon2id, 'password' only
  primary key (provider, subject)
);

create table sessions (
  token_hash  bytea primary key,                -- the raw token exists only in the cookie
  account_id  uuid not null references accounts on delete cascade,
  created_at  timestamptz not null default now(),
  expires_at  timestamptz not null
);
create index sessions_account_idx on sessions (account_id);

-- ───────────── Characters ─────────────
create table characters (
  id           uuid primary key default gen_random_uuid(),
  account_id   uuid not null references accounts on delete cascade,
  name         text not null check (char_length(name) between 3 and 16),
  discipline   text not null check (discipline in ('edge','weaver','veil','warden')),
  element_1    text not null check (element_1 in ('ember','thorn','stone','storm','tide')),
  element_2    text check (element_2 in ('ember','thorn','stone','storm','tide')),  -- unlocks at level 15, free
  village      text,
  level        smallint not null default 1 check (level between 1 and 100),
  xp           integer not null default 0 check (xp >= 0),
  rested       smallint not null default 6 check (rested between 0 and 18),
  rested_on    date not null default current_date,
  appearance   jsonb not null default '{}',
  version      integer not null default 0,      -- optimistic lock
  created_at   timestamptz not null default now(),
  check (element_2 is null or element_2 <> element_1)
);
create unique index characters_name_key on characters (lower(name));
create index characters_account_idx on characters (account_id);

create table character_jutsu (
  character_id uuid not null references characters on delete cascade,
  jutsu_def    text not null,
  rank         smallint not null default 1 check (rank between 1 and 5),
  primary key (character_id, jutsu_def)
);

create table loadouts (
  character_id uuid not null references characters on delete cascade,
  slot         smallint not null check (slot between 1 and 12),
  name         text not null,
  attributes   jsonb not null,                  -- validated against level by the rules engine
  skill_nodes  text[] not null default '{}',
  jutsu        text[] not null default '{}' check (cardinality(jutsu) <= 8),
  gear         jsonb not null default '{}',     -- slot name -> item id, ownership checked on use
  defence_ai   jsonb,                           -- behaviour used in Shadow Duels
  primary key (character_id, slot)
);

create table story_progress (
  character_id uuid not null references characters on delete cascade,
  mission_def  text not null,
  completions  integer not null default 0 check (completions >= 0),
  best_grade   text,
  first_clear  timestamptz,
  primary key (character_id, mission_def)
);

-- ───────────── Money: append-only double-entry ledger ─────────────
create table wallets (
  id         uuid primary key default gen_random_uuid(),
  owner_kind text not null check (owner_kind in ('character','account','clan','system')),
  owner_id   uuid,
  system_key text,                              -- 'mint:battle', 'burn:enhance', 'sale:web' ...
  currency   text not null check (currency in ('mon','chime_paid','chime_free','standing')),
  balance    bigint not null default 0,         -- players and clans only; system totals are summed from entries
  check ((owner_kind = 'system') = (system_key is not null)),
  check ((owner_kind = 'system') = (owner_id is null)),
  constraint wallet_not_overdrawn check (balance >= 0)
);
create unique index wallets_owner_key  on wallets (owner_kind, owner_id, currency) where owner_id is not null;
create unique index wallets_system_key on wallets (system_key, currency) where system_key is not null;

create table ledger_transactions (
  id              uuid primary key default gen_random_uuid(),
  idempotency_key text not null unique,         -- e.g. 'battle:<id>:reward'
  reason          text not null,
  ref             jsonb not null default '{}',
  created_at      timestamptz not null default now()
);

create table ledger_entries (
  id             bigint generated always as identity primary key,
  transaction_id uuid not null references ledger_transactions,
  wallet_id      uuid not null references wallets,
  amount         bigint not null check (amount <> 0)
);
create index ledger_entries_tx_idx     on ledger_entries (transaction_id);
create index ledger_entries_wallet_idx on ledger_entries (wallet_id, id desc);

-- Runs with the owner's rights, because the application may not update wallets itself.
-- System wallets keep no running balance: every reward in the game would queue for that one row.
create function ledger_apply() returns trigger language plpgsql security definer set search_path = public as $$
begin
  update wallets set balance = balance + new.amount where id = new.wallet_id and owner_kind <> 'system';
  return null;
end $$;
create trigger ledger_apply after insert on ledger_entries for each row execute function ledger_apply();

create function ledger_balanced() returns trigger language plpgsql as $$
begin
  if exists (
    select 1 from ledger_entries e join wallets w on w.id = e.wallet_id
    where e.transaction_id = new.transaction_id group by w.currency having sum(e.amount) <> 0
  ) then raise exception 'ledger transaction % does not balance', new.transaction_id; end if;
  -- Fairness rule F2: bought or gifted chimes can never be exchanged for game currency
  if (select bool_or(w.currency like 'chime%') and bool_or(w.currency not like 'chime%')
      from ledger_entries e join wallets w on w.id = e.wallet_id where e.transaction_id = new.transaction_id)
  then raise exception 'ledger transaction % mixes chimes with game currency', new.transaction_id; end if;
  return null;
end $$;
create constraint trigger ledger_balanced after insert on ledger_entries
  deferrable initially deferred for each row execute function ledger_balanced();

create function forbid_change() returns trigger language plpgsql as $$
begin raise exception '% is append-only', tg_table_name; end $$;
create trigger ledger_entries_frozen before update or delete on ledger_entries for each row execute function forbid_change();
create trigger ledger_transactions_frozen before update or delete on ledger_transactions for each row execute function forbid_change();

-- ───────────── Inventory ─────────────
create table items (                            -- unique gear, one row per piece
  id           uuid primary key default gen_random_uuid(),
  character_id uuid not null references characters on delete cascade,
  item_def     text not null,
  enhancement  smallint not null default 0 check (enhancement between 0 and 10),
  affixes      jsonb not null default '[]',
  origin_key   text not null unique,            -- 'battle:<id>:drop:0'; the same drop cannot be granted twice
  created_at   timestamptz not null default now(),
  destroyed_at timestamptz                      -- salvage is a soft delete, so support can restore
);
create index items_live_idx on items (character_id) where destroyed_at is null;

create table material_stacks (
  character_id uuid not null references characters on delete cascade,
  material_def text not null,
  quantity     integer not null check (quantity >= 0),
  primary key (character_id, material_def)
);

create table cosmetics_owned (
  account_id   uuid not null references accounts on delete cascade,
  cosmetic_def text not null,
  source       text not null,
  granted_at   timestamptz not null default now(),
  primary key (account_id, cosmetic_def)
);

-- ───────────── Battles ─────────────
create table battles (
  id              uuid primary key default gen_random_uuid(),
  mode            text not null check (mode in ('story','boss','coop','shadow','ranked','casual','clan_war')),
  encounter_def   text,
  engine_version  text not null,
  content_version text not null,
  seed            bytea not null,               -- never sent to a client while the battle is live
  setup           jsonb not null,               -- both sides in full, so later gear or balance changes cannot alter it
  state           jsonb not null,               -- only what changes during the fight
  version         integer not null default 0 check (version >= 0),  -- equals the number of accepted actions
  status          text not null default 'active' check (status in ('active','finished','expired','void')),
  result          jsonb,
  turn_deadline   timestamptz,
  created_at      timestamptz not null default now(),
  finished_at     timestamptz,
  check ((status = 'finished') = (result is not null))
);
create index battles_open_idx on battles (turn_deadline) where status = 'active';

create table battle_participants (
  battle_id    uuid not null references battles on delete cascade,
  character_id uuid not null references characters on delete cascade,
  side         smallint not null check (side in (0, 1)),
  controlled   boolean not null default true,   -- false for a Shadow Duel defender
  primary key (battle_id, character_id)
);
create index battle_participants_character_idx on battle_participants (character_id);

create table battle_actions (
  battle_id  uuid not null references battles on delete cascade,
  seq        integer not null check (seq >= 1),
  actor      text not null,
  action     jsonb not null,
  state_hash bytea not null,                    -- lets a replay prove the outcome
  created_at timestamptz not null default now(),
  primary key (battle_id, seq)                  -- two submissions for one turn cannot both land
);

-- ───────────── Clans and villages ─────────────
create table clans (
  id         uuid primary key default gen_random_uuid(),
  name       text not null check (char_length(name) between 3 and 24),
  tag        text not null check (char_length(tag) between 2 and 5),
  level      smallint not null default 1,
  created_at timestamptz not null default now(),
  disbanded_at timestamptz
);
create unique index clans_name_key on clans (lower(name)) where disbanded_at is null;
create unique index clans_tag_key  on clans (lower(tag))  where disbanded_at is null;

create table clan_members (
  character_id uuid primary key references characters on delete cascade,  -- one clan at a time
  clan_id      uuid not null references clans on delete cascade,
  role         text not null default 'member' check (role in ('leader','officer','member')),
  joined_at    timestamptz not null default now()
);
create index clan_members_clan_idx on clan_members (clan_id);
create unique index clan_one_leader on clan_members (clan_id) where role = 'leader';

create table clan_facilities (
  clan_id  uuid not null references clans on delete cascade,
  facility text not null,
  level    smallint not null default 0 check (level between 0 and 10),
  primary key (clan_id, facility)
);

create table village_projects (
  id          uuid primary key default gen_random_uuid(),
  village     text not null,
  project_def text not null,
  goal        bigint not null check (goal > 0),
  progress    bigint not null default 0 check (progress >= 0),
  starts_at   timestamptz not null,
  completed_at timestamptz
);

-- ───────────── Competition ─────────────
create table seasons (
  id        smallint primary key,
  name      text not null,
  starts_at timestamptz not null,
  ends_at   timestamptz not null check (ends_at > starts_at)
);

create table ratings (
  season_id    smallint not null references seasons,
  ladder       text not null check (ladder in ('shadow','ranked','clan')),
  subject_id   uuid not null,                   -- character or clan
  rating       real not null default 1500,
  deviation    real not null default 350,
  volatility   real not null default 0.06,
  games        integer not null default 0,
  primary key (season_id, ladder, subject_id)
);
create index ratings_board_idx on ratings (season_id, ladder, rating desc);

-- ───────────── Social ─────────────
create table friendships (
  low_id     uuid not null references accounts on delete cascade,
  high_id    uuid not null references accounts on delete cascade,
  status     text not null check (status in ('pending','accepted')),
  asked_by   uuid not null,
  created_at timestamptz not null default now(),
  primary key (low_id, high_id),
  check (low_id < high_id)
);
create table blocks (
  account_id uuid not null references accounts on delete cascade,
  blocked_id uuid not null references accounts on delete cascade,
  primary key (account_id, blocked_id)
);
create table messages (
  id         bigint generated always as identity primary key,
  channel    text not null,                     -- 'dm:<low>:<high>', 'clan:<id>', 'village:<name>'
  sender_id  uuid references accounts on delete set null,
  body       text not null check (char_length(body) between 1 and 500),
  created_at timestamptz not null default now(),
  hidden_at  timestamptz
);
create index messages_channel_idx on messages (channel, id desc);
create table reports (
  id          uuid primary key default gen_random_uuid(),
  reporter_id uuid references accounts on delete set null,
  target_kind text not null,
  target_id   text not null,
  reason      text not null,
  status      text not null default 'open' check (status in ('open','actioned','dismissed')),
  created_at  timestamptz not null default now()
);

-- ───────────── Commerce ─────────────
create table products (
  id          text primary key,                 -- 'emblem.monthly'
  kind        text not null check (kind in ('membership','cosmetic_bundle','chimes')),
  active      boolean not null default false
);
create table product_prices (
  product_id   text not null references products,
  currency     char(3) not null,
  amount_minor integer not null check (amount_minor > 0),
  valid_from   timestamptz not null default now(),
  primary key (product_id, currency, valid_from)
);
-- What a purchase may grant. Gear, materials, mon, XP and stats are not in this list on purpose.
create table product_grants (
  product_id text not null references products,
  grant_kind text not null constraint purchases_never_grant_power
             check (grant_kind in ('cosmetic','emblem_time','chime_paid')),
  grant_ref  text not null,
  quantity   integer not null default 1 check (quantity > 0),
  primary key (product_id, grant_kind, grant_ref)
);

create table orders (
  id           uuid primary key default gen_random_uuid(),
  account_id   uuid not null references accounts,
  product_id   text not null references products,
  provider     text not null,
  provider_ref text,
  currency     char(3) not null,
  amount_minor integer not null check (amount_minor >= 0),
  status       text not null default 'pending' check (status in ('pending','paid','failed','refunded','disputed')),
  created_at   timestamptz not null default now(),
  fulfilled_at timestamptz,
  unique (provider, provider_ref)
);
create index orders_account_idx on orders (account_id, created_at desc);

create table payment_events (                   -- webhook inbox
  provider     text not null,
  event_id     text not null,
  payload      jsonb not null,
  received_at  timestamptz not null default now(),
  processed_at timestamptz,
  primary key (provider, event_id)              -- a replayed webhook is a no-op
);

create table subscriptions (
  id                 uuid primary key default gen_random_uuid(),
  account_id         uuid not null references accounts,
  product_id         text not null references products,
  provider           text not null,
  provider_ref       text not null,
  status             text not null check (status in ('trialing','active','past_due','cancelled','expired')),
  current_period_end timestamptz not null,
  cancel_at_end      boolean not null default false,
  renewal_notice_at  timestamptz,               -- last reminder sent, kept as compliance evidence
  created_at         timestamptz not null default now(),
  unique (provider, provider_ref)
);
create unique index one_live_subscription on subscriptions (account_id) where status in ('trialing','active','past_due');

create table emblem_periods (                   -- membership history; drives loyalty milestones
  id         uuid primary key default gen_random_uuid(),
  account_id uuid not null references accounts,
  source_key text not null unique,              -- 'order:<id>' or 'support:<ticket>'
  starts_at  timestamptz not null,
  ends_at    timestamptz not null check (ends_at > starts_at),
  revoked_at timestamptz
);
create index emblem_periods_idx on emblem_periods (account_id, ends_at desc);

-- ───────────── Operations ─────────────
create table audit_log (
  id         bigint generated always as identity primary key,
  actor      text not null,
  action     text not null,
  target     text not null,
  detail     jsonb not null default '{}',
  created_at timestamptz not null default now()
);
create trigger audit_log_frozen before update or delete on audit_log for each row execute function forbid_change();
