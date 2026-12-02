import { beforeEach, describe, expect, it, vi } from 'vitest'
import { Course } from '../courses/course.model.js'
import { Enrollment } from './enrollment.model.js'
import { EnrollmentService } from './enrollment.service.js'

const existingStatuses = ['pending', 'active', 'completed', 'cancelled'] as const

describe('EnrollmentService.create', () => {
  beforeEach(() => {
    vi.restoreAllMocks()
  })

  it.each(existingStatuses)(
    'refuse une deuxième inscription lorsque la précédente est %s',
    async (status) => {
      const existingEnrollment = Object.assign(Object.create(Enrollment.prototype), {
        id: 'enrollment-id',
        userId: 'learner-id',
        courseId: 'course-id',
        status,
      }) as Enrollment
      const enrollments = {
        create: vi.fn(),
        findById: vi.fn(),
        findByUserAndCourse: vi.fn().mockResolvedValue(existingEnrollment),
        list: vi.fn(),
        update: vi.fn(),
      }
      const courses = {
        findById: vi.fn().mockResolvedValue({ status: 'publier' } as Course),
      }
      const service = new EnrollmentService(enrollments, courses)

      await expect(service.create('learner-id', 'learner', 'course-id')).rejects.toMatchObject({
        status: 409,
        message: expect.stringContaining('Une seule est autorisée'),
      })
      expect(enrollments.create).not.toHaveBeenCalled()
    },
  )
})
