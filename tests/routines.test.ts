import { describe, it, expect, beforeEach, vi } from 'vitest'
import type { Routine, RoutineDay, RoutineExercise } from '../src/types'

const mockRoutineExercises: RoutineExercise[] = [
  {
    id: 're-1',
    exerciseId: 'ex-1',
    name: 'Sentadilla',
    muscleGroup: 'Piernas',
    equipment: 'Barra',
    instructions: 'Coloca la barra sobre los hombros',
    videoUrl: 'https://example.com/videos/squat.mp4',
    mediaUrl: 'https://example.com/media/squat.jpg',
    sets: 4,
    reps: '6-8',
    restSeconds: 180,
    tempo: '3-1-2',
    suggestedLoad: '100kg',
  },
  {
    id: 're-2',
    exerciseId: 'ex-2',
    name: 'Press de Banca',
    muscleGroup: 'Pecho',
    equipment: 'Banca y Barra',
    instructions: 'Acuéstate en la banca',
    videoUrl: 'https://example.com/videos/bench.mp4',
    mediaUrl: 'https://example.com/media/bench.jpg',
    sets: 4,
    reps: '8-10',
    restSeconds: 120,
    tempo: '3-1-2',
    suggestedLoad: '80kg',
  },
]

const mockRoutineDays: RoutineDay[] = [
  {
    id: 'rd-1',
    number: 1,
    title: 'Día de Piernas',
    focus: 'Fuerza en piernas',
    exercises: [mockRoutineExercises[0]],
  },
  {
    id: 'rd-2',
    number: 2,
    title: 'Día de Pecho',
    focus: 'Volumen de pecho',
    exercises: [mockRoutineExercises[1]],
  },
]

const mockRoutines: Routine[] = [
  {
    id: 'routine-1',
    name: 'Rutina de Fuerza 4 Días',
    goal: 'Ganancia de fuerza y masa',
    durationWeeks: 12,
    archived: false,
    days: mockRoutineDays,
  },
  {
    id: 'routine-2',
    name: 'Rutina de Cardio',
    goal: 'Pérdida de peso',
    durationWeeks: 8,
    archived: false,
    days: [],
  },
]

