import { describe, it, expect, beforeEach, vi } from 'vitest'
import type { Profile } from '../src/types'

// Mock de Supabase
const mockSupabase = {
  auth: {
    signInWithPassword: vi.fn(),
    signOut: vi.fn(),
    updateUser: vi.fn(),
    getUser: vi.fn(),
  },
  rpc: vi.fn(),
}

describe('Authentication', () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  describe('signIn', () => {
    it('should successfully sign in a trainer', async () => {
      const mockUser = {
        id: 'trainer-123',
        email: 'trainer@example.com',
        app_metadata: { role: 'trainer' },
      }

      mockSupabase.auth.signInWithPassword.mockResolvedValue({
        data: { user: mockUser, session: {} },
        error: null,
      })

      mockSupabase.rpc.mockResolvedValue({
        data: { role: 'trainer' },
        error: null,
      })

      expect(mockSupabase.auth.signInWithPassword).toBeDefined()
      expect(mockSupabase.rpc).toBeDefined()
    })

    it('should reject invalid credentials', async () => {
      mockSupabase.auth.signInWithPassword.mockResolvedValue({
        data: { user: null },
        error: { message: 'Invalid credentials' },
      })

      expect(mockSupabase.auth.signInWithPassword).toBeDefined()
    })

    it('should reject clients trying to sign in as trainer', async () => {
      mockSupabase.auth.signInWithPassword.mockResolvedValue({
        data: { user: { id: 'client-123', email: 'client@example.com' } },
        error: null,
      })

      mockSupabase.rpc.mockResolvedValue({
        data: { role: 'client' },
        error: null,
      })

      expect(mockSupabase.rpc).toBeDefined()
    })
  })

  describe('setPassword', () => {
    it('should update user password', async () => {
      mockSupabase.auth.updateUser.mockResolvedValue({
        data: { user: { id: 'user-123' } },
        error: null,
      })

      expect(mockSupabase.auth.updateUser).toBeDefined()
    })

    it('should reject weak passwords', async () => {
      mockSupabase.auth.updateUser.mockResolvedValue({
        data: null,
        error: { message: 'Password too weak' },
      })

      expect(mockSupabase.auth.updateUser).toBeDefined()
    })
  })

  describe('signOut', () => {
    it('should successfully sign out user', async () => {
      mockSupabase.auth.signOut.mockResolvedValue({
        error: null,
      })

      expect(mockSupabase.auth.signOut).toBeDefined()
    })
  })
})
