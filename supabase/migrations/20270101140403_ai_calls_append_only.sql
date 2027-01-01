-- Users may read and add their own AI calls, but never change or delete
-- them: the daily limit counts these rows.
drop policy "ai_extraction_calls_owner" on public.ai_extraction_calls;

create policy "ai_extraction_calls_select_own"
  on public.ai_extraction_calls
  for select
  to authenticated
  using ((select auth.uid()) = user_id);

create policy "ai_extraction_calls_insert_own"
  on public.ai_extraction_calls
  for insert
  to authenticated
  with check ((select auth.uid()) = user_id);