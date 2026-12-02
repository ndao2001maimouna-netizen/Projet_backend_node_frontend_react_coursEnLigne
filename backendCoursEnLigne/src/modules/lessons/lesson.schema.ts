import { z } from 'zod'

export const lessonIdParamsSchema = z.object({
  id: z.string().uuid(),
})

export const moduleIdParamsSchema = z.object({
  moduleId: z.string().uuid(),
})  

export const createLessonSchema = z.object({
  title: z.string().trim().min(2).max(180),
  content: z.string().trim().nullable().optional(),
  position: z.number().int().nonnegative().optional(),
})

export const updateLessonSchema = createLessonSchema
  .partial()
  .refine((data) => Object.keys(data).length > 0, {
    message: 'Au moins un champ doit être fourni.',
  })