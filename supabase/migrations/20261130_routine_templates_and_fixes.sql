-- Corrige pérdida de routine_day_id al editar rutinas, tolerancia horaria en workout_logs, soporte para GIFs locales y catálogo base animado.

alter table public.exercises drop constraint if exists exercises_media_url_check;
alter table public.exercises add constraint exercises_media_url_check
  check (media_url is null or media_url ~* '^https?://' or media_url ~ '^/exercises/[a-z0-9-]+[.](webp|gif)$') not valid;

alter table public.routine_exercises drop constraint if exists routine_exercises_media_url_check;
alter table public.routine_exercises add constraint routine_exercises_media_url_check
  check (media_url is null or media_url ~* '^https?://' or media_url ~ '^/exercises/[a-z0-9-]+[.](webp|gif)$') not valid;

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
revoke all on function public.has_active_membership() from public, anon;
grant execute on function public.has_active_membership() to authenticated;

drop policy if exists "Membership gates workout creation" on public.workout_logs;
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
revoke all on function public.has_active_membership() from public, anon;
grant execute on function public.has_active_membership() to authenticated;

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

create or replace function public.save_routine_bundle(p_routine jsonb)
returns void language plpgsql security invoker set search_path = ''
as $$
declare
  routine_uuid uuid := (p_routine ->> 'id')::uuid;
  day_data jsonb;
  move_data jsonb;
  day_uuid uuid;
  day_order integer := 0;
  move_order integer;
