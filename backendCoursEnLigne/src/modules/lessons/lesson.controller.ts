import type { Request, Response } from 'express'
import { sendSuccess } from '../../shared/api-response.js'
import type { CreateLessonRecord, UpdateLessonRecord } from './lesson.repository.js'
import { LessonService } from './lesson.service.js'

const service = new LessonService()

export const LessonController = {
  async index(request: Request, response: Response) {
    const { moduleId } = request.validated?.params as { moduleId: string }
    return sendSuccess(response, await service.listByModule(moduleId))
  },

  async create(request: Request, response: Response) {
    const { moduleId } = request.validated?.params as { moduleId: string }
    const input = request.validated?.body as Omit<CreateLessonRecord, 'moduleId'>
    return sendSuccess(response, await service.create(moduleId, input), 201)
  },

  async show(request: Request, response: Response) {
    const { id } = request.validated?.params as { id: string }
    return sendSuccess(response, await service.show(id))
  },

  async update(request: Request, response: Response) {
    const { id } = request.validated?.params as { id: string }
    const input = request.validated?.body as UpdateLessonRecord
    return sendSuccess(response, await service.update(id, input))
  },

  async destroy(request: Request, response: Response) {
    const { id } = request.validated?.params as { id: string }
    return sendSuccess(response, await service.delete(id))
  },
}