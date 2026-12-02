import { Router } from 'express'
import { authenticate, requireVerifiedEmail } from '../../middlewares/authenticate.js'
import { validateBody, validateParams, validateQuery } from '../../middlewares/validate.js'
import { asyncHandler } from '../../shared/async-handler.js'
import { EnrollmentController } from './enrollment.controller.js'
import {
  createEnrollmentSchema,
  enrollmentIdParamsSchema,
  listEnrollmentSchema,
  updateEnrollmentSchema,
} from './enrollment.schama.js'

export const enrollmentRouter = Router()

enrollmentRouter.use(authenticate, requireVerifiedEmail)
enrollmentRouter.get(
  '/',
  validateQuery(listEnrollmentSchema),
  asyncHandler(EnrollmentController.index),
)
enrollmentRouter.post(
  '/',
  authenticate,
  validateBody(createEnrollmentSchema),
  asyncHandler(EnrollmentController.create),
)
enrollmentRouter.get(
  '/:id',
  validateParams(enrollmentIdParamsSchema),
  asyncHandler(EnrollmentController.show),
)
enrollmentRouter.patch(
  '/:id',
  validateParams(enrollmentIdParamsSchema),
  validateBody(updateEnrollmentSchema),
  asyncHandler(EnrollmentController.update),
)
