-- Plain-language guidance for the AI extraction. Account-level guidelines
-- (one row per account, edited on Settings) and per-cruise notes (edited on
-- Sources). Keep the limits in sync with MAX_EXTRACTION_GUIDANCE_CHARS.

create table public.extraction_guidelines (
  user_id uuid primary key default auth.uid()
    references auth.users (id) on delete cascade,
  guidelines text not null default '',
  created_at timestamptz not null default now(),
  -- Set by the app on every save; shown as "Last saved" on Settings.
  updated_at timestamptz not null default now(),

  constraint extraction_guidelines_length
    check (char_length(guidelines) <= 2000)
);

alter table public.extraction_guidelines enable row level security;

create policy "extraction_guidelines_owner_all"
  on public.extraction_guidelines
  for all
  to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

-- Per-cruise notes: nullable, blank is saved as null (like scheduling_notes).
alter table public.cruises
  add column extraction_notes text;

alter table public.cruises
  add constraint cruises_extraction_notes_length
  check (extraction_notes is null or char_length(extraction_notes) <= 2000);