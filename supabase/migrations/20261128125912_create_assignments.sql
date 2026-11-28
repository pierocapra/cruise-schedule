-- assignments: one person working one reviewed event (Phase 4, decision 4).
-- Status starts as draft; Accept day moves a person's day to accepted, and
-- editing an accepted assignment (or its event) sets it back to draft.
-- No FK to cruise_crew on purpose: "not on this cruise" is a validator error,
-- so the row must be allowed to exist.

-- (A) Target for the composite FK below. Delete this block if the pre-check
-- showed extracted_events already has UNIQUE (id, user_id).
alter table public.extracted_events
  add constraint extracted_events_id_user_id_key unique (id, user_id);

create table public.assignments (
  id uuid primary key default gen_random_uuid(),
  event_id uuid not null,
  crew_member_id uuid not null,
  user_id uuid not null default auth.uid()
    references auth.users (id) on delete cascade,
  -- Minutes before the event's start time that this person is called.
  -- 0 = called at the start time. The UI shows it as a clock time.
  call_offset_minutes integer not null default 0,
  status text not null default 'draft',
  ai_reason text,
  created_at timestamptz not null default now(),

  constraint assignments_event_member_key
    unique (event_id, crew_member_id),

  -- NO ACTION: an event with assignments cannot be deleted.
  constraint assignments_event_fkey
    foreign key (event_id, user_id)
    references public.extracted_events (id, user_id)
    on delete no action,

  constraint assignments_crew_member_fkey
    foreign key (crew_member_id, user_id)
    references public.crew_members (id, user_id)
    on delete no action,

  constraint assignments_call_offset_range
    check (call_offset_minutes between 0 and 240),
  constraint assignments_status_check
    check (status in ('draft', 'accepted')),
  constraint assignments_ai_reason_length
    check (char_length(ai_reason) <= 500)
);

-- The unique key already serves "assignments for this event" (event_id first).
-- This one serves "this person's assignments" (their day, the validator).
create index assignments_crew_member_id_idx
  on public.assignments (crew_member_id);

create index assignments_user_id_idx
  on public.assignments (user_id);

alter table public.assignments enable row level security;

create policy "assignments_owner_all"
  on public.assignments
  for all
  to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);