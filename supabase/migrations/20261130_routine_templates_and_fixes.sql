-- Solución definitiva a "canceling statement due to statement timeout" al guardar o asignar rutinas.
-- Elimina la recursión circular de políticas RLS entre routine_assignments <-> routines <-> routine_days <-> clients.

set statement_timeout = '60s';
set lock_timeout = '15s';

-- Cancela consultas atascadas previas del pooler si existen
do $$
begin
  perform pg_cancel_backend(pid)
  from pg_stat_activity
  where pid <> pg_backend_pid()
    and state = 'active'
    and query_start < now() - interval '3 seconds';
exception when others then
  null;
end;
$$;

-- 1. Funciones auxiliares SECURITY DEFINER (rompen la recursión infinita del planificador RLS)
create or replace function public.owns_client(p_client_id uuid)
returns boolean
language sql stable security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.clients c
    where c.id = p_client_id and c.trainer_id = (select auth.uid())
  );
$$;

create or replace function public.is_client_me(p_client_id uuid)
returns boolean
language sql stable security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.clients c
    where c.id = p_client_id and c.profile_id = (select auth.uid())
  );
$$;

create or replace function public.owns_routine(p_routine_id uuid)
returns boolean
language sql stable security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.routines r
    where r.id = p_routine_id and r.trainer_id = (select auth.uid())
  );
$$;

create or replace function public.is_routine_assigned_to_me(p_routine_id uuid)
returns boolean
language sql stable security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.routine_assignments a
    join public.clients c on c.id = a.client_id
    where a.routine_id = p_routine_id
      and c.profile_id = (select auth.uid())
  );
$$;

create or replace function public.owns_routine_day(p_day_id uuid)
returns boolean
language sql stable security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.routine_days d
    join public.routines r on r.id = d.routine_id
    where d.id = p_day_id and r.trainer_id = (select auth.uid())
  );
$$;

create or replace function public.can_read_routine_day(p_day_id uuid)
returns boolean
language sql stable security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.routine_days d
    join public.routines r on r.id = d.routine_id
    where d.id = p_day_id
      and (
        r.trainer_id = (select auth.uid())
        or exists (
          select 1
          from public.routine_assignments a
          join public.clients c on c.id = a.client_id
          where a.routine_id = r.id and c.profile_id = (select auth.uid())
        )
      )
  );
$$;

create or replace function public.has_active_membership()
returns boolean
language sql stable security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.clients c
    join public.profiles p on p.id = c.profile_id
    where c.profile_id = (select auth.uid())
      and p.role = 'client'
      and c.membership_status = 'active'
  );
$$;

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

revoke all on function
  public.owns_client(uuid),
  public.is_client_me(uuid),
  public.owns_routine(uuid),
  public.is_routine_assigned_to_me(uuid),
  public.owns_routine_day(uuid),
  public.can_read_routine_day(uuid),
  public.has_active_membership()
from public, anon;

grant execute on function
  public.owns_client(uuid),
  public.is_client_me(uuid),
  public.owns_routine(uuid),
  public.is_routine_assigned_to_me(uuid),
  public.owns_routine_day(uuid),
  public.can_read_routine_day(uuid),
  public.has_active_membership()
to authenticated;

-- 2. Reemplazar políticas recursivas por políticas directas e indexadas
drop policy if exists "Trainers and assigned clients can read routines" on public.routines;
create policy "Trainers and assigned clients can read routines"
on public.routines for select to authenticated
using (trainer_id = (select auth.uid()) or (select public.is_routine_assigned_to_me(id)));

drop policy if exists "Routine days are visible to their trainer and assigned clients" on public.routine_days;
create policy "Routine days are visible to their trainer and assigned clients"
on public.routine_days for select to authenticated
using ((select public.owns_routine(routine_id)) or (select public.is_routine_assigned_to_me(routine_id)));

