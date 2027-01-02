-- Demo visitors are anonymous users, and Supabase never deletes them by
-- itself. Every night, remove the ones more than a day old. Everything they
-- own goes with them: each table's user_id cascades from auth.users.
create extension if not exists pg_cron with schema pg_catalog;

-- 03:17 UTC every day. Scheduling the same name again replaces the job.
select cron.schedule(
  'delete-old-demo-accounts',
  '17 3 * * *',
  $$
    delete from auth.users
    where is_anonymous is true
      and created_at < now() - interval '1 day'
  $$
);