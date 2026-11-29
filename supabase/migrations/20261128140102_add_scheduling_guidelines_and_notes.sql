-- Phase 4, decision 7: plain-language direction for the AI drafter.
-- Account-level guidelines (one row per account, edited on Settings) and
-- per-cruise scheduling notes (edited with the cruise). Both are prose for
-- the AI; staffing levels in them are not checked by the validator.
-- Keep the limits in sync with the constants in src/lib.

-- user_id is the primary key: the database itself allows one row per account.
-- The app creates the row on the first save (upsert on user_id).
create table public.scheduling_guidelines (
  user_id uuid primary key default auth.uid()
    references auth.users (id) on delete cascade,
  guidelines text not null,
  created_at timestamptz not null default now(),
  -- Set by the app on every save; shown as "Last saved" on Settings.
  updated_at timestamptz not null default now(),

  constraint scheduling_guidelines_length
    check (char_length(guidelines) <= 5000)
);

-- The primary key already indexes user_id, which RLS filters on.

alter table public.scheduling_guidelines enable row level security;

create policy "scheduling_guidelines_owner_all"
  on public.scheduling_guidelines
  for all
  to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

-- Per-cruise notes: nullable, blank is saved as null (like itinerary_notes).
alter table public.cruises
  add column scheduling_notes text;

alter table public.cruises
  add constraint cruises_scheduling_notes_length
  check (scheduling_notes is null or char_length(scheduling_notes) <= 2000);