import fs from 'node:fs'
import path from 'node:path'
import { describe, it, expect } from 'vitest'
import { addWeeksISO, formatLocalDateISO, localTodayISO } from '../src/lib/date'
import {
  BASE_CATALOG_EXERCISES,
  BASIC_ROUTINE_TEMPLATES,
  getMissingBaseExercises,
  getRecommendedBasicRoutine,
  materializeRoutineTemplate,
  resolveExerciseId,
} from '../src/lib/catalog'
import { detectSensitivitiesFromNotes, generatePersonalizedRoutine } from '../src/lib/routineGenerator'
import { resolveExerciseMedia, safeMediaUrl } from '../src/lib/exerciseMedia'

describe('Fechas locales (sin desfase UTC)', () => {
  it('formatea fechas usando el calendario local en lugar de UTC', () => {
    // 29 nov 2026 a las 21:30 hora local (en UTC-6 ya sería 30 nov en toISOString)
    const eveningLocal = new Date(2026, 10, 29, 21, 30, 0)
    expect(formatLocalDateISO(eveningLocal)).toBe('2026-11-29')
    expect(localTodayISO(eveningLocal)).toBe('2026-11-29')
  })

  it('calcula automáticamente la fecha de finalización sumando semanas', () => {
    expect(addWeeksISO('2026-11-01', 1)).toBe('2026-11-07')
    expect(addWeeksISO('2026-11-01', 6)).toBe('2026-12-12')
    expect(addWeeksISO('invalida', 6)).toBe('')
  })
})

describe('Catálogo base y Rutinas Básicas automáticas', () => {
  it('contiene ejercicios base válidos con archivos GIF existentes en public/exercises', () => {
    expect(BASE_CATALOG_EXERCISES).toHaveLength(30)
    const publicDir = path.resolve(__dirname, '..', 'public')
    for (const ex of BASE_CATALOG_EXERCISES) {
      expect(ex.name.length).toBeGreaterThanOrEqual(2)
      expect(ex.instructions.length).toBeGreaterThan(10)
      expect(ex.mediaUrl).toMatch(/^\/exercises\/[a-z0-9-]+\.gif$/)
      expect(safeMediaUrl(ex.mediaUrl)).toBe(ex.mediaUrl)
      const fullPath = path.join(publicDir, ex.mediaUrl.replace(/^\//, ''))
      expect(fs.existsSync(fullPath)).toBe(true)
    }
  })

  it('asigna un GIF animado de respaldo incluso si un ejercicio existente no tiene mediaUrl', () => {
    expect(resolveExerciseMedia('', 'Sentadilla búlgara', 'Cuádriceps')).toBe('/exercises/db-lunge.gif')
    expect(resolveExerciseMedia('/exercises/bench-press-start.webp', 'Press banca', 'Pecho')).toBe('/exercises/bench-press.gif')
    expect(resolveExerciseMedia('', 'Ejercicio personalizado raro', 'Espalda')).toBe('/exercises/lat-pulldown.gif')
  })

  it('incluye 6 plantillas básicas completas con días secuenciales', () => {
    expect(BASIC_ROUTINE_TEMPLATES).toHaveLength(6)
    for (const tpl of BASIC_ROUTINE_TEMPLATES) {
      expect(tpl.days.length).toBeGreaterThanOrEqual(3)
      expect(tpl.days.every((d, idx) => d.number === idx + 1)).toBe(true)
      expect(tpl.days.every((d) => d.exercises.length >= 3)).toBe(true)
    }
  })

  it('materializa una plantilla resolviendo exerciseId solo si existe en la BD del entrenador', () => {
    const dbExercise = { ...BASE_CATALOG_EXERCISES[0], id: '11111111-1111-4111-8111-111111111111' }
    expect(resolveExerciseId('no-existe', BASE_CATALOG_EXERCISES[0].name, [dbExercise])).toBe(dbExercise.id)
    expect(resolveExerciseId('no-existe', 'Ejercicio inexistente', [dbExercise])).toBe('')

    const copy = materializeRoutineTemplate(BASIC_ROUTINE_TEMPLATES[0], [dbExercise])
    expect(copy.id).not.toBe(BASIC_ROUTINE_TEMPLATES[0].id)
    const matchedMove = copy.days.flatMap((d) => d.exercises).find((m) => m.name === dbExercise.name)
    expect(matchedMove?.exerciseId).toBe(dbExercise.id)
  })

  it('detecta ejercicios faltantes y recomienda rutinas básicas según objetivo y nivel', () => {
    const missing = getMissingBaseExercises([BASE_CATALOG_EXERCISES[0]])
    expect(missing).toHaveLength(BASE_CATALOG_EXERCISES.length - 1)

    expect(getRecommendedBasicRoutine('Movilidad', 'Principiante').id).toBe('basic-mobility-core-3d')
    expect(getRecommendedBasicRoutine('Pérdida de grasa', 'Intermedio').id).toBe('basic-fatloss-3d')
    expect(getRecommendedBasicRoutine('Hipertrofia', 'Avanzado').id).toBe('basic-ppl-3d')
  })
})

describe('Generador automático de Rutinas Personalizadas', () => {
  it('detecta sensibilidades articulares desde las notas en español', () => {
    const detected = detectSensitivitiesFromNotes('Molestia lumbar leve y dolor en rodilla derecha al bajar')
    expect(detected).toContain('lumbar')
    expect(detected).toContain('rodilla')
    expect(detected).not.toContain('hombro')
  })

  it('genera rutinas de 2, 3, 4 y 5 días respetando el equipo disponible', () => {
    for (const daysPerWeek of [2, 3, 4, 5]) {
      const { routine } = generatePersonalizedRoutine({
        clientName: 'Ana Torres',
        goal: 'Hipertrofia',
        level: 'Intermedio',
        daysPerWeek,
        equipment: 'bodyweight',
      })
      expect(routine.days).toHaveLength(daysPerWeek)
      expect(routine.name).toContain('Ana')
      for (const day of routine.days) {
        expect(day.exercises.length).toBeGreaterThanOrEqual(3)
        for (const move of day.exercises) {
          expect(move.equipment.toLowerCase()).toContain('peso corporal')
        }
      }
    }
  })

  it('excluye ejercicios contraindicados cuando hay lesión lumbar o de rodilla', () => {
    const { routine, adaptations } = generatePersonalizedRoutine({
      goal: 'Ganar fuerza',
      level: 'Intermedio',
      daysPerWeek: 4,
      equipment: 'gym',
      notes: 'Hernia lumbar y dolor de rodilla',
    })
    expect(adaptations).toContain('protección lumbar')
    expect(adaptations).toContain('protección de rodilla')
    const allNames = routine.days.flatMap((d) => d.exercises.map((e) => e.name))
    expect(allNames).not.toContain('Peso muerto rumano')
    expect(allNames).not.toContain('Zancadas con mancuernas')
  })
})
