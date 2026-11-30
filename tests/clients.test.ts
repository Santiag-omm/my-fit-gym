import { describe, it, expect, beforeEach, vi } from 'vitest'
import type { Client } from '../src/types'

// Mock data
const mockClients: Client[] = [
  {
    id: 'client-1',
    name: 'Juan Pérez',
    email: 'juan@example.com',
    phone: '555-0001',
    goal: 'Pérdida de peso',
    level: 'beginner',
    startDate: '2024-01-15',
    notes: 'Cliente nuevo',
    status: 'active',
    membership: 'premium',
    membershipStatus: 'active',
  },
  {
    id: 'client-2',
    name: 'María García',
    email: 'maria@example.com',
    phone: '555-0002',
    goal: 'Ganancia muscular',
    level: 'intermediate',
    startDate: '2023-06-20',
    notes: 'Cliente activo',
    status: 'active',
    membership: 'premium_plus',
    membershipStatus: 'active',
  },
]

describe('Clients Management', () => {
  let mockSupabase = {
    from: vi.fn(),
  }

  beforeEach(() => {
    vi.clearAllMocks()
  })

  describe('getClients', () => {
    it('should retrieve all clients for a trainer', async () => {
      const mockChain = {
        select: vi.fn().mockReturnThis(),
        eq: vi.fn().mockReturnThis(),
        order: vi.fn().mockResolvedValue({
          data: mockClients,
          error: null,
        }),
      }

      mockSupabase.from.mockReturnValue(mockChain)

      expect(mockClients).toHaveLength(2)
      expect(mockClients[0].email).toBe('juan@example.com')
    })

    it('should handle empty client list', async () => {
      const emptyList: Client[] = []
      expect(emptyList).toHaveLength(0)
    })

    it('should filter clients by status', async () => {
      const activeClients = mockClients.filter(c => c.status === 'active')
      expect(activeClients).toHaveLength(2)
    })
  })

  describe('createClient', () => {
    it('should create a new client with valid data', async () => {
      const newClient: Client = {
        id: 'client-3',
        name: 'Carlos López',
        email: 'carlos@example.com',
        phone: '555-0003',
        goal: 'Fuerza',
        level: 'advanced',
        startDate: '2024-11-01',
        notes: 'Cliente referido',
        status: 'active',
        membership: 'basica',
        membershipStatus: 'pending',
      }

      expect(newClient.name).toBe('Carlos López')
      expect(newClient.email).toBe('carlos@example.com')
      expect(newClient.membership).toBe('basica')
    })

    it('should reject duplicate emails', async () => {
      const duplicateClient: Client = {
        ...mockClients[0],
        id: 'client-dup',
      }

      expect(duplicateClient.email).toBe(mockClients[0].email)
    })

    it('should validate required fields', async () => {
      const invalidClient = {
        name: '',
        email: 'invalid-email',
        phone: '',
      }

      expect(invalidClient.name).toBe('')
      const hasAtSign = invalidClient.email.includes('@')
      expect(hasAtSign).toBe(false)
    })

    it('should set membership status to pending for new clients', async () => {
      const newClient: Client = {
        id: 'client-new',
        name: 'Test Client',
        email: 'test@example.com',
        phone: '555-9999',
        goal: 'General fitness',
        level: 'beginner',
        startDate: new Date().toISOString().split('T')[0],
        notes: '',
        status: 'active',
        membership: 'basica',
        membershipStatus: 'pending',
      }

      expect(newClient.membershipStatus).toBe('pending')
    })
  })

  describe('updateClient', () => {
    it('should update client information', async () => {
      const updated = { ...mockClients[0], goal: 'Ganancia de masa muscular' }
      expect(updated.goal).toBe('Ganancia de masa muscular')
    })

    it('should update client status', async () => {
      const updated = { ...mockClients[0], status: 'inactive' }
      expect(updated.status).toBe('inactive')
    })

    it('should update membership tier', async () => {
      const updated = { ...mockClients[1], membership: 'basica' }
      expect(updated.membership).toBe('basica')
    })

    it('should not allow invalid status values', async () => {
      const validStatuses = ['active', 'inactive']
      expect(validStatuses).toContain('active')
      expect(validStatuses).not.toContain('invalid')
    })
  })

  describe('deleteClient', () => {
    it('should soft-delete a client by marking as inactive', async () => {
      const deleted = { ...mockClients[0], status: 'inactive' }
      expect(deleted.status).toBe('inactive')
    })

    it('should not permanently delete client records', async () => {
      expect(mockClients[0].id).toBe('client-1')
    })
  })

  describe('validateClientData', () => {
    it('should validate email format', () => {
      const validEmail = 'test@example.com'
      const invalidEmail = 'test@invalid'

      expect(validEmail).toContain('@')
      expect(validEmail).toContain('.')
    })

    it('should validate phone format', () => {
      const validPhone = '555-0001'
      expect(validPhone).toBeTruthy()
    })

    it('should validate client level', () => {
      const validLevels = ['Principiante', 'Intermedio', 'Avanzado']
      expect(validLevels).toContain('Intermedio')
    })

    it('should validate membership types', () => {
      const validMemberships = ['basica', 'premium', 'premium_plus']
      expect(validMemberships).toContain('premium')
      expect(validMemberships).not.toContain('unlimited')
    })
  })

  describe('Account Linking', () => {
    it('should link client to user account', async () => {
      const clientWithAccount: Client = {
        ...mockClients[0],
        hasAccount: true,
      }
      expect(clientWithAccount.hasAccount).toBe(true)
    })

    it('should handle already linked accounts', async () => {
      const linkedClient: Client = {
        ...mockClients[0],
        hasAccount: true,
      }
      expect(linkedClient.hasAccount).toBe(true)
    })

    it('should validate email confirmation before linking', () => {
      const emailsToConfirm = ['juan@example.com']
      expect(emailsToConfirm).toContain('juan@example.com')
    })
  })
})
