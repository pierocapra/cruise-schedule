-- Full days off per person per cruise (Phase 4, decision 3).
-- A day off belongs to a cruise_crew membership: the person must be on board.
-- The app checks that the day falls within the cruise dates.

create table public.crew_days_off (
  cruise_id      uuid not null,
  crew_member_id uuid not null,
  day            date not null,
  user_id        uuid not null default auth.uid(),
  created_at     timestamptz not null default now(),

  constraint crew_days_off_pkey
    primary key (cruise_id, crew_member_id, day),

  -- The one deliberate exception to NO ACTION in this schema:
  -- days off belong to the membership, so removing someone from a cruise
  -- removes their days off. NO ACTION would block unticking them.
  constraint crew_days_off_cruise_crew_fkey
    foreign key (cruise_id, crew_member_id, user_id)
    references public.cruise_crew (cruise_id, crew_member_id, user_id)
    on delete cascade
);

create index crew_days_off_user_id_idx
  on public.crew_days_off (user_id);

alter table public.crew_days_off enable row level security;

create policy "Owners manage their crew days off"
  on public.crew_days_off
  for all
  to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);