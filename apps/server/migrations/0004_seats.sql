-- Which fighter each person in a fight plays. Against foes it is always called "you", and in teams a1 to a5
-- and b1 to b5. The default is for fights that began before this, and for a server that does not know seats yet.
alter table battle_participants add column seat text not null default 'you';
create unique index battle_participants_seat_key on battle_participants (battle_id, seat);
