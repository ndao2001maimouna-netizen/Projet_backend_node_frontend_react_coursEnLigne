import { sendSuccess } from "../../shared/api-response.js";
import { EnrollmentService } from "./enrollment.service.js";
import type { Request, Response } from 'express'

const service = new EnrollmentService()

export const EnrollmentController ={
    async index(request: Request, response: Response) {
        const query = request.validated?.query as {
          page: number
          per_page: number
          status?: 'pending' | 'active' | 'completed' | 'cancelled'
        }
        const result = await service.list(request.auth!.userId, request.auth!.role, {
          page: query.page,
          perPage: query.per_page,
          ...(query.status ? { status: query.status } : {}),
        })
        return sendSuccess(response, result.enrollments, 200, result.pagination)
      },

    async create(request: Request, response: Response) {
        const { courseId } = request.validated?.body as { courseId: string }
        const enrollment = await service.create(request.auth!.userId, request.auth!.role, courseId)
        return sendSuccess(response, enrollment, 201)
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
        const { status } = request.validated?.body as {
          status: 'pending' | 'active' | 'completed' | 'cancelled'
        }
        return sendSuccess(
          response,
          await service.update(id, request.auth!.userId, request.auth!.role, status),
        )
      },
}