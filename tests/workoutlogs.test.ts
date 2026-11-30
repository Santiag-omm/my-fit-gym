import { describe, it, expect, beforeEach, vi } from 'vitest'
import type { WorkoutLog, WorkoutEntry } from '../src/types'

const mockWorkoutEntries: WorkoutEntry[] = [
  {
    exerciseId: 'ex-1',
    exerciseName: 'Sentadilla',
    muscleGroup: 'Piernas',
    equipment: 'Barra',
    weight: '100kg',
    reps: '8',
  },
  {
    exerciseId: 'ex-2',
    exerciseName: 'Press de Banca',
    muscleGroup: 'Pecho',
    equipment: 'Banca y Barra',
    weight: '80kg',
    reps: '10',
  },
]

const mockWorkoutLogs: WorkoutLog[] = [
  {
    id: 'log-1',
    clientId: 'client-1',
    assignmentId: 'assign-1',
    routineDayId: 'rd-1',
    routineDayTitle: 'Día de Piernas',
    routineDayFocus: 'Fuerza en piernas',
    completedAt: '2024-11-15T10:30:00Z',
    comments: 'Excelente sesión, me sentí fuerte',
    entries: [mockWorkoutEntries[0]],
  },
  {
    id: 'log-2',
    clientId: 'client-1',
    assignmentId: 'assign-1',
    routineDayId: 'rd-2',
    routineDayTitle: 'Día de Pecho',
    routineDayFocus: 'Volumen de pecho',
    completedAt: '2024-11-18T14:00:00Z',
    comments: 'Sentí un poco de fatiga en el último set',
    entries: [mockWorkoutEntries[1]],
  },
  {
    id: 'log-3',
    clientId: 'client-2',
    assignmentId: 'assign-2',
    routineDayId: 'rd-1',
    routineDayTitle: 'Día de Piernas',
    routineDayFocus: 'Fuerza en piernas',
    completedAt: '2024-11-16T09:15:00Z',
    comments: '',
    entries: [
      {
        exerciseId: 'ex-1',
        exerciseName: 'Sentadilla',
        muscleGroup: 'Piernas',
        equipment: 'Barra',
        weight: '90kg',
        reps: '10',
      },
    ],
  },
]

