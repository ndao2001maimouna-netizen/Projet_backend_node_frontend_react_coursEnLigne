import { z } from 'zod'
import { COURS_STATUS } from './course.model.js'
import{COURS_CATEGORIE} from './course.model.js'
import { COURSE_LIVE_ACCESS_MODES } from './course-live-session.model.js'
export const courseIdParamsSchema = z.object({
  id: z.string().uuid(),
})

export const courseLiveRequestParamsSchema = courseIdParamsSchema.extend({
  requestId: z.string().uuid(),
})

export const startCourseLiveSchema = z.object({
  accessMode: z.enum(COURSE_LIVE_ACCESS_MODES).default('enrolled'),
})

const inviteCodeSchema = z.string().regex(/^[A-Za-z0-9_-]{43}$/)

export const resolveCourseLiveInviteSchema = z.object({
  inviteCode: inviteCodeSchema,
})

export const courseLiveGuestSchema = z.object({
  inviteCode: inviteCodeSchema,
  displayName: z.string().trim().min(2).max(80),
})

export const courseLiveAccessRequestCredentialsSchema = z.object({
  requestId: z.string().uuid(),
  requestSecret: inviteCodeSchema,
})

export const decideCourseLiveAccessRequestSchema = z.object({
  decision: z.enum(['approve', 'reject']),
})

export const listCoursesSchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  per_page: z.coerce.number().int().min(1).max(50).default(2),
  status: z.enum(COURS_STATUS).optional(),
  categorie:z.enum(COURS_CATEGORIE).optional(),
  niveau: z.string().trim().min(1).optional(),
  search: z.string().trim().max(100).optional(),
})

export const publicCourseCatalogSchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  per_page: z.coerce.number().int().min(1).max(50).default(50),
  categorie: z.enum(COURS_CATEGORIE).optional(),
  niveau: z.string().trim().min(1).optional(),
  search: z.string().trim().max(100).optional(),
})

export const createCourseSchema = z.object({  
  title: z.string().trim().min(2).max(180),
  description: z.string().trim().min(1),
  niveau: z.string().trim().min(2),
  status: z.enum(COURS_STATUS).optional(),
  categorie:z.enum(COURS_CATEGORIE).optional(),

})

export const updateCourseSchema = createCourseSchema.partial()
  .refine((data) => Object.keys(data).length > 0, {
    message: 'Au moins un champ doit être fourni.',
  })
