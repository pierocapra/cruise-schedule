-- department_names: the department labels Extract keeps rows for, per
-- account (backlog item, step 7d). Add and remove only. An empty list blocks
-- extraction in the app. Keep the limits in sync with src/lib.

create table public.department_names (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid()
    references auth.users (id) on delete cascade,
  name text not null,
  created_at timestamptz not null default now(),

  constraint department_names_name_length
    check (char_length(name) <= 100),
  constraint department_names_name_not_blank
    check (char_length(btrim(name)) > 0)
);

-- One name per account, ignoring case and surrounding spaces. user_id comes
-- first, so this index also serves RLS (no separate user_id index needed).
-- The 10-names-per-account cap is checked in the app.
create unique index department_names_user_name_key
  on public.department_names (user_id, lower(btrim(name)));

alter table public.department_names enable row level security;

create policy "department_names_owner_all"
  on public.department_names
  for all
  to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);