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
import {
  validateBody,
  validateParams,
  validateQuery,
} from '../../middlewares/validate.js'
import { asyncHandler } from '../../shared/async-handler.js'
import { CourseController } from './course.controller.js'
import { CourseLiveController } from './course-live.controller.js'
import {
  courseIdParamsSchema,
  courseLiveAccessRequestCredentialsSchema,
  courseLiveGuestSchema,
  courseLiveRequestParamsSchema,
  createCourseSchema,
  decideCourseLiveAccessRequestSchema,
  listCoursesSchema,
  publicCourseCatalogSchema,
  resolveCourseLiveInviteSchema,
  startCourseLiveSchema,
  updateCourseSchema,
} from './course.schema.js'

export const courseRouter = Router()

courseRouter.get(
  '/catalog',
  validateQuery(publicCourseCatalogSchema),
  asyncHandler(CourseController.catalog),
)
courseRouter.get(
  '/:id/plan',
  validateParams(courseIdParamsSchema),
  asyncHandler(CourseController.plan),
)

courseRouter.post(
  '/:id/live/invite/resolve',
  validateParams(courseIdParamsSchema),
  validateBody(resolveCourseLiveInviteSchema),
  asyncHandler(CourseLiveController.resolveInvite),
)
courseRouter.post(
  '/:id/live/invite/join',
  validateParams(courseIdParamsSchema),
  validateBody(courseLiveGuestSchema),
  asyncHandler(CourseLiveController.joinByInvite),
)
courseRouter.post(
  '/:id/live/invite/request',
  validateParams(courseIdParamsSchema),
  validateBody(courseLiveGuestSchema),
  asyncHandler(CourseLiveController.requestInviteAccess),
)
courseRouter.post(
  '/:id/live/invite/request-status',
  validateParams(courseIdParamsSchema),
  validateBody(courseLiveAccessRequestCredentialsSchema),
  asyncHandler(CourseLiveController.accessRequestStatus),
)
courseRouter.post(
  '/:id/live/invite/request-join',
  validateParams(courseIdParamsSchema),
  validateBody(courseLiveAccessRequestCredentialsSchema),
  asyncHandler(CourseLiveController.joinApprovedRequest),
)

courseRouter.use(authenticate, requireVerifiedEmail)

courseRouter.get(
  '/',
  validateQuery(listCoursesSchema),
  asyncHandler(CourseController.index),
)
courseRouter.get(
  '/:id/learning',
  validateParams(courseIdParamsSchema),
  restrictTeacherCourseAccess(async (request) => getStringRouteParam(request, 'id')),
  requireEnrollmentForCourseAccess(async (request) => getStringRouteParam(request, 'id')),
  asyncHandler(CourseController.learning),
)
courseRouter.get(
  '/:id/details',
  authorize('admin', 'teacher'),
  validateParams(courseIdParamsSchema),
  asyncHandler(CourseController.details),
)
courseRouter.get(
  '/:id/live',
  validateParams(courseIdParamsSchema),
  asyncHandler(CourseLiveController.status),
)
courseRouter.post(
  '/:id/live/start',
  validateParams(courseIdParamsSchema),
  validateBody(startCourseLiveSchema),
  asyncHandler(CourseLiveController.start),
)
courseRouter.post(
  '/:id/live/invite/rotate',
  validateParams(courseIdParamsSchema),
  asyncHandler(CourseLiveController.rotateInvite),
)
courseRouter.get(
  '/:id/live/requests',
  authorize('admin', 'teacher'),
  validateParams(courseIdParamsSchema),
  asyncHandler(CourseLiveController.listAccessRequests),
)
courseRouter.patch(
  '/:id/live/requests/:requestId',
  authorize('admin', 'teacher'),
  validateParams(courseLiveRequestParamsSchema),
  validateBody(decideCourseLiveAccessRequestSchema),
  asyncHandler(CourseLiveController.decideAccessRequest),
)
courseRouter.post(
  '/:id/live/token',
  validateParams(courseIdParamsSchema),
  asyncHandler(CourseLiveController.join),
)
courseRouter.delete(
  '/:id/live',
  validateParams(courseIdParamsSchema),
  asyncHandler(CourseLiveController.stop),
)
courseRouter.post(
  '/',
  authorize('admin', 'teacher'),
  validateBody(createCourseSchema),
  asyncHandler(CourseController.create),
)
courseRouter.get(
  '/:id',
  validateParams(courseIdParamsSchema),
  asyncHandler(CourseController.show),
)
courseRouter.patch(
  '/:id',
  authorize('admin', 'teacher'),
  validateParams(courseIdParamsSchema),
  validateBody(updateCourseSchema),
  asyncHandler(CourseController.update),
)
courseRouter.delete(
  '/:id',
  authorize('admin', 'teacher'),
  validateParams(courseIdParamsSchema),
  asyncHandler(CourseController.destroy),
)
courseRouter.post(
  '/:id/publish',
  authorize('admin', 'teacher'),
  validateParams(courseIdParamsSchema),
  asyncHandler(CourseController.publish),
)

courseRouter.get(
  '/test/courses',
  validateQuery(listCoursesSchema),
  asyncHandler(CourseController.index),
)