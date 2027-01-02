-- Fights between people, and the chat.

-- Two characters can now be in the same fight. Nobody can be in two, because each has room for one.
drop index characters_active_battle_key;
create index characters_active_battle_idx on characters (active_battle_id) where active_battle_id is not null;

-- How the people in a fight looked and what level they had when it began, by seat. Empty for fights against the AI.
alter table battles add column people jsonb;
create index battles_rivals_idx on battles (mode, status) where mode = 'casual' and status = 'active';

-- Turns that somebody let pass, in a row
alter table battle_participants add column missed smallint not null default 0 check (missed >= 0);

-- Nobody counts twice against the same message
create unique index reports_once_key on reports (reporter_id, target_kind, target_id);