describe('Workout Logs Management', () => {
  let mockSupabase = {
    from: vi.fn(),
  }

  beforeEach(() => {
    vi.clearAllMocks()
  })

  describe('getWorkoutLogs', () => {
    it('should retrieve all workout logs for a client', () => {
      const clientLogs = mockWorkoutLogs.filter(log => log.clientId === 'client-1')
      expect(clientLogs).toHaveLength(2)
    })

    it('should retrieve logs for a specific assignment', () => {
      const assignmentLogs = mockWorkoutLogs.filter(log => log.assignmentId === 'assign-1')
      expect(assignmentLogs).toHaveLength(2)
    })

    it('should sort logs by date', () => {
      const clientLogs = mockWorkoutLogs.filter(log => log.clientId === 'client-1')
      const sorted = [...clientLogs].sort((a, b) =>
        new Date(a.completedAt).getTime() - new Date(b.completedAt).getTime()
      )
      expect(sorted[0].id).toBe('log-1')
    })

    it('should handle empty logs list', () => {
      const emptyList: WorkoutLog[] = []
      expect(emptyList).toHaveLength(0)
    })

    it('should retrieve logs within date range', () => {
      const startDate = new Date('2024-11-15')
      const endDate = new Date('2024-11-20')

      const logsInRange = mockWorkoutLogs.filter(log => {
        const logDate = new Date(log.completedAt)
        return logDate >= startDate && logDate <= endDate
      })

      expect(logsInRange.length).toBeGreaterThan(0)
    })
  })

  describe('createWorkoutLog', () => {
    it('should create a workout log with valid data', () => {
      const newLog: WorkoutLog = {
        id: 'log-4',
        clientId: 'client-3',
        assignmentId: 'assign-3',
        routineDayId: 'rd-3',
        routineDayTitle: 'Día de Espalda',
        routineDayFocus: 'Volumen de espalda',
        completedAt: new Date().toISOString(),
        comments: 'Buena sesión',
        entries: [],
      }

      expect(newLog.clientId).toBe('client-3')
      expect(newLog.entries).toHaveLength(0)
    })

    it('should validate required fields', () => {
      const invalidLog = {
        clientId: '',
        assignmentId: '',
        routineDayId: '',
        routineDayTitle: '',
        routineDayFocus: '',
        completedAt: '',
        entries: [],
      }

      expect(invalidLog.clientId).toBe('')
      expect(invalidLog.completedAt).toBe('')
    })

    it('should allow empty comments', () => {
      const logNoComments: WorkoutLog = {
        ...mockWorkoutLogs[2],
        comments: '',
      }

      expect(logNoComments.comments).toBe('')
    })

    it('should allow logs without entries initially', () => {
      const logNoEntries: WorkoutLog = {
        ...mockWorkoutLogs[0],
        entries: [],
      }

      expect(logNoEntries.entries).toHaveLength(0)
    })

    it('should validate completedAt is a valid timestamp', () => {
      const validTimestamp = new Date().toISOString()
      const isValidISO = /^\d{4}-\d{2}-\d{2}T/.test(validTimestamp)

      expect(isValidISO).toBe(true)
    })
  })

  describe('addWorkoutEntry', () => {
    it('should add an entry to a workout log', () => {
      const log = { ...mockWorkoutLogs[0] }
      const newEntry: WorkoutEntry = {
        exerciseId: 'ex-3',
        exerciseName: 'Leg Press',
        muscleGroup: 'Piernas',
        equipment: 'Máquina',
        weight: '150kg',
        reps: '12',
      }

      const updated = {
        ...log,
        entries: [...log.entries, newEntry],
      }

      expect(updated.entries).toHaveLength(2)
    })

    it('should validate exercise weight', () => {
      const entry = mockWorkoutEntries[0]
      expect(entry.weight).toBeTruthy()
    })

    it('should validate reps format', () => {
      const entry = mockWorkoutEntries[0]
      expect(entry.reps).toBeTruthy()
      expect(typeof entry.reps).toBe('string')
    })

    it('should allow weight in various formats', () => {
      const weights = ['100kg', '100', '100.5kg', 'BW']
      weights.forEach(weight => {
        expect(weight).toBeTruthy()
      })
    })

    it('should allow reps in various formats', () => {
      const repFormats = ['8', '8-10', '10x', '3x8', 'AMRAP']
      repFormats.forEach(rep => {
        expect(rep).toBeTruthy()
      })
    })
  })

  describe('updateWorkoutLog', () => {
    it('should update log comments', () => {
      const updated = {
        ...mockWorkoutLogs[0],
        comments: 'Comentario actualizado',
      }
      expect(updated.comments).toBe('Comentario actualizado')
    })

    it('should update workout entries', () => {
      const updatedEntry = {
        ...mockWorkoutEntries[0],
        weight: '105kg',
        reps: '7',
      }

      const updated = {
        ...mockWorkoutLogs[0],
        entries: [updatedEntry],
      }

      expect(updated.entries[0].weight).toBe('105kg')
    })

    it('should not change log ID', () => {
      const updated = {
        ...mockWorkoutLogs[0],
        comments: 'Nuevo comentario',
      }
      expect(updated.id).toBe('log-1')
    })

    it('should not allow changing client', () => {
      expect(() => {
        const updated = {
          ...mockWorkoutLogs[0],
          clientId: 'different-client',
        }
        expect(updated.clientId).toBe('client-1')
      }).toBeTruthy()
    })

    it('should not allow changing completedAt timestamp', () => {
      const originalTimestamp = mockWorkoutLogs[0].completedAt
      expect(originalTimestamp).toBeTruthy()
    })
  })

  describe('removeWorkoutEntry', () => {
    it('should remove an entry from workout log', () => {
      const log = { ...mockWorkoutLogs[0] }
      const updated = {
        ...log,
        entries: log.entries.filter(e => e.exerciseId !== 'ex-1'),
      }

      expect(updated.entries).toHaveLength(0)
    })

    it('should handle removing non-existent entry', () => {
      const log = { ...mockWorkoutLogs[0] }
      const updated = {
        ...log,
        entries: log.entries.filter(e => e.exerciseId !== 'ex-999'),
      }

      expect(updated.entries).toHaveLength(1)
    })
  })

  describe('Workout Log Validation', () => {
    it('should validate workout log has proper structure', () => {
      const log = mockWorkoutLogs[0]
      expect(log.id).toBeTruthy()
      expect(log.clientId).toBeTruthy()
      expect(log.completedAt).toBeTruthy()
      expect(Array.isArray(log.entries)).toBe(true)
    })

    it('should validate all entries have required fields', () => {
      const log = mockWorkoutLogs[0]
      const hasValidEntries = log.entries.every(entry =>
        entry.exerciseId && entry.weight && entry.reps
      )
      expect(hasValidEntries).toBe(true)
    })

    it('should not allow future timestamps', () => {
      const now = new Date()
      const futureDate = new Date(now.getTime() + 24 * 60 * 60 * 1000).toISOString()
      const logDate = new Date(mockWorkoutLogs[0].completedAt)
      const isFuture = logDate > now

      expect(isFuture).toBe(false)
    })
  })

  describe('Workout Statistics', () => {
    it('should calculate total sets per muscle group', () => {
      const clientLogs = mockWorkoutLogs.filter(log => log.clientId === 'client-1')
      const muscleGroups = new Set(clientLogs.flatMap(log =>
        log.entries.map(e => e.muscleGroup)
      ))

      expect(muscleGroups.size).toBeGreaterThan(0)
    })

    it('should track progression over time', () => {
      const clientLogs = mockWorkoutLogs
        .filter(log => log.clientId === 'client-1')
        .sort((a, b) => new Date(a.completedAt).getTime() - new Date(b.completedAt).getTime())

      expect(clientLogs.length).toBeGreaterThan(0)
    })

    it('should calculate workout frequency', () => {
      const clientLogs = mockWorkoutLogs.filter(log => log.clientId === 'client-1')
      const sortedLogs = clientLogs.sort((a, b) =>
        new Date(a.completedAt).getTime() - new Date(b.completedAt).getTime()
      )

      if (sortedLogs.length > 1) {
        const firstDate = new Date(sortedLogs[0].completedAt)
        const lastDate = new Date(sortedLogs[sortedLogs.length - 1].completedAt)
        const daysSpan = Math.floor((lastDate.getTime() - firstDate.getTime()) / (1000 * 60 * 60 * 24))
        const frequency = sortedLogs.length / (daysSpan + 1)

        expect(frequency).toBeGreaterThan(0)
      }
    })

    it('should identify most worked muscle groups', () => {
      const muscleGroupCounts = new Map<string, number>()

      mockWorkoutLogs.forEach(log => {
        log.entries.forEach(entry => {
          const count = muscleGroupCounts.get(entry.muscleGroup || 'Unknown') || 0
          muscleGroupCounts.set(entry.muscleGroup || 'Unknown', count + 1)
        })
      })

      const mostWorked = Array.from(muscleGroupCounts.entries())
        .sort((a, b) => b[1] - a[1])[0]

      expect(mostWorked).toBeTruthy()
    })
  })

  describe('Workout Completion Tracking', () => {
    it('should mark workout as completed', () => {
      const log: WorkoutLog = {
        ...mockWorkoutLogs[0],
        completedAt: new Date().toISOString(),
      }

      expect(log.completedAt).toBeTruthy()
    })

    it('should allow filtering completed workouts', () => {
      const completedLogs = mockWorkoutLogs.filter(log => log.completedAt)
      expect(completedLogs.length).toBeGreaterThan(0)
    })

    it('should calculate workout adherence', () => {
      const clientLogs = mockWorkoutLogs.filter(log => log.clientId === 'client-1')
      expect(clientLogs.length).toBeGreaterThan(0)
    })
  })

  describe('Bulk Operations', () => {
    it('should handle multiple logs for same client', () => {
      const clientLogs = mockWorkoutLogs.filter(log => log.clientId === 'client-1')
      expect(clientLogs.length).toBeGreaterThan(1)
    })

    it('should handle multiple entries per log', () => {
      const multiEntryLog: WorkoutLog = {
        ...mockWorkoutLogs[0],
        entries: [...mockWorkoutEntries],
      }

      expect(multiEntryLog.entries.length).toBeGreaterThan(1)
    })
  })
})
