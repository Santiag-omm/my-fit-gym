import { makeId } from './id'
import {
  BASE_CATALOG_EXERCISES,
  resolveExerciseId,
  type CatalogExercise,
  type EquipmentTier,
  type JointSensitivity,
} from './catalog'
import type { Exercise, Routine, RoutineDay, RoutineExercise } from '../types'

export type RoutineGeneratorInput = {
  clientName?: string
  goal: string
  level: string
  daysPerWeek: number
  equipment: EquipmentTier
  sessionMinutes?: 30 | 45 | 60
  notes?: string
  sensitivities?: JointSensitivity[]
  variantSeed?: number
  existingExercises?: Exercise[]
}

export type GeneratedRoutineResult = {
  routine: Routine
  adaptations: string[]
}

const SENSITIVITY_LABELS: Record<JointSensitivity, string> = {
  rodilla: 'protección de rodilla',
  lumbar: 'protección lumbar',
  hombro: 'cuidado de hombro',
  muneca: 'cuidado de muñecas',
}

export function detectSensitivitiesFromNotes(notes: string): JointSensitivity[] {
  const text = notes.toLowerCase()
  const found = new Set<JointSensitivity>()
  if (/rodilla|menisco|ligamento|rotul/i.test(text)) found.add('rodilla')
  if (/lumbar|espalda baja|ci[aá]tica|hernia|disco/i.test(text)) found.add('lumbar')
  if (/hombro|manguito|clav[ií]cula/i.test(text)) found.add('hombro')
  if (/mu[ñn]eca|carpiano|antebrazo/i.test(text)) found.add('muneca')
  return [...found]
}

function getAllowedTiers(equipment: EquipmentTier): EquipmentTier[] {
  if (equipment === 'gym') return ['gym', 'dumbbells', 'bodyweight']
  if (equipment === 'dumbbells') return ['dumbbells', 'bodyweight']
  return ['bodyweight']
}

type PrescriptionProfile = {
  durationWeeks: number
  compoundSets: number
  accessorySets: number
  compoundReps: string
  accessoryReps: string
  compoundRest: number
  accessoryRest: number
  tempo: string
  suggestedLoad: string
}

function getPrescription(goal: string, level: string): PrescriptionProfile {
  const g = goal.toLowerCase()
  const isAdvanced = level === 'Avanzado'
  const isBeginner = level === 'Principiante'
  const baseSetsBonus = isAdvanced ? 1 : 0

  if (g.includes('fuerza')) {
    return {
      durationWeeks: isBeginner ? 6 : 8,
      compoundSets: 3 + (isBeginner ? 0 : 1) + baseSetsBonus,
      accessorySets: 3,
      compoundReps: isBeginner ? '6–8' : '5–6',
      accessoryReps: '8–10',
      compoundRest: 135,
      accessoryRest: 75,
      tempo: '3-1-1',
      suggestedLoad: isBeginner ? 'Técnica sólida (RPE 7)' : 'Carga alta controlada (RPE 8)',
    }
  }

  if (g.includes('hipertrofia')) {
    return {
      durationWeeks: 8,
      compoundSets: 3 + (isBeginner ? 0 : 1),
      accessorySets: 3 + baseSetsBonus,
      compoundReps: '8–10',
      accessoryReps: '10–14',
      compoundRest: 90,
      accessoryRest: 60,
      tempo: '2-1-2',
      suggestedLoad: 'Cerca del fallo técnico (RPE 8)',
    }
  }

  if (g.includes('grasa') || g.includes('resistencia')) {
    return {
      durationWeeks: 6,
      compoundSets: 3,
      accessorySets: 3,
      compoundReps: '12–15',
      accessoryReps: '15',
      compoundRest: 50,
      accessoryRest: 40,
      tempo: '2-0-2',
      suggestedLoad: 'Ritmo constante (RPE 7.5)',
    }
  }

  if (g.includes('movilidad')) {
    return {
      durationWeeks: 4,
      compoundSets: 3,
      accessorySets: 2,
      compoundReps: '10–12',
      accessoryReps: '10 por lado',
      compoundRest: 45,
      accessoryRest: 35,
      tempo: '3-2-2',
      suggestedLoad: 'Control articular sin dolor',
    }
  }

  return {
    durationWeeks: 6,
    compoundSets: 3,
    accessorySets: 2 + (isBeginner ? 0 : 1),
    compoundReps: '10–12',
    accessoryReps: '12–15',
    compoundRest: 75,
    accessoryRest: 55,
    tempo: '2-1-2',
    suggestedLoad: 'Moderada (RPE 7)',
  }
}

type DayBlueprint = {
  title: string
  focus: string
  patterns: CatalogExercise['pattern'][]
}

