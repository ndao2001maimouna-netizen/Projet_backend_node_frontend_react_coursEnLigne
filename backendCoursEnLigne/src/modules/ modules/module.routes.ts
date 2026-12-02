import { Router } from 'express'
import { z } from 'zod'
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
import { Module } from './ module.model.js'
import { ModuleController } from './module.controller.js'
import {
  createModuleSchema,
  moduleIdParamsSchema,
  updateModuleSchema,
} from './module.schema.js'

const courseIdParamsSchema = z.object({
  courseId: z.string().uuid(),
})

const requireCourseOwnership = restrictTeacherCourseAccess(async (request) =>
  getStringRouteParam(request, 'courseId'),
)
const requireModuleOwnership = restrictTeacherCourseAccess(async (request) => {
  const moduleId = getStringRouteParam(request, 'id')
  if (!moduleId) return null

  const module = await Module.findByPk(moduleId, { attributes: ['courseId'] })
  return module?.courseId ?? null
})
const requireCourseEnrollment = requireEnrollmentForCourseAccess(async (request) =>
  getStringRouteParam(request, 'courseId'),
)
const requireModuleEnrollment = requireEnrollmentForCourseAccess(async (request) => {
  const moduleId = getStringRouteParam(request, 'id')
  if (!moduleId) return null

  const module = await Module.findByPk(moduleId, { attributes: ['courseId'] })
  return module?.courseId ?? null
})

export const moduleRouter = Router({ mergeParams: true })

moduleRouter.use(authenticate, requireVerifiedEmail)

moduleRouter.get(
  '/',
  validateParams(courseIdParamsSchema),
  requireCourseOwnership,
  requireCourseEnrollment,
  asyncHandler(ModuleController.index),
)
moduleRouter.post(
  '/',
  authorize('admin', 'teacher'),
  validateParams(courseIdParamsSchema),
  requireCourseOwnership,
  validateBody(createModuleSchema),
  asyncHandler(ModuleController.create),
)
moduleRouter.get(
  '/:id',
  validateParams(moduleIdParamsSchema),
  requireModuleOwnership,
  requireModuleEnrollment,
  asyncHandler(ModuleController.show),
)
moduleRouter.patch(
  '/:id',
  authorize('admin', 'teacher'),
  validateParams(moduleIdParamsSchema),
  requireModuleOwnership,
  validateBody(updateModuleSchema),
  asyncHandler(ModuleController.update),
)
moduleRouter.delete(
  '/:id',
  authorize('admin', 'teacher'),
  validateParams(moduleIdParamsSchema),
  requireModuleOwnership,
  asyncHandler(ModuleController.destroy),
)