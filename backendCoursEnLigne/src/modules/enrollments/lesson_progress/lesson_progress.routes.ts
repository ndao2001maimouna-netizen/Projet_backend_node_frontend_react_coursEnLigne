import { Router } from 'express'
import { authenticate, requireVerifiedEmail } from '../../../middlewares/authenticate.js'
import { validateBody, validateParams, validateQuery } from '../../../middlewares/validate.js'
import { asyncHandler } from '../../../shared/async-handler.js'
import { LessonProgressController } from './lesson_progress.controller.js'
import {
  lessonProgressIdParamsSchema,
  listLessonProgressSchema,
  updateLessonProgressSchema,
  upsertLessonProgressSchema,
} from './lesson_progress.schema.js'

export const lessonProgressRouter = Router()

lessonProgressRouter.use(authenticate, requireVerifiedEmail)
lessonProgressRouter.get(
  '/',
  validateQuery(listLessonProgressSchema),
  asyncHandler(LessonProgressController.index),
)
lessonProgressRouter.post(
  '/',
  validateBody(upsertLessonProgressSchema),
  asyncHandler(LessonProgressController.upsert),
)
lessonProgressRouter.put(
  '/',
  validateBody(upsertLessonProgressSchema),
  asyncHandler(LessonProgressController.upsert),
)
lessonProgressRouter.get(
  '/:id',
  validateParams(lessonProgressIdParamsSchema),
  asyncHandler(LessonProgressController.show),
)
lessonProgressRouter.patch(
  '/:id',
  validateParams(lessonProgressIdParamsSchema),
  validateBody(updateLessonProgressSchema),
  asyncHandler(LessonProgressController.update),
)
lessonProgressRouter.delete(
  '/:id',
  validateParams(lessonProgressIdParamsSchema),
  asyncHandler(LessonProgressController.destroy),
)