function getSplitBlueprints(daysPerWeek: number, goal: string, level: string): DayBlueprint[] {
  const clamped = Math.max(2, Math.min(5, Math.round(daysPerWeek)))
  const isMobility = goal.toLowerCase().includes('movilidad')

  if (isMobility) {
    return Array.from({ length: clamped }, (_, index) => ({
      title: `Día ${index + 1}`,
      focus: index % 2 === 0
        ? 'Movilidad torácica, cadera y estabilidad de core'
        : 'Control postural, glúteo y cadena posterior suave',
      patterns: index % 2 === 0
        ? ['mobility', 'core', 'squat', 'pull_h', 'glute']
        : ['mobility', 'hinge', 'glute', 'push_h', 'core'],
    }))
  }

  if (clamped === 2) {
    return [
      { title: 'Día 1', focus: 'Cuerpo completo A · Empuje, pierna y core', patterns: ['squat', 'push_h', 'pull_h', 'glute', 'core'] },
      { title: 'Día 2', focus: 'Cuerpo completo B · Cadena posterior, tracción y hombros', patterns: ['hinge', 'pull_v', 'push_v', 'lunge', 'arms', 'core'] },
    ]
  }

  if (clamped === 3) {
    if (level === 'Avanzado' && goal.toLowerCase().includes('hipertrofia')) {
      return [
        { title: 'Día 1 · Push', focus: 'Pecho, hombros y tríceps', patterns: ['push_h', 'push_v', 'push_h', 'arms', 'core'] },
        { title: 'Día 2 · Pull', focus: 'Espalda, postura y bíceps', patterns: ['pull_v', 'pull_h', 'pull_h', 'arms', 'core'] },
        { title: 'Día 3 · Legs', focus: 'Cuádriceps, femorales, glúteo y pantorrilla', patterns: ['squat', 'hinge', 'glute', 'lunge', 'calves'] },
      ]
    }
    return [
      { title: 'Día 1', focus: 'Cuerpo completo A · Dominante de rodilla y empuje', patterns: ['squat', 'push_h', 'pull_h', 'arms', 'core'] },
      { title: 'Día 2', focus: 'Cuerpo completo B · Bisagra de cadera y tracción', patterns: ['hinge', 'pull_v', 'push_v', 'glute', 'core'] },
      { title: 'Día 3', focus: 'Cuerpo completo C · Unilateral, torso y acondicionamiento', patterns: ['glute', 'push_h', 'pull_h', 'lunge', 'calves', 'conditioning'] },
    ]
  }

  if (clamped === 4) {
    return [
      { title: 'Día 1', focus: 'Torso A · Énfasis fuerza de empuje y tracción', patterns: ['push_h', 'pull_h', 'push_v', 'pull_v', 'arms'] },
      { title: 'Día 2', focus: 'Pierna A · Cuádriceps, glúteo y abdomen', patterns: ['squat', 'lunge', 'glute', 'calves', 'core'] },
      { title: 'Día 3', focus: 'Torso B · Hipertrofia pectoral, dorsal y brazos', patterns: ['pull_v', 'push_h', 'push_v', 'arms', 'mobility'] },
      { title: 'Día 4', focus: 'Pierna B · Cadena posterior, femorales y core', patterns: ['hinge', 'glute', 'squat', 'calves', 'core'] },
    ]
  }

  return [
    { title: 'Día 1 · Push', focus: 'Pecho, deltoides y tríceps', patterns: ['push_h', 'push_v', 'push_h', 'arms', 'core'] },
    { title: 'Día 2 · Pull', focus: 'Dorsales, espalda media y bíceps', patterns: ['pull_v', 'pull_h', 'pull_h', 'arms', 'mobility'] },
    { title: 'Día 3 · Pierna A', focus: 'Enfoque cuádriceps y pantorrillas', patterns: ['squat', 'lunge', 'glute', 'calves', 'core'] },
    { title: 'Día 4 · Torso Mixto', focus: 'Hombros, pecho superior y tracción', patterns: ['push_v', 'pull_v', 'push_h', 'pull_h', 'arms'] },
    { title: 'Día 5 · Pierna B', focus: 'Cadena posterior, glúteos y zona media', patterns: ['hinge', 'glute', 'lunge', 'conditioning', 'core'] },
  ]
}

