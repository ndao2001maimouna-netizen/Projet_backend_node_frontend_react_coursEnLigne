import { z } from 'zod'
import { ENROLLMENT_STATUS } from './enrollment.model.js'

export const enrollmentIdParamsSchema = z.object({
    id:z.string().uuid()
})

export const courseIdParamsSchema = z.object({
  courseId: z.string().uuid(),
})
export const userIdParamsSchema = z.object({
  userId: z.string().uuid(),
})

export const listEnrollmentSchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  per_page: z.coerce.number().int().min(1).max(100).default(3),
  status: z.enum(ENROLLMENT_STATUS).optional(),
})

export const createEnrollmentSchema = z.object({
  courseId: z.string().uuid(),
})

export const updateEnrollmentSchema = z.object({ 
  status: z.enum(ENROLLMENT_STATUS),
})