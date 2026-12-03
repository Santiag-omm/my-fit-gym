-- Migración: Espacio compartido para todos los entrenadores/administradores + Rol 'coach' (Admin básico) gestionado por admingeneral@gym.com

set statement_timeout = '60s';
set lock_timeout = '15s';

-- 1. Permitir el rol 'coach' (administrador básico: ver y recomendar/asignar rutinas) en public.profiles
alter table public.profiles drop constraint if exists profiles_role_check;
alter table public.profiles add constraint profiles_role_check
  check (role in ('trainer', 'coach', 'client'));

-- Si admingeneral@gym.com ya existe, asegurar que tenga rol 'trainer' (Administrador General)
update public.profiles
set role = 'trainer'
where id in (
  select id from auth.users where lower(btrim(email)) = 'admingeneral@gym.com'
);

-- Actualizar trigger de nuevos usuarios para reconocer automáticamente a admingeneral@gym.com como trainer
create or replace function public.create_profile_for_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.profiles (id, full_name, role, membership)
  values (
    new.id,
    coalesce(new.raw_user_meta_data ->> 'full_name', ''),
    case
      when lower(btrim(coalesce(new.email, ''))) = 'admingeneral@gym.com' then 'trainer'
      else 'client'
    end,
    case
      when new.raw_user_meta_data ->> 'membership' in ('basica', 'premium', 'premium_plus')
      then new.raw_user_meta_data ->> 'membership'
      else 'premium'
    end
  )
  on conflict (id) do nothing;
  return new;
end;
$$;

-- 2. Funciones de autorización de roles
-- is_trainer(): Administrador completo (gestiona clientes, membresías, borrados)
create or replace function public.is_trainer()
returns boolean
language sql stable security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.profiles p
    where p.id = (select auth.uid()) and p.role = 'trainer'
  );
$$;

-- is_staff(): Todo el equipo del gimnasio ('trainer' y 'coach' ven los mismos clientes y recomiendan rutinas)
create or replace function public.is_staff()
returns boolean
language sql stable security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.profiles p
    where p.id = (select auth.uid()) and p.role in ('trainer', 'coach')
  );
$$;

-- is_super_admin(): Exclusivo para admingeneral@gym.com (puede crear y eliminar administradores básicos)
create or replace function public.is_super_admin()
returns boolean
language sql stable security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.profiles p
    join auth.users u on u.id = p.id
    where p.id = (select auth.uid())
      and p.role = 'trainer'
      and lower(btrim(u.email)) = 'admingeneral@gym.com'
  );
$$;

revoke all on function public.is_trainer(), public.is_staff(), public.is_super_admin() from public, anon;
grant execute on function public.is_trainer(), public.is_staff(), public.is_super_admin() to authenticated;

-- 3. Políticas compartidas para que todo el equipo vea exactamente los mismos clientes, suscripciones y rutinas

-- PROFILES
drop policy if exists "Profiles are visible to their owner and trainer" on public.profiles;
create policy "Profiles are visible to their owner and trainer"
on public.profiles for select to authenticated
using (id = (select auth.uid()) or (select public.is_staff()));

-- CLIENTS (lectura compartida para todo el staff; creación/edición/borrado solo 'trainer')
drop policy if exists "Clients are visible to their trainer or linked client" on public.clients;
create policy "Clients are visible to their trainer or linked client"
on public.clients for select to authenticated
using ((select public.is_staff()) or profile_id = (select auth.uid()));

drop policy if exists "Trainers can create their clients" on public.clients;
create policy "Trainers can create their clients"
on public.clients for insert to authenticated
with check ((select public.is_trainer()));

drop policy if exists "Trainers can update their clients" on public.clients;
create policy "Trainers can update their clients"
on public.clients for update to authenticated
using ((select public.is_trainer()))
with check ((select public.is_trainer()));

drop policy if exists "Trainers can delete their clients" on public.clients;
create policy "Trainers can delete their clients"
on public.clients for delete to authenticated
using ((select public.is_trainer()));

-- EXERCISES (compartidos para todo el staff; el restrictivo de membresía debe permitir is_staff())
drop policy if exists "Membership gates exercise reads" on public.exercises;
create policy "Membership gates exercise reads" on public.exercises as restrictive
for select to authenticated using ((select public.is_staff()) or (select public.has_active_membership()));

drop policy if exists "Exercises are visible to their trainer" on public.exercises;
create policy "Exercises are visible to their trainer"
on public.exercises for select to authenticated
using ((select public.is_staff()) or trainer_id is null or (select public.has_active_membership()));

drop policy if exists "Trainers can create exercises" on public.exercises;
create policy "Trainers can create exercises"
on public.exercises for insert to authenticated
with check ((select public.is_trainer()));

drop policy if exists "Trainers can update their exercises" on public.exercises;
create policy "Trainers can update their exercises"
on public.exercises for update to authenticated
using ((select public.is_trainer()))
with check ((select public.is_trainer()));