export function generatePersonalizedRoutine(input: RoutineGeneratorInput): GeneratedRoutineResult {
  const allowedTiers = getAllowedTiers(input.equipment)
  const detectedFromNotes = detectSensitivitiesFromNotes(input.notes ?? '')
  const sensitivities = [...new Set([...(input.sensitivities ?? []), ...detectedFromNotes])]
  const existingExercises = input.existingExercises ?? []
  const sessionMinutes = input.sessionMinutes ?? 45
  const maxExercisesPerDay = sessionMinutes <= 30 ? 4 : sessionMinutes >= 60 ? 6 : 5
  const seed = input.variantSeed ?? 0

  const safePool = BASE_CATALOG_EXERCISES.filter(
    (ex) => allowedTiers.includes(ex.tier) && !ex.avoidIf?.some((joint) => sensitivities.includes(joint)),
  )
  const fallbackPool = BASE_CATALOG_EXERCISES.filter((ex) => allowedTiers.includes(ex.tier))

  const prescription = getPrescription(input.goal, input.level)
  const blueprints = getSplitBlueprints(input.daysPerWeek, input.goal, input.level)

  const patternFallbackMap: Record<CatalogExercise['pattern'], CatalogExercise['pattern'][]> = {
    push_h: ['push_v', 'arms'],
    push_v: ['push_h', 'arms'],
    pull_v: ['pull_h', 'mobility'],
    pull_h: ['pull_v', 'mobility'],
    squat: ['glute', 'hinge'],
    hinge: ['glute', 'squat'],
    glute: ['hinge', 'squat'],
    lunge: ['glute', 'squat'],
    arms: ['push_h', 'pull_h'],
    core: ['mobility'],
    calves: ['glute', 'conditioning'],
    mobility: ['core'],
    conditioning: ['core', 'glute'],
  }

  const days: RoutineDay[] = blueprints.map((blueprint, dayIdx) => {
    const usedIds = new Set<string>()
    const chosen: RoutineExercise[] = []

    for (const targetPattern of blueprint.patterns) {
      if (chosen.length >= maxExercisesPerDay) break
      const candidatePatterns = [targetPattern, ...(patternFallbackMap[targetPattern] ?? [])]
      let selected: CatalogExercise | undefined

      for (const pat of candidatePatterns) {
        const matches = safePool.filter((ex) => ex.pattern === pat && !usedIds.has(ex.id))
        if (matches.length) {
          // Prefer exact equipment tier first when gym/dumbbells is chosen
          const sorted = [...matches].sort((a, b) => {
            const aExact = a.tier === input.equipment ? 0 : 1
            const bExact = b.tier === input.equipment ? 0 : 1
            return aExact - bExact
          })
          selected = sorted[(dayIdx + seed) % sorted.length]
          break
        }
      }

      if (!selected) {
        const fallbackMatches = fallbackPool.filter((ex) => !usedIds.has(ex.id))
        if (fallbackMatches.length) {
          selected = fallbackMatches[(dayIdx + chosen.length + seed) % fallbackMatches.length]
        }
      }

      if (!selected) continue
      usedIds.add(selected.id)

      const isIsometric = /plancha/i.test(selected.name)
      const isMobilityMove = selected.pattern === 'mobility'
      const sets = selected.compound ? prescription.compoundSets : prescription.accessorySets
      const reps = isIsometric ? '35–45 s' : isMobilityMove ? '8–10 por lado' : selected.compound ? prescription.compoundReps : prescription.accessoryReps
      const restSeconds = selected.compound ? prescription.compoundRest : prescription.accessoryRest

      const adaptedEquipment = input.equipment === 'bodyweight'
        ? 'Peso corporal'
        : input.equipment === 'dumbbells' && /barra|m[aá]quina/i.test(selected.equipment)
          ? 'Mancuernas'
          : selected.equipment

      chosen.push({
        id: makeId('move'),
        exerciseId: resolveExerciseId(selected.id, selected.name, existingExercises),
        name: selected.name,
        muscleGroup: selected.muscleGroup,
        equipment: adaptedEquipment,
        instructions: selected.instructions,
        videoUrl: selected.videoUrl,
        mediaUrl: selected.mediaUrl,
        sets,
        reps,
        restSeconds,
        tempo: isIsometric ? 'Isométrico' : prescription.tempo,
        suggestedLoad: selected.tier === 'bodyweight' ? 'Peso corporal' : prescription.suggestedLoad,
      })
    }

    return {
      id: makeId('day'),
      number: dayIdx + 1,
      title: blueprint.title,
      focus: blueprint.focus,
      exercises: chosen,
    }
  })

  const adaptations: string[] = []
  if (input.equipment === 'dumbbells') adaptations.push('adaptada a mancuernas')
  if (input.equipment === 'bodyweight') adaptations.push('adaptada a peso corporal')
  for (const joint of sensitivities) adaptations.push(SENSITIVITY_LABELS[joint])

  const firstName = input.clientName?.trim().split(/\s+/)[0]
  const routineName = firstName
    ? `Plan ${input.goal} · ${firstName} (${blueprints.length}d)`
    : `Personalizada · ${input.goal} (${blueprints.length} días)`

  return {
    routine: {
      id: makeId('routine'),
      name: routineName,
      goal: input.goal,
      durationWeeks: prescription.durationWeeks,
      archived: false,
      days,
    },
    adaptations,
  }
}
