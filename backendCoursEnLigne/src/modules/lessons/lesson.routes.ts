import { Router } from 'express'
import {
  authenticate,
  authorize,
  requireVerifiedEmail,
} from '../../middlewares/authenticate.js'
import {
  requireEnrollmentForCourseAccess,
  getStringRouteParam,
  restrictTeacherCourseAccess,
} from '../../middlewares/teacher-course-access.js'
import { validateBody, validateParams } from '../../middlewares/validate.js'
import { asyncHandler } from '../../shared/async-handler.js'
import { LessonController } from './lesson.controller.js'
import { Lesson } from './lesson.model.js'
import { Module } from '../ modules/ module.model.js'
import {
  createLessonSchema,
  lessonIdParamsSchema,
  moduleIdParamsSchema,
  updateLessonSchema,
} from './lesson.schema.js'

const requireModuleOwnership = restrictTeacherCourseAccess(async (request) => {
  const moduleId = getStringRouteParam(request, 'moduleId')
  if (!moduleId) return null

  const module = await Module.findByPk(moduleId, { attributes: ['courseId'] })
  return module?.courseId ?? null
})
const requireLessonOwnership = restrictTeacherCourseAccess(async (request) => {
  const lessonId = getStringRouteParam(request, 'id')
  if (!lessonId) return null

  const lesson = await Lesson.findByPk(lessonId, { attributes: ['moduleId'] })
  if (!lesson) return null

  const module = await Module.findByPk(lesson.moduleId, { attributes: ['courseId'] })
  return module?.courseId ?? null
})
const requireModuleEnrollment = requireEnrollmentForCourseAccess(async (request) => {
  const moduleId = getStringRouteParam(request, 'moduleId')
  if (!moduleId) return null

  const module = await Module.findByPk(moduleId, { attributes: ['courseId'] })
  return module?.courseId ?? null
})
const requireLessonEnrollment = requireEnrollmentForCourseAccess(async (request) => {
  const lessonId = getStringRouteParam(request, 'id')
  if (!lessonId) return null

  const lesson = await Lesson.findByPk(lessonId, { attributes: ['moduleId'] })
  if (!lesson) return null

  const module = await Module.findByPk(lesson.moduleId, { attributes: ['courseId'] })
  return module?.courseId ?? null
})

export const lessonRouter = Router({ mergeParams: true })

lessonRouter.use(authenticate, requireVerifiedEmail)

lessonRouter.get(
  '/',
  validateParams(moduleIdParamsSchema),
  requireModuleOwnership,
  requireModuleEnrollment,
  asyncHandler(LessonController.index),
)
lessonRouter.post(
  '/',
  authorize('admin', 'teacher'),
  validateParams(moduleIdParamsSchema),
  requireModuleOwnership,
  validateBody(createLessonSchema),
  asyncHandler(LessonController.create),
)
lessonRouter.get(
  '/:id',
  validateParams(lessonIdParamsSchema),
  requireLessonOwnership,
  requireLessonEnrollment,
  asyncHandler(LessonController.show),
)
lessonRouter.patch(
  '/:id',
  authorize('admin', 'teacher'),
  validateParams(lessonIdParamsSchema),
  requireLessonOwnership,
  validateBody(updateLessonSchema),
  asyncHandler(LessonController.update),
)
lessonRouter.delete(
  '/:id',
  authorize('admin', 'teacher'),
  validateParams(lessonIdParamsSchema),
  requireLessonOwnership,
  asyncHandler(LessonController.destroy),
)