import type { Request, Response } from 'express'
import { sendSuccess } from '../../shared/api-response.js'
import type { CreateModule, UpdateModule } from './ module.repository.js'
import { ModuleService } from './module.service.js'

const service = new ModuleService()

export const ModuleController = {
  async index(request: Request, response: Response) {
    const { courseId } = request.validated?.params as { courseId: string }
    return sendSuccess(response, await service.listByCourse(courseId))
  },

  async create(request: Request, response: Response) {
    const { courseId } = request.validated?.params as { courseId: string }
    const input = request.validated?.body as Omit<CreateModule, 'courseId'>
    return sendSuccess(response, await service.create(courseId, input), 201)
  },

  async show(request: Request, response: Response) {
    const { id } = request.validated?.params as { id: string }
    return sendSuccess(response, await service.show(id))
  },

  async update(request: Request, response: Response) {
    const { id } = request.validated?.params as { id: string }
    const input = request.validated?.body as UpdateModule
    return sendSuccess(response, await service.update(id, input))
  },

  async destroy(request: Request, response: Response) {
    const { id } = request.validated?.params as { id: string }
    return sendSuccess(response, await service.delete(id))
  },
}