-- ROUTINES, DAYS Y EXERCISES (todo el staff ve todas las rutinas y puede crear planes para recomendar)
drop policy if exists "Membership gates routine reads" on public.routines;
create policy "Membership gates routine reads" on public.routines as restrictive
for select to authenticated using ((select public.is_staff()) or (select public.has_active_membership()));

drop policy if exists "Membership gates day reads" on public.routine_days;
create policy "Membership gates day reads" on public.routine_days as restrictive
for select to authenticated using ((select public.is_staff()) or (select public.has_active_membership()));

drop policy if exists "Membership gates routine exercise reads" on public.routine_exercises;
create policy "Membership gates routine exercise reads" on public.routine_exercises as restrictive
for select to authenticated using ((select public.is_staff()) or (select public.has_active_membership()));

drop policy if exists "Trainers and assigned clients can read routines" on public.routines;
create policy "Trainers and assigned clients can read routines"
on public.routines for select to authenticated
using ((select public.is_staff()) or (select public.is_routine_assigned_to_me(id)));

drop policy if exists "Trainers can create routines" on public.routines;
create policy "Trainers can create routines"
on public.routines for insert to authenticated
with check ((select public.is_staff()));

drop policy if exists "Trainers can update their routines" on public.routines;
create policy "Trainers can update their routines"
on public.routines for update to authenticated
using ((select public.is_trainer()) or ((select public.is_staff()) and trainer_id = (select auth.uid())))
with check ((select public.is_trainer()) or ((select public.is_staff()) and trainer_id = (select auth.uid())));

drop policy if exists "Routine days are visible to their trainer and assigned clients" on public.routine_days;
create policy "Routine days are visible to their trainer and assigned clients"
on public.routine_days for select to authenticated
using ((select public.is_staff()) or (select public.is_routine_assigned_to_me(routine_id)));

drop policy if exists "Routine exercises are visible to their trainer and assigned clients" on public.routine_exercises;
create policy "Routine exercises are visible to their trainer and assigned clients"
on public.routine_exercises for select to authenticated
using ((select public.is_staff()) or (select public.can_read_routine_day(routine_day_id)));

-- ASSIGNMENTS (todo el staff ve asignaciones y puede recomendar/asignar rutinas a cualquier cliente del gimnasio)
drop policy if exists "Membership gates assignment reads" on public.routine_assignments;
create policy "Membership gates assignment reads" on public.routine_assignments as restrictive
for select to authenticated using ((select public.is_staff()) or (select public.has_active_membership()));

drop policy if exists "Assignments are visible to their trainer or linked client" on public.routine_assignments;
create policy "Assignments are visible to their trainer or linked client"
on public.routine_assignments for select to authenticated
using ((select public.is_staff()) or (select public.is_client_me(client_id)));

drop policy if exists "Trainers can assign routines to their own clients" on public.routine_assignments;
create policy "Trainers can assign routines to their own clients"
on public.routine_assignments for insert to authenticated
with check ((select public.is_staff()));

drop policy if exists "Trainers can update their assignments" on public.routine_assignments;
create policy "Trainers can update their assignments"
on public.routine_assignments for update to authenticated
using ((select public.is_staff()))
with check ((select public.is_staff()));

-- WORKOUT LOGS (todo el staff puede supervisar el progreso de los clientes)
drop policy if exists "Membership gates workout reads" on public.workout_logs;
create policy "Membership gates workout reads" on public.workout_logs as restrictive
for select to authenticated using ((select public.is_staff()) or (select public.has_active_membership()));

drop policy if exists "Workout logs are visible to their client and trainer" on public.workout_logs;
create policy "Workout logs are visible to their client and trainer"
on public.workout_logs for select to authenticated
using ((select public.is_staff()) or (select public.is_client_me(client_id)));

-- 4. Funciones RPC compartidas para guardar rutinas, asignarlas, dejar recomendación y gestionar equipo

create or replace function public.save_routine_bundle(p_routine jsonb)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  caller_id uuid := (select auth.uid());
  is_full_trainer boolean := (select public.is_trainer());
  routine_uuid uuid := (p_routine ->> 'id')::uuid;
  existing_owner uuid;
  day_data jsonb;
  move_data jsonb;
  day_uuid uuid;
  day_order integer := 0;
  move_order integer;
