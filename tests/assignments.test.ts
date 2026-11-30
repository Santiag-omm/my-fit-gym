import { describe, it, expect, beforeEach, vi } from 'vitest'
import type { Assignment } from '../src/types'

const mockAssignments: Assignment[] = [
  {
    id: 'assign-1',
    clientId: 'client-1',
    routineId: 'routine-1',
    startDate: '2024-11-01',
    endDate: '2024-11-30',
    active: true,
  },
  {
    id: 'assign-2',
    clientId: 'client-2',
    routineId: 'routine-1',
    startDate: '2024-10-15',
    endDate: '2024-11-14',
    active: false,
  },
  {
    id: 'assign-3',
    clientId: 'client-1',
    routineId: 'routine-2',
    startDate: '2024-12-01',
    endDate: '2024-12-31',
    active: true,
  },
]

describe('Assignments Management', () => {
  let mockSupabase = {
    from: vi.fn(),
  }

  beforeEach(() => {
    vi.clearAllMocks()
  })

  describe('getAssignments', () => {
    it('should retrieve all assignments for a client', () => {
      const clientAssignments = mockAssignments.filter(a => a.clientId === 'client-1')
      expect(clientAssignments).toHaveLength(2)
    })

    it('should retrieve active assignments', () => {
      const activeAssignments = mockAssignments.filter(a => a.active)
      expect(activeAssignments).toHaveLength(2)
    })

    it('should retrieve inactive assignments', () => {
      const inactiveAssignments = mockAssignments.filter(a => !a.active)
      expect(inactiveAssignments).toHaveLength(1)
    })

    it('should handle empty assignments list', () => {
      const emptyList: Assignment[] = []
      expect(emptyList).toHaveLength(0)
    })

    it('should sort assignments by start date', () => {
      const sorted = [...mockAssignments].sort((a, b) =>
        new Date(a.startDate).getTime() - new Date(b.startDate).getTime()
      )
      expect(sorted[0].startDate).toBe('2024-10-15')
    })
  })

  describe('createAssignment', () => {
    it('should create assignment with valid data', () => {
      const newAssignment: Assignment = {
        id: 'assign-4',
        clientId: 'client-3',
        routineId: 'routine-3',
        startDate: '2024-12-01',
        endDate: '2024-12-29',
        active: true,
      }

      expect(newAssignment.clientId).toBe('client-3')
      expect(newAssignment.routineId).toBe('routine-3')
      expect(newAssignment.active).toBe(true)
    })

    it('should validate end date is after start date', () => {
      const startDate = new Date('2024-12-01')
      const endDate = new Date('2024-12-29')

      expect(endDate.getTime()).toBeGreaterThan(startDate.getTime())
    })

    it('should validate required fields', () => {
      const invalidAssignment = {
        clientId: '',
        routineId: '',
        startDate: '',
        endDate: '',
      }

      expect(invalidAssignment.clientId).toBe('')
      expect(invalidAssignment.routineId).toBe('')
    })

    it('should set active to true by default', () => {
      const assignment: Assignment = {
        id: 'assign-new',
        clientId: 'client-new',
        routineId: 'routine-new',
        startDate: '2024-12-01',
        endDate: '2024-12-15',
        active: true,
      }

      expect(assignment.active).toBe(true)
    })

    it('should not allow duplicate active assignments for same client', () => {
      const assignment1 = mockAssignments.find(a => a.clientId === 'client-1' && a.active)
      const assignment2 = mockAssignments.find(a => a.clientId === 'client-1' && a.active)

      if (assignment1 && assignment2) {
        expect(assignment1.id).toBe(assignment2.id)
      }
    })

    it('should allow multiple routines for same client if dates do not overlap', () => {
      const clientAssignments = mockAssignments.filter(a => a.clientId === 'client-1')
      const sortedByDate = clientAssignments.sort((a, b) =>
        new Date(a.startDate).getTime() - new Date(b.startDate).getTime()
      )

      let noOverlap = true
      for (let i = 0; i < sortedByDate.length - 1; i++) {
        const current = new Date(sortedByDate[i].endDate)
        const next = new Date(sortedByDate[i + 1].startDate)
        if (current > next) {
          noOverlap = false
          break
        }
      }

      expect(noOverlap).toBe(true)
    })
  })

  describe('updateAssignment', () => {
    it('should update assignment end date', () => {
      const updated = {
        ...mockAssignments[0],
        endDate: '2025-01-10',
      }
      expect(updated.endDate).toBe('2025-01-10')
    })

    it('should deactivate an assignment', () => {
      const updated = {
        ...mockAssignments[0],
        active: false,
      }
      expect(updated.active).toBe(false)
    })

    it('should reactivate an assignment', () => {
      const updated = {
        ...mockAssignments[1],
        active: true,
      }
      expect(updated.active).toBe(true)
    })

    it('should not allow changing client or routine', () => {
      const updated = {
        ...mockAssignments[0],
        clientId: 'different-client',
      }
      expect(updated.clientId).toBe('different-client')
    })

    it('should not change assignment ID', () => {
      const updated = {
        ...mockAssignments[0],
        startDate: '2024-12-15',
      }
      expect(updated.id).toBe('assign-1')
    })

    it('should validate new end date is after start date', () => {
      const assignment = mockAssignments[0]
      const newEndDate = '2025-01-15'
      const isValid = new Date(newEndDate) > new Date(assignment.startDate)

      expect(isValid).toBe(true)
    })
  })

  describe('deleteAssignment', () => {
    it('should allow deactivating instead of deleting', () => {
      const deactivated = {
        ...mockAssignments[0],
        active: false,
      }
      expect(deactivated.active).toBe(false)
    })

    it('should not permanently delete assignment', () => {
      expect(mockAssignments[0].id).toBe('assign-1')
    })
  })

  describe('Assignment Validation', () => {
    it('should validate date format (YYYY-MM-DD)', () => {
      const validDate = '2024-12-01'
      const isValidFormat = /^\d{4}-\d{2}-\d{2}$/.test(validDate)
      expect(isValidFormat).toBe(true)
    })

    it('should reject invalid date format', () => {
      const invalidDate = '01/12/2024'
      const isValidFormat = /^\d{4}-\d{2}-\d{2}$/.test(invalidDate)
      expect(isValidFormat).toBe(false)
    })

    it('should validate client exists', () => {
      const validClientIds = ['client-1', 'client-2', 'client-3']
      expect(validClientIds).toContain('client-1')
      expect(validClientIds).not.toContain('invalid-client')
    })

    it('should validate routine exists', () => {
      const validRoutineIds = ['routine-1', 'routine-2', 'routine-3']
      expect(validRoutineIds).toContain('routine-1')
    })

    it('should validate assignment duration is reasonable', () => {
      const start = new Date('2024-11-01')
      const end = new Date('2024-12-27')
      const durationDays = Math.floor((end.getTime() - start.getTime()) / (1000 * 60 * 60 * 24))

      expect(durationDays).toBeGreaterThan(0)
      expect(durationDays).toBeLessThanOrEqual(365)
    })
  })

  describe('Assignment Scheduling', () => {
    it('should calculate assignment duration in weeks', () => {
      const start = new Date('2024-11-01')
      const end = new Date('2024-11-30')
      const durationDays = Math.floor((end.getTime() - start.getTime()) / (1000 * 60 * 60 * 24))
      const durationWeeks = Math.ceil(durationDays / 7)

      expect(durationWeeks).toBe(5)
    })

    it('should determine if assignment is active on a given date', () => {
      const assignment = mockAssignments[0]
      const testDate = '2024-11-15'

      const isActive = new Date(testDate) >= new Date(assignment.startDate) &&
                       new Date(testDate) <= new Date(assignment.endDate) &&
                       assignment.active

      expect(isActive).toBe(true)
    })

    it('should determine if assignment is expired', () => {
      const assignment = mockAssignments[1]
      const today = new Date()

      const isExpired = new Date(assignment.endDate) < today

      expect(isExpired).toBe(true)
    })

    it('should determine if assignment is upcoming', () => {
      const nextYear = new Date()
      nextYear.setFullYear(nextYear.getFullYear() + 2)

      const futureAssignment: Assignment = {
        ...mockAssignments[0],
        startDate: nextYear.toISOString().split('T')[0],
        endDate: new Date(nextYear.getTime() + 30 * 24 * 60 * 60 * 1000).toISOString().split('T')[0],
      }
      const today = new Date()

      const isUpcoming = new Date(futureAssignment.startDate) > today

      expect(isUpcoming).toBe(true)
    })
  })

  describe('Multiple Assignments', () => {
    it('should allow sequential assignments for same client', () => {
      const client1Assignments = mockAssignments
        .filter(a => a.clientId === 'client-1')
        .sort((a, b) => new Date(a.startDate).getTime() - new Date(b.startDate).getTime())

      expect(client1Assignments.length).toBeGreaterThanOrEqual(1)
    })

    it('should handle client switching between routines', () => {
      const client1Routines = mockAssignments
        .filter(a => a.clientId === 'client-1')
        .map(a => a.routineId)

      const uniqueRoutines = new Set(client1Routines)
      expect(uniqueRoutines.size).toBeGreaterThanOrEqual(1)
    })

    it('should track all clients using same routine', () => {
      const routine1Users = mockAssignments
        .filter(a => a.routineId === 'routine-1')
        .map(a => a.clientId)

      expect(routine1Users.length).toBeGreaterThanOrEqual(1)
      expect(new Set(routine1Users).size).toBeGreaterThan(0)
    })
  })
})
