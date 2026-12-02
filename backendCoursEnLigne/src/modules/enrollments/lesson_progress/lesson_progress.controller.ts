import type { Request, Response } from 'express'
import { sendSuccess } from '../../../shared/api-response.js'
import { LessonProgressService } from './lesson_progress.service.js'

const service = new LessonProgressService()

export const LessonProgressController = {
  async index(request: Request, response: Response) {
    const query = request.validated?.query as {
      page: number
      per_page: number
      enrollmentId?: string
      lessonId?: string
      status?: 'not_started' | 'in_progress' | 'completed'
    }
    const result = await service.list(request.auth!.userId, request.auth!.role, {
      page: query.page,
      perPage: query.per_page,
      ...(query.enrollmentId ? { enrollmentId: query.enrollmentId } : {}),
      ...(query.lessonId ? { lessonId: query.lessonId } : {}),
      ...(query.status ? { status: query.status } : {}),
    })
    return sendSuccess(response, result.progress, 200, result.pagination)
  },

  async upsert(request: Request, response: Response) {
    const body = request.validated?.body as {
      enrollmentId: string
      lessonId: string
      status?: 'not_started' | 'in_progress' | 'completed'
      progressPercent?: number
    }
    return sendSuccess(
      response,
      await service.upsert(request.auth!.userId, request.auth!.role, body),
      200,
    )
  },

  async show(request: Request, response: Response) {
    const { id } = request.validated?.params as { id: string }
    return sendSuccess(
      response,
      await service.show(id, request.auth!.userId, request.auth!.role),
    )
  },

  async update(request: Request, response: Response) {
    const { id } = request.validated?.params as { id: string }
    const body = request.validated?.body as {
      status?: 'not_started' | 'in_progress' | 'completed'
      progressPercent?: number
    }
    return sendSuccess(
      response,
      await service.update(id, request.auth!.userId, request.auth!.role, body),
    )
  },

  async destroy(request: Request, response: Response) {
    const { id } = request.validated?.params as { id: string }
    return sendSuccess(
      response,
      await service.delete(id, request.auth!.userId, request.auth!.role),
    )
  },
}