begin
  insert into public.routines (id, trainer_id, name, goal, duration_weeks, is_archived)
  values (routine_uuid, (select auth.uid()), p_routine ->> 'name', p_routine ->> 'goal',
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

-- Semilla global de los 30 ejercicios básicos con GIFs animados (trainer_id NULL = visibles para todos los entrenadores)
insert into public.exercises (id, trainer_id, name, muscle_group, equipment, instructions, media_url)
values
  ('00000000-0000-4000-8000-000000000101', null, 'Press de banca con barra', 'Pecho', 'Barra y banco', 'Retrae escápulas, baja la barra con control a la línea media del pecho y empuja firme.', '/exercises/bench-press.gif'),
  ('00000000-0000-4000-8000-000000000102', null, 'Press inclinado con mancuernas', 'Pecho', 'Mancuernas y banco inclinado', 'Banco a 30°, desciende con codos a 45° del torso y sube sin chocar las mancuernas.', '/exercises/incline-db-press.gif'),
  ('00000000-0000-4000-8000-000000000122', null, 'Press de pecho con mancuernas en suelo o banco', 'Pecho', 'Mancuernas', 'Baja con control protegiendo el hombro y presiona manteniendo muñecas neutras.', '/exercises/dumbbell-floor-press.gif'),
  ('00000000-0000-4000-8000-000000000103', null, 'Flexiones de pecho', 'Pecho', 'Peso corporal', 'Cuerpo alineado de cabeza a talones, abdomen firme y pecho cerca del suelo.', '/exercises/push-up.gif'),
  ('00000000-0000-4000-8000-000000000104', null, 'Jalón al pecho en polea', 'Espalda', 'Polea alta', 'Inicia deprimiendo escápulas y lleva la barra a la parte alta del pecho sin balancear el torso.', '/exercises/lat-pulldown.gif'),
  ('00000000-0000-4000-8000-000000000105', null, 'Remo con mancuerna a una mano', 'Espalda', 'Mancuerna y banco', 'Espalda neutra, lleva la mancuerna hacia la cadera apretando el dorsal arriba.', '/exercises/single-arm-db-row.gif'),
  ('00000000-0000-4000-8000-000000000106', null, 'Remo en polea baja sentado', 'Espalda', 'Polea baja', 'Torso erguido, tira del agarre hacia el abdomen juntando escápulas 1 segundo.', '/exercises/seated-cable-row.gif'),
  ('00000000-0000-4000-8000-000000000123', null, 'Superman / Extensión dorsal en suelo', 'Espalda', 'Peso corporal', 'Boca abajo, eleva pecho y brazos en Y-T-W apretando espalda media y glúteos sin forzar cuello.', '/exercises/superman.gif'),
  ('00000000-0000-4000-8000-000000000107', null, 'Sentadilla a cajón o libre', 'Cuádriceps', 'Barra o mancuernas', 'Pies al ancho de hombros, desciende manteniendo rodillas alineadas con las puntas.', '/exercises/box-squat.gif'),
  ('00000000-0000-4000-8000-000000000108', null, 'Prensa de piernas', 'Cuádriceps', 'Máquina prensa', 'Espalda baja pegada al respaldo, baja a 90° de flexión y extiende sin bloquear brusco.', '/exercises/leg-press.gif'),
  ('00000000-0000-4000-8000-000000000109', null, 'Zancadas con mancuernas', 'Cuádriceps', 'Mancuernas', 'Paso largo controlado, torso ligeramente inclinado y empuje firme con el talón delantero.', '/exercises/db-lunge.gif'),
  ('00000000-0000-4000-8000-000000000124', null, 'Sentadilla controlada con peso corporal', 'Cuádriceps', 'Peso corporal', 'Baja en 3 segundos manteniendo toda la planta apoyada y sube con fluidez.', '/exercises/bodyweight-squat.gif'),
  ('00000000-0000-4000-8000-000000000110', null, 'Peso muerto rumano', 'Isquiotibiales', 'Barra o mancuernas', 'Bisagra de cadera con rodillas semirrígidas, barra pegada a los muslos sintiendo el estiramiento femoral.', '/exercises/romanian-deadlift.gif'),
  ('00000000-0000-4000-8000-000000000111', null, 'Curl femoral en máquina', 'Isquiotibiales', 'Máquina femoral', 'Cadera fija contra el banco, flexiona con control y baja en 2 a 3 segundos.', '/exercises/leg-curl.gif'),
  ('00000000-0000-4000-8000-000000000112', null, 'Puente de glúteos / Hip Thrust', 'Glúteos', 'Barra, mancuerna o peso corporal', 'Empuja con talones, retroversión pélvica arriba y pausa de 1 segundo en contracción máxima.', '/exercises/glute-bridge.gif'),
  ('00000000-0000-4000-8000-000000000125', null, 'Puente femoral unilateral', 'Isquiotibiales', 'Peso corporal', 'Apoya un talón ligeramente adelantado y eleva la cadera manteniendo pelvis nivelada.', '/exercises/single-leg-glute-bridge.gif'),
  ('00000000-0000-4000-8000-000000000113', null, 'Press militar con mancuernas', 'Hombros', 'Mancuernas', 'Costillas abajo, abdomen firme y empuje vertical completo sin arquear la zona lumbar.', '/exercises/dumbbell-shoulder-press.gif'),
  ('00000000-0000-4000-8000-000000000114', null, 'Elevaciones laterales', 'Hombros', 'Mancuernas', 'Ligera inclinación adelante, sube hasta la altura de los hombros liderando con los codos.', '/exercises/lateral-raise.gif'),
  ('00000000-0000-4000-8000-000000000115', null, 'Face Pull en polea', 'Hombros', 'Polea con cuerda', 'Tira hacia la frente separando la cuerda y rotando externamente los hombros.', '/exercises/face-pull.gif'),
  ('00000000-0000-4000-8000-000000000126', null, 'Flexiones en pica (Pike Push-up)', 'Hombros', 'Peso corporal', 'Cadera alta formando una V invertida, baja la coronilla entre las manos con control.', '/exercises/pike-push-ups.gif'),
  ('00000000-0000-4000-8000-000000000116', null, 'Curl de bíceps con mancuernas', 'Bíceps', 'Mancuernas', 'Codos pegados al costado, sube supinando la muñeca sin impulsar con la espalda.', '/exercises/bicep-curl.gif'),
  ('00000000-0000-4000-8000-000000000117', null, 'Extensión de tríceps en polea', 'Tríceps', 'Polea alta con cuerda', 'Codos fijos junto al torso, extiende por completo abriendo la cuerda al final.', '/exercises/tricep-pushdown.gif'),
  ('00000000-0000-4000-8000-000000000127', null, 'Extensión de tríceps tras nuca o patada con mancuerna', 'Tríceps', 'Mancuerna', 'Mantén los codos apuntando fijos y extiende el antebrazo controlando la bajada.', '/exercises/dumbbell-tricep-extension.gif'),
  ('00000000-0000-4000-8000-000000000128', null, 'Fondos en banco con rodillas flexionadas', 'Tríceps', 'Peso corporal y banco/silla', 'Manos junto a la cadera, baja hasta 90° en codos manteniendo hombros lejos de las orejas.', '/exercises/bench-dips.gif'),
  ('00000000-0000-4000-8000-000000000118', null, 'Plancha abdominal', 'Core', 'Peso corporal', 'Aprieta glúteos y abdomen manteniendo columna neutra y respiración controlada.', '/exercises/plank.gif'),
  ('00000000-0000-4000-8000-000000000119', null, 'Dead Bug (Bicho muerto)', 'Core', 'Peso corporal', 'Zona lumbar pegada al suelo mientras extiendes brazo y pierna contrarios lentamente.', '/exercises/dead-bug.gif'),
  ('00000000-0000-4000-8000-000000000120', null, 'Elevación de talones de pie', 'Pantorrillas', 'Máquina, mancuernas o escalón', 'Rango completo: pausa de 1 segundo abajo estirando y 1 segundo arriba en punta.', '/exercises/calf-raise.gif'),
  ('00000000-0000-4000-8000-000000000121', null, 'Movilidad torácica y cadera (Flujo 90/90)', 'Movilidad', 'Peso corporal', 'Transiciones suaves respirando profundo, buscando amplitud sin dolor articular.', '/exercises/mobility-90-90.gif'),
  ('00000000-0000-4000-8000-000000000129', null, 'Cat-Cow y apertura escapular', 'Movilidad', 'Peso corporal', 'En cuadrupedia, alterna flexión y extensión suave de columna sincronizada con tu respiración.', '/exercises/cat-cow.gif'),
  ('00000000-0000-4000-8000-000000000130', null, 'Paso del oso / Escaladores controlados', 'Cuerpo completo', 'Peso corporal', 'Lleva rodillas alternadas hacia el pecho manteniendo cadera estable y abdomen activo.', '/exercises/mountain-climbers.gif')
on conflict (id) do update set
  media_url = excluded.media_url
where public.exercises.trainer_id is null;
