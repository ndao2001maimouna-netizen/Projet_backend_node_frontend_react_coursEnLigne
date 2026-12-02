import type { Request, RequestHandler } from 'express'
import { Op } from 'sequelize'
import { Course } from '../modules/courses/course.model.js'
import { Enrollment } from '../modules/enrollments/enrollment.model.js'
import { ForbiddenError, NotFoundError } from '../shared/errors.js'

type CourseIdResolver = (request: Request) => Promise<string | null>

export function getStringRouteParam(request: Request, name: string): string | null {
  const value = request.params[name]
  return typeof value === 'string' ? value : null
}

export function requireEnrollmentForCourseAccess(
  resolveCourseId: CourseIdResolver,
): RequestHandler {
  return (request, _response, next) => {
    if (request.auth?.role !== 'learner') return next()

    void resolveCourseId(request)
      .then(async (courseId) => {
        if (!courseId) return next()

        const enrollment = await Enrollment.findOne({
          where: {
            userId: request.auth!.userId,
            courseId,
            status: { [Op.in]: ['active', 'completed'] },
          },
          attributes: ['id'],
        })
        if (!enrollment) {
          return next(
            new ForbiddenError(
              'Le professeur doit accepter votre demande avant l’accès au contenu du cours.',
            ),
          )
        }
        return next()
      })
      .catch(next)
  }
}

export function restrictTeacherCourseAccess(
  resolveCourseId: CourseIdResolver,
): RequestHandler {
  return (request, _response, next) => {
    if (request.auth?.role !== 'teacher') return next()

    void resolveCourseId(request)
      .then(async (courseId) => {
        if (!courseId) return next()

        const course = await Course.findOne({
          where: { id: courseId, teacherId: request.auth!.userId },
          attributes: ['id'],
        })
        if (!course) return next(new NotFoundError('Cours introuvable.'))
        return next()
      })
      .catch(next)
  }
}
