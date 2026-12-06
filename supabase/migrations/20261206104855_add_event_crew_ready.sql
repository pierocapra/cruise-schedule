-- Step 10c-1: the manager marks an event's crew as checked ("Ready").
-- Null = not ready. The app clears it whenever the event's crew changes
-- (call added, removed or edited; event edited; AI re-draft), so Ready
-- always means "checked as it is now". Accept day does not read it.
alter table public.extracted_events
  add column crew_ready_at timestamptz;