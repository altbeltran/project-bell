-- Milestone 1: characters made by their players, missions, gear.

-- Empty until the player has created the character. A guest from before this change still has their
-- old character and its currency, and goes through creation once.
alter table characters add column sworn_at timestamptz;

-- One row for each time a mission is accepted. It holds the place in the mission between fights.
create table mission_runs (
  id           uuid primary key default gen_random_uuid(),
  character_id uuid not null references characters on delete cascade,
  mission_def  text not null,
  stage        smallint not null default 0 check (stage >= 0),
  status       text not null default 'active' check (status in ('active','completed','abandoned')),
  accepted_at  timestamptz not null default now(),
  ended_at     timestamptz,
  check ((status = 'active') = (ended_at is null))
);
create unique index one_mission_at_a_time on mission_runs (character_id) where status = 'active';
create index mission_runs_character_idx on mission_runs (character_id, accepted_at desc);

-- A fight that belongs to a mission. Practice fights have none.
alter table battles add column mission_run_id uuid references mission_runs on delete set null;

-- Daily missions are counted by the UTC day of the last completion
alter table story_progress add column last_clear timestamptz;

-- Runs are history: the game may finish one, but not erase it
grant select, insert, update on mission_runs to game_app;
