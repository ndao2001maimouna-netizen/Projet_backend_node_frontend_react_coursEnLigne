import express, { type ErrorRequestHandler, type RequestHandler } from 'express'
import request from 'supertest'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { Enrollment } from '../modules/enrollments/enrollment.model.js'
import { AppError } from '../shared/errors.js'
import { getStringRouteParam, requireEnrollmentForCourseAccess } from './teacher-course-access.js'

const attachLearner: RequestHandler = (req, _res, next) => {
  req.auth = {
    userId: 'learner-id',
    email: 'learner@example.test',
    role: 'learner',
    sessionId: 'session-id',
    emailVerifiedAt: new Date(),
  }
  next()
}

function createTestApp() {
  const app = express()
  app.get(
    '/courses/:courseId',
    attachLearner,
    requireEnrollmentForCourseAccess(async (req) => getStringRouteParam(req, 'courseId')),
    (_req, res) => res.sendStatus(204),
  )

  const errorHandler: ErrorRequestHandler = (error, _req, res, _next) => {
    if (error instanceof AppError) {
      res.status(error.status).json({ code: error.code, message: error.message })
      return
    }
    res.sendStatus(500)
  }
  app.use(errorHandler)
  return app
}

afterEach(() => {
  vi.restoreAllMocks()
})

describe('requireEnrollmentForCourseAccess', () => {
  it('refuse l’accès au contenu tant que la demande du professeur n’est pas acceptée', async () => {
    const findEnrollment = vi.spyOn(Enrollment, 'findOne').mockResolvedValue(null)

    const response = await request(createTestApp()).get('/courses/course-id').expect(403)

    expect(response.body).toMatchObject({
      code: 'FORBIDDEN',
      message: 'Le professeur doit accepter votre demande avant l’accès au contenu du cours.',
    })
    expect(findEnrollment).toHaveBeenCalledOnce()
  })
})
