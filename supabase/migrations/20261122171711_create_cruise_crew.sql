-- cruise_crew: who is on board for a cruise (one row per person per cruise).
-- Changes happen between cruises only; removing someone is a plain delete,
-- since their history lives in assignments. Only active crew may be added
-- (enforced in the app, not here).

create table public.cruise_crew (
  cruise_id uuid not null,
  crew_member_id uuid not null,
  user_id uuid not null default auth.uid()
    references auth.users (id) on delete cascade,
  created_at timestamptz not null default now(),

  constraint cruise_crew_pkey primary key (cruise_id, crew_member_id),

  -- Target for the composite foreign key from crew_days_off (step 4).
  constraint cruise_crew_cruise_member_user_key
    unique (cruise_id, crew_member_id, user_id),

  constraint cruise_crew_cruise_fkey
    foreign key (cruise_id, user_id)
    references public.cruises (id, user_id)
    on delete no action,

  constraint cruise_crew_crew_member_fkey
    foreign key (crew_member_id, user_id)
    references public.crew_members (id, user_id)
    on delete no action
);

-- The primary key already serves "everyone on this cruise" (cruise_id first).
-- This one serves "every cruise this person was on" (previous-cruise history).
create index cruise_crew_crew_member_id_idx
  on public.cruise_crew (crew_member_id);

create index cruise_crew_user_id_idx
  on public.cruise_crew (user_id);

alter table public.cruise_crew enable row level security;

create policy "cruise_crew_owner_all"
  on public.cruise_crew
  for all
  to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);