-- PuzzleWala three age groups: 2-4 (Listen & Learn), 4-5 (Easy Puzzle), 5-7 (Advanced Puzzle).
--
-- Safe for existing data:
--  * No table, column or row is dropped. Progress, rewards and sessions are untouched.
--  * Old values are converted to the nearest new group: 3-4 -> 2-4, 5-6 -> 5-7. 4-5 is unchanged.
--  * The legacy values stay allowed, so app versions released before this change can still sync.
--    They are converted again by the app when read (src/types/profile.ts normalizeAgeGroup).
--
-- Apply BEFORE releasing the app version that writes the new values, otherwise their profile
-- writes are rejected by the old constraint and wait in the sync queue.

alter table public.child_profiles drop constraint if exists child_profiles_age_group_check;

update public.child_profiles set age_group = '2-4' where age_group = '3-4';
update public.child_profiles set age_group = '5-7' where age_group = '5-6';

alter table public.child_profiles
  add constraint child_profiles_age_group_check
  check (age_group in ('2-4', '4-5', '5-7', '3-4', '5-6'));

comment on column public.child_profiles.age_group is
  '2-4 Listen & Learn, 4-5 Easy Puzzle, 5-7 Advanced Puzzle. 3-4 and 5-6 are legacy values from app <= 1.0.7.';

update public.games
  set description = 'Educational learning games and jigsaw puzzles for children aged 2-7.'
  where slug = 'puzzlewala';