drop policy if exists "Trainers can create routine days" on public.routine_days;
create policy "Trainers can create routine days"
on public.routine_days for insert to authenticated
with check ((select public.is_trainer()) and (select public.owns_routine(routine_id)));

drop policy if exists "Trainers can update routine days" on public.routine_days;
create policy "Trainers can update routine days"
on public.routine_days for update to authenticated
using ((select public.is_trainer()) and (select public.owns_routine(routine_id)))
with check ((select public.is_trainer()) and (select public.owns_routine(routine_id)));

drop policy if exists "Trainers can replace routine days" on public.routine_days;
create policy "Trainers can replace routine days"
on public.routine_days for delete to authenticated
using ((select public.is_trainer()) and (select public.owns_routine(routine_id)));

drop policy if exists "Routine exercises are visible to their trainer and assigned clients" on public.routine_exercises;
create policy "Routine exercises are visible to their trainer and assigned clients"
on public.routine_exercises for select to authenticated
using ((select public.can_read_routine_day(routine_day_id)));

drop policy if exists "Trainers can create routine exercises" on public.routine_exercises;
create policy "Trainers can create routine exercises"
on public.routine_exercises for insert to authenticated
with check ((select public.is_trainer()) and (select public.owns_routine_day(routine_day_id)));

drop policy if exists "Trainers can update routine exercises" on public.routine_exercises;
create policy "Trainers can update routine exercises"
on public.routine_exercises for update to authenticated
using ((select public.is_trainer()) and (select public.owns_routine_day(routine_day_id)))
with check ((select public.is_trainer()) and (select public.owns_routine_day(routine_day_id)));

drop policy if exists "Trainers can replace routine exercises" on public.routine_exercises;
create policy "Trainers can replace routine exercises"
on public.routine_exercises for delete to authenticated
using ((select public.is_trainer()) and (select public.owns_routine_day(routine_day_id)));

drop policy if exists "Assignments are visible to their trainer or linked client" on public.routine_assignments;
create policy "Assignments are visible to their trainer or linked client"
on public.routine_assignments for select to authenticated
using (trainer_id = (select auth.uid()) or (select public.is_client_me(client_id)));

drop policy if exists "Trainers can assign routines to their own clients" on public.routine_assignments;
create policy "Trainers can assign routines to their own clients"
on public.routine_assignments for insert to authenticated
with check (
  trainer_id = (select auth.uid())
  and (select public.is_trainer())
  and (select public.owns_client(client_id))
  and (select public.owns_routine(routine_id))
);

drop policy if exists "Trainers can update their assignments" on public.routine_assignments;
create policy "Trainers can update their assignments"
on public.routine_assignments for update to authenticated
using (trainer_id = (select auth.uid()) and (select public.is_trainer()))
with check (
  trainer_id = (select auth.uid())
  and (select public.is_trainer())
  and (select public.owns_client(client_id))
  and (select public.owns_routine(routine_id))
);

drop policy if exists "Membership gates workout creation" on public.workout_logs;
create policy "Membership gates workout creation" on public.workout_logs as restrictive
for insert to authenticated with check (
  (select public.has_active_membership())
  and (
    (workout_logs.assignment_id is null and workout_logs.routine_day_id is null)
    or exists (
      select 1 from public.routine_assignments a
      join public.routine_days d on d.routine_id = a.routine_id
      where a.id = workout_logs.assignment_id
        and a.client_id = workout_logs.client_id
        and d.id = workout_logs.routine_day_id
        and a.is_active
        and current_date between (a.start_date - 1) and (a.end_date + 1)
    )
  )
);

