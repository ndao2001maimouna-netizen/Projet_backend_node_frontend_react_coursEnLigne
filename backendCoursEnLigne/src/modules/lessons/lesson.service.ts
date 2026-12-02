import { NotFoundError } from '../../shared/errors.js'
import type { Lesson } from './lesson.model.js'
import {
  LessonRepository,
  type CreateLessonRecord,
  type ILessonRepository,
  type UpdateLessonRecord,
} from './lesson.repository.js'

export class LessonService {
  constructor(private readonly lessons: ILessonRepository = new LessonRepository()) {}

  create(moduleId: string, input: Omit<CreateLessonRecord, 'moduleId'>): Promise<Lesson> {
    return this.lessons.create({ ...input, moduleId })
  }

  async show(id: string): Promise<Lesson> {
    const lesson = await this.lessons.findById(id)
    if (!lesson) throw new NotFoundError('Leçon introuvable.')
    return lesson
  }

  listByModule(moduleId: string): Promise<Lesson[]> {
    return this.lessons.listByModule(moduleId)
  }

  async update(id: string, input: UpdateLessonRecord): Promise<Lesson> {
    const lesson = await this.lessons.update(id, input)
    if (!lesson) throw new NotFoundError('Leçon introuvable.')
    return lesson
  }

  async delete(id: string): Promise<{ message: string }> {
    if (!(await this.lessons.delete(id))) {
      throw new NotFoundError('Leçon introuvable.')
    }
    return { message: 'Leçon supprimée.' }
  }
}