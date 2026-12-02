import type { Request, Response } from 'express'
import { sendSuccess } from '../../shared/api-response.js'
import { CourseService } from './course.service.js'

const service = new CourseService()

export const CourseController = {
  async catalog(request: Request, response: Response) {
    const query = request.validated?.query as {
      page: number
      per_page: number
      categorie?: 'dev' | 'data' | 'other'
      niveau?: string
      search?: string
    }
    const result = await service.listPublished({
      page: query.page,
      perPage: query.per_page,
      ...(query.categorie ? { categorie: query.categorie } : {}),
      ...(query.niveau ? { niveau: query.niveau } : {}),
      ...(query.search ? { search: query.search } : {}),
    })
    return sendSuccess(response, result.courses, 200, result.pagination)
  },

  async plan(request: Request, response: Response) {
    const { id } = request.validated?.params as { id: string }
    return sendSuccess(response, await service.plan(id))
  },

  async index(request: Request, response: Response) {
    const query = request.validated?.query as {
      page: number
      per_page: number
      categorie?: 'dev' | 'data' | 'other'
      status?: 'brouillon' | 'publier' | 'archiver'
      niveau?: string
      search?: string
    }

    const result = await service.list({
      page: query.page,
      perPage: query.per_page,
      ...(request.auth?.role === 'teacher' ? { teacherId: request.auth.userId } : {}),
      ...(query.status ? { status: query.status } : {}),
      ...(query.categorie ? { categorie: query.categorie } : {}),
      ...(query.niveau ? { niveau: query.niveau } : {}),
      ...(query.search ? { search: query.search } : {}),
    })
    return sendSuccess(response, result.courses, 200, result.pagination )
    // response.json({
    //   success: true,
    //   "courses": result.courses,
    //   "extra": query,
    //   "user": request.auth?.email
    // })
  },

  async create(request: Request, response: Response) {
    const input = request.validated?.body as {
      title: string
      description: string
      niveau: string
      categorie?: 'dev' | 'data' | 'other'
      status?: 'brouillon' | 'publier' | 'archiver'
    }
    const course = await service.create(request.auth!.userId, input)
    return sendSuccess(response, course, 201)
  },


  async show(request: Request, response: Response) {
    const { id } = request.validated?.params as { id: string }
    const teacherId = request.auth?.role === 'teacher' ? request.auth.userId : undefined
    return sendSuccess(response, await service.show(id, teacherId))
  },

  async details(request: Request, response: Response) {
    const { id } = request.validated?.params as { id: string }
    const teacherId = request.auth?.role === 'teacher' ? request.auth.userId : undefined
    return sendSuccess(response, await service.details(id, teacherId))
  },

  async learning(request: Request, response: Response) {
    const { id } = request.validated?.params as { id: string }
    return sendSuccess(response, await service.details(id))
  },

  async update(request: Request, response: Response) {
    const { id } = request.validated?.params as { id: string }
    const input = request.validated?.body as {
      title?: string
      description?: string
      niveau?: string
      categorie?: 'dev' | 'data' | 'other'
      status?: 'brouillon' | 'publier' | 'archiver'
    }
    const teacherId = request.auth?.role === 'teacher' ? request.auth.userId : undefined
    return sendSuccess(response, await service.update(id, input, teacherId))
  },

  async destroy(request: Request, response: Response) {
    const { id } = request.validated?.params as { id: string }
    const teacherId = request.auth?.role === 'teacher' ? request.auth.userId : undefined
    return sendSuccess(response, await service.deleteDraft(id, teacherId))
  },

  async publish(request: Request, response: Response) {
    const { id } = request.validated?.params as { id: string }
    const teacherId = request.auth?.role === 'teacher' ? request.auth.userId : undefined
    return sendSuccess(response, await service.publish(id, teacherId))
  },
}