-- 3. Permitir .gif además de .webp en media_url (solo si aún no está aplicado)
do $$
begin
  if not exists (
    select 1 from pg_constraint
    where conname = 'exercises_media_url_check' and pg_get_constraintdef(oid) like '%gif%'
  ) then
    alter table public.exercises drop constraint if exists exercises_media_url_check;
    alter table public.exercises add constraint exercises_media_url_check
      check (media_url is null or media_url ~* '^https?://' or media_url ~ '^/exercises/[a-z0-9-]+[.](webp|gif)$') not valid;
  end if;

  if not exists (
    select 1 from pg_constraint
    where conname = 'routine_exercises_media_url_check' and pg_get_constraintdef(oid) like '%gif%'
  ) then
    alter table public.routine_exercises drop constraint if exists routine_exercises_media_url_check;
    alter table public.routine_exercises add constraint routine_exercises_media_url_check
      check (media_url is null or media_url ~* '^https?://' or media_url ~ '^/exercises/[a-z0-9-]+[.](webp|gif)$') not valid;
  end if;
end;
$$;

-- 4. Guardado rápido de rutinas y asignación atómica en servidor (SECURITY DEFINER con validación estricta)
create or replace function public.save_routine_bundle(p_routine jsonb)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  caller_id uuid := (select auth.uid());
  routine_uuid uuid := (p_routine ->> 'id')::uuid;
  day_data jsonb;
  move_data jsonb;
  day_uuid uuid;
  day_order integer := 0;
  move_order integer;
begin
  if caller_id is null or not (select public.is_trainer()) then
    raise exception 'Solo un entrenador puede guardar rutinas.' using errcode = '42501';
  end if;

  if exists (select 1 from public.routines r where r.id = routine_uuid and r.trainer_id <> caller_id) then
    raise exception 'No tienes permiso para modificar esta rutina.' using errcode = '42501';
  end if;

  insert into public.routines (id, trainer_id, name, goal, duration_weeks, is_archived)
  values (routine_uuid, caller_id, p_routine ->> 'name', p_routine ->> 'goal',
    (p_routine ->> 'durationWeeks')::integer, coalesce((p_routine ->> 'archived')::boolean, false))
  on conflict (id) do update set name = excluded.name, goal = excluded.goal,
    duration_weeks = excluded.duration_weeks, is_archived = excluded.is_archived
  where public.routines.trainer_id = caller_id;

  delete from public.routine_days
  where routine_id = routine_uuid
    and id not in (
      select (value ->> 'id')::uuid
      from jsonb_array_elements(coalesce(p_routine -> 'days', '[]'::jsonb))
    );

  update public.routine_days
  set day_number = day_number + 10000
  where routine_id = routine_uuid;

  for day_data in select value from jsonb_array_elements(coalesce(p_routine -> 'days', '[]'::jsonb)) loop
    day_uuid := (day_data ->> 'id')::uuid;
    insert into public.routine_days (id, routine_id, day_number, title, focus, sort_order)
    values (day_uuid, routine_uuid, (day_data ->> 'number')::integer,
      day_data ->> 'title', coalesce(day_data ->> 'focus', ''), day_order)
    on conflict (id) do update set
      day_number = excluded.day_number,
      title = excluded.title,
      focus = excluded.focus,
      sort_order = excluded.sort_order
    where public.routine_days.routine_id = routine_uuid;

    delete from public.routine_exercises
    where routine_day_id = day_uuid
      and id not in (
        select (value ->> 'id')::uuid
        from jsonb_array_elements(coalesce(day_data -> 'exercises', '[]'::jsonb))
      );

    move_order := 0;
    for move_data in select value from jsonb_array_elements(coalesce(day_data -> 'exercises', '[]'::jsonb)) loop
      insert into public.routine_exercises (id, routine_day_id, exercise_id, exercise_name,
        muscle_group, equipment, instructions, video_url, media_url, sets, reps, rest_seconds, tempo, suggested_load, sort_order)
      values ((move_data ->> 'id')::uuid, day_uuid, nullif(move_data ->> 'exerciseId', '')::uuid,
        move_data ->> 'name', move_data ->> 'muscleGroup', coalesce(move_data ->> 'equipment', ''),
        coalesce(move_data ->> 'instructions', ''), nullif(move_data ->> 'videoUrl', ''),
        nullif(move_data ->> 'mediaUrl', ''), (move_data ->> 'sets')::integer, move_data ->> 'reps',
        (move_data ->> 'restSeconds')::integer, coalesce(move_data ->> 'tempo', ''),
        coalesce(move_data ->> 'suggestedLoad', ''), move_order)
      on conflict (id) do update set
        exercise_id = excluded.exercise_id,
        exercise_name = excluded.exercise_name,
        muscle_group = excluded.muscle_group,
        equipment = excluded.equipment,
        instructions = excluded.instructions,
        video_url = excluded.video_url,
        media_url = excluded.media_url,
        sets = excluded.sets,
        reps = excluded.reps,
        rest_seconds = excluded.rest_seconds,
        tempo = excluded.tempo,
        suggested_load = excluded.suggested_load,
        sort_order = excluded.sort_order
      where public.routine_exercises.routine_day_id = day_uuid;
      move_order := move_order + 1;
    end loop;
    day_order := day_order + 1;
  end loop;
