import { ForbiddenError, NotFoundError } from '../../shared/errors.js'
import type { Course } from './course.model.js'
import {
  CourseRepository,
  type CreateCourseRecord,
  type ListCoursesInput,
  type UpdateCourseRecord,
} from './course.repository.js'

type CourseRepositoryPort = Pick<
  CourseRepository,
  | 'create'
  | 'findById'
  | 'findDetailsById'
  | 'findPublishedPlan'
  | 'list'
  | 'update'
  | 'publish'
  | 'deleteDraft'
>

export class CourseService {
  constructor(private readonly courses: CourseRepositoryPort = new CourseRepository()) {}

  create(teacherId: string, input: Omit<CreateCourseRecord, 'teacherId'>): Promise<Course> {
    return this.courses.create({
      ...input,
      teacherId,
      ...(input.status === 'publier' ? { publishedAt: new Date() } : {}),
    })
  }

  async show(id: string, teacherId?: string): Promise<Course> {
    const course = await this.courses.findById(id, teacherId)
    if (!course) throw new NotFoundError('Cours introuvable.')
    return course
  }

  async details(id: string, teacherId?: string) {
    const course = await this.courses.findDetailsById(id, teacherId)
    if (!course) throw new NotFoundError('Cours introuvable.')

    return {
      id: course.id,
      title: course.title,
      description: course.description,
      niveau: course.niveau,
      categorie: course.categorie,
      status: course.status,
      teacherName: course.teacher?.name ?? null,
      modules: (course.module ?? []).map((module) => ({
        id: module.id,
        title: module.title,
        description: module.description,
        position: module.position,
        lessons: (module.lessons ?? []).map((lesson) => ({
          id: lesson.id,
          title: lesson.title,
          content: lesson.content,
          position: lesson.position,
        })),
      })),
    }
  }

  async plan(id: string) {
    const course = await this.courses.findPublishedPlan(id)
    if (!course) throw new NotFoundError('Cours introuvable.')

    return {
      id: course.id,
      title: course.title,
      description: course.description,
      niveau: course.niveau,
      categorie: course.categorie,
      teacherName: course.teacher?.name ?? null,
      modules: (course.module ?? []).map((module) => ({
        id: module.id,
        title: module.title,
        position: module.position,
        lessons: (module.lessons ?? []).map((lesson) => ({
          id: lesson.id,
          title: lesson.title,
          position: lesson.position,
        })),
      })),
    }
  }

  async list(input: ListCoursesInput) {
    const result = await this.courses.list(input)
    return {
      courses: result.rows,
      pagination: {
        page: input.page,
        per_page: input.perPage,
        total: result.count,
        total_pages: Math.ceil(result.count / input.perPage),
      },
    }
  }

  async listPublished(
    input: Pick<ListCoursesInput, 'page' | 'perPage' | 'search' | 'categorie' | 'niveau'>,
  ) {
    const result = await this.list({ ...input, status: 'publier' })
    return {
      ...result,
      courses: result.courses.map((course) => ({
        id: course.id,
        title: course.title,
        description: course.description,
        niveau: course.niveau,
        categorie: course.categorie,
        teacherName: course.teacher?.name ?? null,
      })),
    }
  }

  async update(id: string, input: UpdateCourseRecord, teacherId?: string): Promise<Course> {
    const course = await this.courses.update(id, input, teacherId)
    if (!course) throw new NotFoundError('Cours introuvable.')
    return course
  }

  async publish(id: string, teacherId?: string): Promise<Course> {
    const course = await this.courses.publish(id, teacherId)
    if (!course) throw new NotFoundError('Cours introuvable.')
    return course
  }

  async deleteDraft(id: string, teacherId?: string): Promise<{ message: string }> {
    if (await this.courses.deleteDraft(id, teacherId)) {
      return { message: 'Brouillon supprimé.' }
    }

    const course = await this.courses.findById(id, teacherId)
    if (!course) throw new NotFoundError('Cours introuvable.')
    throw new ForbiddenError('Seuls les brouillons peuvent être supprimés.')
  }
}