begin
  if caller_id is null or not (select public.is_staff()) then
    raise exception 'Solo el equipo de entrenadores puede guardar rutinas.' using errcode = '42501';
  end if;

  select r.trainer_id into existing_owner from public.routines r where r.id = routine_uuid;

  if existing_owner is not null and not is_full_trainer and existing_owner <> caller_id then
    raise exception 'Tu acceso básico solo permite crear nuevas rutinas recomendadas o editar las que tú creaste.' using errcode = '42501';
  end if;

  insert into public.routines (id, trainer_id, name, goal, duration_weeks, is_archived)
  values (routine_uuid, coalesce(existing_owner, caller_id), p_routine ->> 'name', p_routine ->> 'goal',
    (p_routine ->> 'durationWeeks')::integer, coalesce((p_routine ->> 'archived')::boolean, false))
  on conflict (id) do update set name = excluded.name, goal = excluded.goal,
    duration_weeks = excluded.duration_weeks, is_archived = excluded.is_archived;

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
  if caller_id is null or not (select public.is_staff()) then
    raise exception 'Solo un administrador o entrenador puede recomendar y asignar rutinas.' using errcode = '42501';
  end if;

  if not exists (select 1 from public.clients c where c.id = p_client_id) then
    raise exception 'No se encontró el cliente.' using errcode = '22023';
  end if;

  if not exists (select 1 from public.routines r where r.id = p_routine_id) then
    raise exception 'No se encontró la rutina.' using errcode = '22023';
  end if;

  update public.routine_assignments
  set is_active = false
  where client_id = p_client_id
    and is_active = true;

  insert into public.routine_assignments (id, trainer_id, client_id, routine_id, start_date, end_date, is_active)
  values (p_assignment_id, caller_id, p_client_id, p_routine_id, p_start_date, p_end_date, true);
end;
$$;

-- Permite a un entrenador básico ('coach') dejar recomendaciones/notas al cliente sin tocar su membresía ni datos personales
create or replace function public.update_client_recommendation(
  p_client_id uuid,
  p_notes text
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not (select public.is_staff()) then
    raise exception 'Solo un entrenador puede guardar recomendaciones.' using errcode = '42501';
  end if;

  update public.clients
  set notes = nullif(btrim(coalesce(p_notes, '')), '')
  where id = p_client_id;
end;
$$;

-- Eliminación de clientes compartida para administradores ('trainer')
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
    raise exception 'Solo un administrador general puede eliminar clientes.' using errcode = '42501';
  end if;

  select true, c.profile_id
  into client_found, linked_profile_id
  from public.clients c
  where c.id = p_client_id;

  if not coalesce(client_found, false) then
    raise exception 'No se encontró el cliente.' using errcode = '22023';
  end if;

  delete from public.clients where id = p_client_id;

  if linked_profile_id is not null and not exists (
    select 1 from public.profiles p where p.id = linked_profile_id and p.role in ('trainer', 'coach')
  ) then
    delete from auth.users where id = linked_profile_id;
  end if;
end;
$$;

-- Listado de equipo para ver entrenadores y administradores activos
create or replace function public.list_staff_members()
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not (select public.is_staff()) then
    raise exception 'Acceso restringido al equipo.' using errcode = '42501';
  end if;

  return coalesce((
    select jsonb_agg(
      jsonb_build_object(
        'id', p.id,
        'fullName', coalesce(nullif(btrim(p.full_name), ''), split_part(u.email, '@', 1)),
        'email', coalesce(u.email, ''),
        'role', p.role,
        'createdAt', p.created_at
      )
      order by case when lower(u.email) = 'admingeneral@gym.com' then 0 when p.role = 'trainer' then 1 else 2 end, p.created_at
    )
    from public.profiles p
    join auth.users u on u.id = p.id
    where p.role in ('trainer', 'coach')
  ), '[]'::jsonb);
end;
$$;

-- Eliminar un administrador básico ('coach'), exclusivo de admingeneral@gym.com
create or replace function public.delete_staff_member(p_staff_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  target_role text;
  target_email text;
begin
  if not (select public.is_super_admin()) then
    raise exception 'Solo admingeneral@gym.com puede gestionar cuentas del equipo.' using errcode = '42501';
  end if;

  if p_staff_id = (select auth.uid()) then
    raise exception 'No puedes eliminar tu propia cuenta.' using errcode = '42501';
  end if;

  select p.role, lower(btrim(u.email))
  into target_role, target_email
  from public.profiles p
  join auth.users u on u.id = p.id
  where p.id = p_staff_id;

  if target_role is null then
    raise exception 'No se encontró ese miembro del equipo.' using errcode = '22023';
  end if;

  if target_email = 'admingeneral@gym.com' or target_role <> 'coach' then
    raise exception 'Desde aquí solo se pueden revocar cuentas con acceso básico de entrenador.' using errcode = '42501';
  end if;

  delete from auth.users where id = p_staff_id;
end;
$$;

revoke all on function
  public.update_client_recommendation(uuid, text),
  public.list_staff_members(),
  public.delete_staff_member(uuid)
from public, anon;

grant execute on function
  public.update_client_recommendation(uuid, text),
  public.list_staff_members(),
  public.delete_staff_member(uuid)
to authenticated;

reset statement_timeout;
reset lock_timeout;