end;
$$;

revoke all on function public.save_routine_bundle(jsonb) from public, anon;
grant execute on function public.save_routine_bundle(jsonb) to authenticated;

create or replace function public.assign_routine_atomic(
  p_assignment_id uuid,
  p_client_id uuid,
  p_routine_id uuid,
  p_start_date date,
  p_end_date date
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  caller_id uuid := (select auth.uid());
begin
  if caller_id is null or not (select public.is_trainer()) then
    raise exception 'Solo un entrenador puede asignar rutinas.' using errcode = '42501';
  end if;

  if not exists (select 1 from public.clients c where c.id = p_client_id and c.trainer_id = caller_id) then
    raise exception 'El cliente no pertenece a tu espacio.' using errcode = '42501';
  end if;

  if not exists (select 1 from public.routines r where r.id = p_routine_id and r.trainer_id = caller_id) then
    raise exception 'La rutina no pertenece a tu espacio.' using errcode = '42501';
  end if;

  update public.routine_assignments
  set is_active = false
  where client_id = p_client_id
    and trainer_id = caller_id
    and is_active = true;

  insert into public.routine_assignments (id, trainer_id, client_id, routine_id, start_date, end_date, is_active)
  values (p_assignment_id, caller_id, p_client_id, p_routine_id, p_start_date, p_end_date, true);
end;
$$;

revoke all on function public.assign_routine_atomic(uuid, uuid, uuid, date, date) from public, anon;
grant execute on function public.assign_routine_atomic(uuid, uuid, uuid, date, date) to authenticated;

-- 5. Eliminación completa y segura de un cliente (borra cliente, asignaciones, historial y cuenta auth vinculada)
drop policy if exists "Trainers can delete their clients" on public.clients;
create policy "Trainers can delete their clients"
on public.clients for delete to authenticated
using (trainer_id = (select auth.uid()) and (select public.is_trainer()));

grant delete on public.clients to authenticated;

create or replace function public.delete_client_account(p_client_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  caller_id uuid := (select auth.uid());
  linked_profile_id uuid;
  client_found boolean := false;
begin
  if caller_id is null or not (select public.is_trainer()) then
    raise exception 'Solo un administrador puede eliminar clientes.' using errcode = '42501';
  end if;

  select true, c.profile_id
  into client_found, linked_profile_id
  from public.clients c
  where c.id = p_client_id and c.trainer_id = caller_id;

  if not coalesce(client_found, false) then
    raise exception 'No se encontró el cliente o no pertenece a tu espacio.' using errcode = '42501';
  end if;

  delete from public.clients
  where id = p_client_id and trainer_id = caller_id;

  if linked_profile_id is not null and not exists (
    select 1 from public.profiles p where p.id = linked_profile_id and p.role = 'trainer'
  ) then
    delete from auth.users where id = linked_profile_id;
  end if;
end;
$$;

revoke all on function public.delete_client_account(uuid) from public, anon;
grant execute on function public.delete_client_account(uuid) to authenticated;

reset statement_timeout;
reset lock_timeout;
