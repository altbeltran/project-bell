-- The application's own database user. It can play the game but cannot rewrite history, set a
-- balance directly, change tables or switch off triggers. The migration runner sets its password.
do $$ begin
  if not exists (select from pg_roles where rolname = 'game_app') then create role game_app login; end if;
end $$;

grant usage on schema public to game_app;
grant select, insert, update, delete on all tables in schema public to game_app;
grant usage on all sequences in schema public to game_app;

-- Append-only: triggers already refuse changes, and now the user has no right to try
revoke update, delete on ledger_transactions, ledger_entries, audit_log, battle_actions from game_app;

-- Balances change only through ledger entries, and a new wallet cannot arrive with money in it
revoke insert, update, delete on wallets from game_app;
grant insert (id, owner_kind, owner_id, system_key, currency) on wallets to game_app;

-- What is for sale, and what it grants, changes through reviewed migrations
revoke insert, update, delete on products, product_prices, product_grants from game_app;
revoke all on function ledger_apply() from public;

-- One unfinished fight per character. Kept on the character so the database can enforce it.
alter table characters add column active_battle_id uuid references battles on delete set null;
create unique index characters_active_battle_key on characters (active_battle_id) where active_battle_id is not null;
