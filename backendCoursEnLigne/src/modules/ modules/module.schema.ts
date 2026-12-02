import { z } from 'zod'

export const moduleIdParamsSchema = z.object({
  id: z.string().uuid(),
})

export const courseIdParamsSchema = z.object({
  courseId: z.string().uuid(),
})

export const createModuleSchema = z.object({
  title: z.string().trim().min(2).max(180),
  description: z.string().trim().nullable().optional(),
  position: z.number().int().nonnegative().optional(),
})

export const updateModuleSchema = createModuleSchema
  .partial()
  .refine((data) => Object.keys(data).length > 0, {
    message: 'Au moins un champ doit être fourni.',
  })