-- Phase 4, step 9a: database support for the AI schedule draft.
-- (1) rotation_history_counts: accepted assignments counted per person,
--     event title and cruise, so the drafter reads summaries instead of
--     raw rows (avoids the 1000-row API cap).
-- (2) the rotation look-back setting on scheduling_guidelines.
-- (3) a kind column on the AI call log, shared by extraction and drafting.
-- Keep 1 and 4 in sync with DEFAULT_/MAX_ROTATION_HISTORY_CRUISES in
-- src/lib/scheduling.

-- (1) security_invoker: the view runs with the caller's rights, so the RLS
-- policies on assignments, extracted_events and source_files still apply.
-- Without it a view runs as its owner and would bypass RLS.
create view public.rotation_history_counts
  with (security_invoker = on)
as
select
  a.user_id,
  sf.cruise_id,
  a.crew_member_id,
  -- Exact title as stored; the app merges near-identical titles with
  -- normalizeTitle, so there is one normalising rule, in TypeScript.
  e.title,
  count(*)::integer as times
from public.assignments a
join public.extracted_events e on e.id = a.event_id
join public.source_files sf on sf.id = e.source_file_id
where a.status = 'accepted'
group by a.user_id, sf.cruise_id, a.crew_member_id, e.title;

-- Signed-out visitors never need it (RLS would return nothing anyway).
revoke all on public.rotation_history_counts from anon;

-- (2) How many previous cruises the drafter looks back over for rotation.
alter table public.scheduling_guidelines
  add column rotation_history_cruises smallint not null default 3,
  add constraint scheduling_guidelines_rotation_history_range
    check (rotation_history_cruises between 1 and 4);

-- Lets the rotation setting be saved before any guidelines are written:
-- an upsert that sends only rotation_history_cruises inserts '' here.
alter table public.scheduling_guidelines
  alter column guidelines set default '';

-- (3) The table keeps its original name; it now logs every AI call.
-- The daily limit counts all kinds together.
alter table public.ai_extraction_calls
  add column kind text not null default 'extraction',
  add constraint ai_extraction_calls_kind_check
    check (kind in ('extraction', 'schedule_draft'));