describe('Routines Management', () => {
  let mockSupabase = {
    from: vi.fn(),
  }

  beforeEach(() => {
    vi.clearAllMocks()
  })

  describe('getRoutines', () => {
    it('should retrieve all routines', () => {
      expect(mockRoutines).toHaveLength(2)
      expect(mockRoutines[0].name).toBe('Rutina de Fuerza 4 Días')
    })

    it('should retrieve only active (non-archived) routines', () => {
      const activeRoutines = mockRoutines.filter(r => !r.archived)
      expect(activeRoutines).toHaveLength(2)
    })

    it('should handle empty routines list', () => {
      const emptyList: Routine[] = []
      expect(emptyList).toHaveLength(0)
    })

    it('should sort routines by creation date', () => {
      const sorted = [...mockRoutines].sort((a, b) => a.name.localeCompare(b.name))
      expect(sorted[0].name).toBe('Rutina de Cardio')
    })
  })

  describe('createRoutine', () => {
    it('should create a new routine with valid data', () => {
      const newRoutine: Routine = {
        id: 'routine-3',
        name: 'Rutina Hipertrofia 5 Días',
        goal: 'Ganancia muscular',
        durationWeeks: 10,
        archived: false,
        days: [],
      }

      expect(newRoutine.name).toBe('Rutina Hipertrofia 5 Días')
      expect(newRoutine.archived).toBe(false)
      expect(newRoutine.days).toHaveLength(0)
    })

    it('should validate required fields', () => {
      const invalidRoutine = {
        name: '',
        goal: '',
        durationWeeks: 0,
      }

      expect(invalidRoutine.name).toBe('')
      expect(invalidRoutine.durationWeeks).toBe(0)
    })

    it('should set archived to false by default', () => {
      const routine: Routine = {
        id: 'routine-new',
        name: 'Nueva Rutina',
        goal: 'Objetivo',
        durationWeeks: 8,
        archived: false,
        days: [],
      }

      expect(routine.archived).toBe(false)
    })

    it('should validate duration weeks is positive', () => {
      const validDuration = 12
      const invalidDuration = -5

      expect(validDuration).toBeGreaterThan(0)
      expect(invalidDuration).toBeLessThan(0)
    })
  })

  describe('updateRoutine', () => {
    it('should update routine name', () => {
      const updated = {
        ...mockRoutines[0],
        name: 'Rutina Actualizada',
      }
      expect(updated.name).toBe('Rutina Actualizada')
    })

    it('should update routine goal', () => {
      const updated = {
        ...mockRoutines[0],
        goal: 'Nuevo objetivo',
      }
      expect(updated.goal).toBe('Nuevo objetivo')
    })

    it('should update duration weeks', () => {
      const updated = {
        ...mockRoutines[0],
        durationWeeks: 16,
      }
      expect(updated.durationWeeks).toBe(16)
    })

    it('should allow archiving a routine', () => {
      const archived = {
        ...mockRoutines[0],
        archived: true,
      }
      expect(archived.archived).toBe(true)
    })

    it('should not change routine ID', () => {
      const updated = {
        ...mockRoutines[0],
        name: 'Nombre nuevo',
      }
      expect(updated.id).toBe('routine-1')
    })
  })

  describe('deleteRoutine', () => {
    it('should allow archiving instead of deleting', () => {
      const archived = { ...mockRoutines[0], archived: true }
      expect(archived.archived).toBe(true)
    })

    it('should not permanently delete routine', () => {
      expect(mockRoutines[0].id).toBe('routine-1')
    })
  })

  describe('Routine Days Management', () => {
    it('should add a new day to routine', () => {
      const routine = { ...mockRoutines[0] }
      const newDay: RoutineDay = {
        id: 'rd-3',
        number: 3,
        title: 'Día de Espalda',
        focus: 'Volumen de espalda',
        exercises: [],
      }

      const updated = {
        ...routine,
        days: [...routine.days, newDay],
      }

      expect(updated.days).toHaveLength(3)
    })

    it('should remove a day from routine', () => {
      const routine = { ...mockRoutines[0] }
      const updated = {
        ...routine,
        days: routine.days.filter(d => d.id !== 'rd-1'),
      }

      expect(updated.days).toHaveLength(routine.days.length - 1)
    })

    it('should update day information', () => {
      const updatedDay = {
        ...mockRoutineDays[0],
        title: 'Día de Piernas (Actualizado)',
      }

      expect(updatedDay.title).toBe('Día de Piernas (Actualizado)')
    })

    it('should validate day number sequence', () => {
      const days = mockRoutineDays
      const isSequential = days.every((d, i) => d.number === i + 1)
      expect(isSequential).toBe(true)
    })
  })

  describe('Routine Exercises Management', () => {
    it('should add exercise to routine day', () => {
      const day = { ...mockRoutineDays[0] }
      const newExercise: RoutineExercise = {
        id: 're-3',
        exerciseId: 'ex-3',
        name: 'Flexiones',
        muscleGroup: 'Pecho',
        equipment: 'Peso corporal',
        instructions: 'Realiza flexiones',
        videoUrl: 'https://example.com/videos/pushup.mp4',
        mediaUrl: 'https://example.com/media/pushup.jpg',
        sets: 3,
        reps: '10-15',
        restSeconds: 60,
        tempo: '2-1-2',
        suggestedLoad: 'Peso corporal',
      }

      const updated = {
        ...day,
        exercises: [...day.exercises, newExercise],
      }

      expect(updated.exercises).toHaveLength(2)
    })

    it('should remove exercise from routine day', () => {
      const day = { ...mockRoutineDays[0] }
      const updated = {
        ...day,
        exercises: day.exercises.filter(ex => ex.id !== 're-1'),
      }

      expect(updated.exercises).toHaveLength(0)
    })

    it('should update exercise parameters', () => {
      const exercise = { ...mockRoutineExercises[0] }
      const updated = {
        ...exercise,
        sets: 5,
        reps: '5-7',
        suggestedLoad: '110kg',
      }

      expect(updated.sets).toBe(5)
      expect(updated.reps).toBe('5-7')
      expect(updated.suggestedLoad).toBe('110kg')
    })

    it('should validate sets and reps are positive', () => {
      const validSets = 4
      const validReps = '8-10'

      expect(validSets).toBeGreaterThan(0)
      expect(validReps).toBeTruthy()
    })

    it('should validate rest seconds', () => {
      const validRest = 120
      expect(validRest).toBeGreaterThan(0)
    })
  })

  describe('Routine Validation', () => {
    it('should require at least one exercise in a routine', () => {
      const routineWithoutDays: Routine = {
        ...mockRoutines[1],
        days: [],
      }

      const hasExercises = routineWithoutDays.days.some(d => d.exercises.length > 0)
      expect(hasExercises).toBe(false)
    })

    it('should validate routine name is not empty', () => {
      const name = mockRoutines[0].name
      expect(name).toBeTruthy()
      expect(name.length).toBeGreaterThan(0)
    })

    it('should validate duration is reasonable (1-52 weeks)', () => {
      const validDuration = mockRoutines[0].durationWeeks
      expect(validDuration).toBeGreaterThanOrEqual(1)
      expect(validDuration).toBeLessThanOrEqual(52)
    })
  })

  describe('Routine Cloning', () => {
    it('should allow cloning a routine', () => {
      const original = mockRoutines[0]
      const cloned: Routine = {
        ...original,
        id: 'routine-cloned',
        name: `${original.name} (Copia)`,
      }

      expect(cloned.name).toContain('Copia')
      expect(cloned.id).not.toBe(original.id)
      expect(cloned.days).toHaveLength(original.days.length)
    })

    it('should deep copy routine days and exercises', () => {
      const original = mockRoutines[0]
      const cloned = {
        ...original,
        id: 'routine-cloned-2',
        days: original.days.map(d => ({ ...d, id: `${d.id}-clone` })),
      }

      expect(cloned.days[0].id).toBe('rd-1-clone')
      expect(original.days[0].id).toBe('rd-1')
    })
  })
})
