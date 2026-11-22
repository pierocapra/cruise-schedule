-- crew_members: the account-level roster (one row per person for their whole
-- time on board). People are deactivated, never deleted, so past assignments
-- keep pointing at them. Keep the crew_group list in sync with the Zod schema.

create table public.crew_members (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid()
    references auth.users (id) on delete cascade,
  name text not null,
  crew_group text not null,
  role text not null,
  contact text,
  deactivated_at timestamptz,
  created_at timestamptz not null default now(),

  -- Target for composite foreign keys from cruise_crew and assignments.
  constraint crew_members_id_user_id_key unique (id, user_id),

  constraint crew_members_group_check
    check (crew_group in ('cast', 'band', 'tech')),
  constraint crew_members_name_length
    check (char_length(name) <= 100),
  constraint crew_members_name_not_blank
    check (char_length(btrim(name)) > 0),
  constraint crew_members_role_length
    check (char_length(role) <= 100),
  constraint crew_members_role_not_blank
    check (char_length(btrim(role)) > 0),
  constraint crew_members_contact_length
    check (char_length(contact) <= 200)
);

-- Names are unique per account among ACTIVE crew only, ignoring case and
-- surrounding spaces. Needed so name -> ID replacement in AI prompts is
-- unambiguous. A deactivated "Jade Ferreira" doesn't block a new one;
-- the app should offer reactivation instead.
create unique index crew_members_active_name_key
  on public.crew_members (user_id, lower(btrim(name)))
  where deactivated_at is null;

create index crew_members_user_id_idx
  on public.crew_members (user_id);

alter table public.crew_members enable row level security;

create policy "crew_members_owner_all"
  on public.crew_members
  for all
  to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);