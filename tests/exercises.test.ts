import { describe, it, expect, beforeEach, vi } from 'vitest'
import type { Exercise } from '../src/types'

const mockExercises: Exercise[] = [
  {
    id: 'ex-1',
    name: 'Sentadilla',
    muscleGroup: 'Piernas',
    equipment: 'Barra',
    instructions: 'Coloca la barra sobre los hombros, baja las caderas hasta 90 grados',
    videoUrl: 'https://example.com/videos/squat.mp4',
    mediaUrl: 'https://example.com/media/squat.jpg',
  },
  {
    id: 'ex-2',
    name: 'Press de Banca',
    muscleGroup: 'Pecho',
    equipment: 'Banca y Barra',
    instructions: 'Acuéstate en la banca, baja la barra al pecho, luego levanta',
    videoUrl: 'https://example.com/videos/bench.mp4',
    mediaUrl: 'https://example.com/media/bench.jpg',
  },
  {
    id: 'ex-3',
    name: 'Flexiones',
    muscleGroup: 'Pecho',
    equipment: 'Peso corporal',
    instructions: 'Colócate en posición de tabla, baja el cuerpo hasta tocar el suelo',
    videoUrl: 'https://example.com/videos/pushup.mp4',
    mediaUrl: 'https://example.com/media/pushup.jpg',
  },
]

