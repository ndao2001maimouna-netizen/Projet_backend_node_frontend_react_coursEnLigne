import { z } from 'zod'
import { LESSON_PROGRESS_STATUS } from './lesson_progress.model.js'

export const lessonProgressIdParamsSchema = z.object({
  id: z.string().uuid(),
})

export const listLessonProgressSchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  per_page: z.coerce.number().int().min(1).max(100).default(20),
  enrollmentId: z.string().uuid().optional(),
  lessonId: z.string().uuid().optional(),
  status: z.enum(LESSON_PROGRESS_STATUS).optional(),
})

export const upsertLessonProgressSchema = z.object({
  enrollmentId: z.string().uuid(),
  lessonId: z.string().uuid(),
  status: z.enum(LESSON_PROGRESS_STATUS).optional(),
  progressPercent: z.number().int().min(0).max(100).optional(),
})

export const updateLessonProgressSchema = z
  .object({
    status: z.enum(LESSON_PROGRESS_STATUS).optional(),
    progressPercent: z.number().int().min(0).max(100).optional(),
  })
  .refine((data) => Object.keys(data).length > 0, {
    message: 'Au moins un champ doit être fourni.',
  })