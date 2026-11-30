create or replace function public.password_change_required()
returns boolean
language sql stable security definer
set search_path = ''
as $$
  select coalesce((
    select coalesce(u.raw_app_meta_data ->> 'password_change_required' = 'true', false)
    from auth.users u where u.id = (select auth.uid())
  ), true);
$$;
revoke all on function public.password_change_required() from public, anon;
grant execute on function public.password_change_required() to authenticated;

-- A temporary-password session can read its own profile, but not application data.
do $$
declare
  table_name text;
begin
  foreach table_name in array array['clients', 'exercises', 'routines', 'routine_days',
    'routine_exercises', 'routine_assignments', 'workout_logs']
  loop
    execute format('drop policy if exists "Password change required" on public.%I', table_name);
    execute format(
      'create policy "Password change required" on public.%I as restrictive for all to authenticated using (not (select public.password_change_required())) with check (not (select public.password_change_required()))',
      table_name
    );
  end loop;
end;
$$;