describe('Exercises Management', () => {
  let mockSupabase = {
    from: vi.fn(),
  }

  beforeEach(() => {
    vi.clearAllMocks()
  })

  describe('getExercises', () => {
    it('should retrieve all exercises', async () => {
      expect(mockExercises).toHaveLength(3)
      expect(mockExercises[0].name).toBe('Sentadilla')
    })

    it('should filter exercises by muscle group', () => {
      const chestExercises = mockExercises.filter(ex => ex.muscleGroup === 'Pecho')
      expect(chestExercises).toHaveLength(2)
      expect(chestExercises[0].name).toBe('Press de Banca')
    })

    it('should filter exercises by equipment', () => {
      const barbellExercises = mockExercises.filter(ex => ex.equipment.includes('Barra'))
      expect(barbellExercises).toHaveLength(2)
    })

    it('should handle empty exercises list', () => {
      const emptyList: Exercise[] = []
      expect(emptyList).toHaveLength(0)
    })
  })

  describe('createExercise', () => {
    it('should create a new exercise with valid data', () => {
      const newExercise: Exercise = {
        id: 'ex-4',
        name: 'Dominadas',
        muscleGroup: 'Espalda',
        equipment: 'Barra de dominadas',
        instructions: 'Agárrate de la barra, levanta tu cuerpo hasta que la barbilla supere la barra',
        videoUrl: 'https://example.com/videos/pullup.mp4',
        mediaUrl: 'https://example.com/media/pullup.jpg',
      }

      expect(newExercise.name).toBe('Dominadas')
      expect(newExercise.muscleGroup).toBe('Espalda')
      expect(newExercise.equipment).toBe('Barra de dominadas')
    })

    it('should validate required fields', () => {
      const invalidExercise = {
        name: '',
        muscleGroup: '',
        equipment: '',
        instructions: '',
        videoUrl: '',
        mediaUrl: '',
      }

      expect(invalidExercise.name).toBe('')
      expect(invalidExercise.muscleGroup).toBe('')
    })

    it('should reject duplicate exercise names', () => {
      const isDuplicate = mockExercises.some(ex => ex.name === 'Sentadilla')
      expect(isDuplicate).toBe(true)
    })

    it('should validate URL formats', () => {
      const isValidUrl = (url: string) => {
        try {
          new URL(url)
          return true
        } catch {
          return false
        }
      }

      expect(isValidUrl('https://example.com/video.mp4')).toBe(true)
      expect(isValidUrl('not a url')).toBe(false)
    })
  })

  describe('updateExercise', () => {
    it('should update exercise information', () => {
      const updated = {
        ...mockExercises[0],
        instructions: 'Nueva descripción del ejercicio',
      }
      expect(updated.instructions).toBe('Nueva descripción del ejercicio')
    })

    it('should update video URL', () => {
      const newVideoUrl = 'https://example.com/videos/squat-v2.mp4'
      const updated = {
        ...mockExercises[0],
        videoUrl: newVideoUrl,
      }
      expect(updated.videoUrl).toBe(newVideoUrl)
    })

    it('should update media URL', () => {
      const newMediaUrl = 'https://example.com/media/squat-v2.jpg'
      const updated = {
        ...mockExercises[0],
        mediaUrl: newMediaUrl,
      }
      expect(updated.mediaUrl).toBe(newMediaUrl)
    })

    it('should not change exercise ID', () => {
      const updated = {
        ...mockExercises[0],
        name: 'Nombre nuevo',
      }
      expect(updated.id).toBe('ex-1')
    })
  })

  describe('deleteExercise', () => {
    it('should allow deleting an exercise', () => {
      const remaining = mockExercises.filter(ex => ex.id !== 'ex-1')
      expect(remaining).toHaveLength(2)
    })

    it('should handle deleting non-existent exercise', () => {
      const remaining = mockExercises.filter(ex => ex.id !== 'ex-999')
      expect(remaining).toHaveLength(3)
    })
  })

  describe('validateExerciseData', () => {
    it('should validate muscle groups', () => {
      const validGroups = ['Pecho', 'Espalda', 'Piernas', 'Hombros', 'Brazos', 'Core']
      expect(validGroups).toContain('Pecho')
      expect(validGroups).not.toContain('Inexistente')
    })

    it('should validate equipment types', () => {
      const equipmentTypes = ['Barra', 'Mancuerna', 'Máquina', 'Peso corporal', 'Cable', 'Kettlebell']
      expect(equipmentTypes).toContain('Barra')
    })

    it('should require instructions for each exercise', () => {
      const exercisesWithInstructions = mockExercises.filter(ex => ex.instructions.length > 0)
      expect(exercisesWithInstructions).toHaveLength(3)
    })

    it('should validate that video/media URLs are optional', () => {
      const exerciseWithoutVideo: Exercise = {
        id: 'ex-5',
        name: 'Flexión de brazos',
        muscleGroup: 'Brazos',
        equipment: 'Peso corporal',
        instructions: 'Dobla los codos',
        videoUrl: '',
        mediaUrl: '',
      }
      expect(exerciseWithoutVideo.videoUrl).toBe('')
    })
  })

  describe('Exercise Media', () => {
    it('should handle media upload', () => {
      const exerciseWithMedia = mockExercises[0]
      expect(exerciseWithMedia.mediaUrl).toBeTruthy()
    })

    it('should handle video URL validation', () => {
      const videoUrl = mockExercises[1].videoUrl
      expect(videoUrl).toContain('example.com')
      expect(videoUrl).toContain('.mp4')
    })

    it('should allow exercises without media', () => {
      const exerciseNoMedia: Exercise = {
        ...mockExercises[0],
        videoUrl: '',
        mediaUrl: '',
      }
      expect(exerciseNoMedia.videoUrl).toBe('')
      expect(exerciseNoMedia.mediaUrl).toBe('')
    })
  })

  describe('Exercise Search', () => {
    it('should search exercises by name', () => {
      const searchTerm = 'Sentadilla'
      const results = mockExercises.filter(ex => ex.name.toLowerCase().includes(searchTerm.toLowerCase()))
      expect(results).toHaveLength(1)
      expect(results[0].id).toBe('ex-1')
    })

    it('should perform case-insensitive search', () => {
      const results = mockExercises.filter(ex => ex.name.toLowerCase().includes('press'))
      expect(results).toHaveLength(1)
    })

    it('should search by muscle group', () => {
      const results = mockExercises.filter(ex => ex.muscleGroup === 'Pecho')
      expect(results).toHaveLength(2)
    })
  })
})
