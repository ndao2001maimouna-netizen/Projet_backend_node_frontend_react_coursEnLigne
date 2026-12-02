import { Lesson } from './lesson.model.js'
import { Module } from '../ modules/ module.model.js'

export interface CreateLessonRecord {
  moduleId: string
  title: string
  content?: string | null
  position?: number
}

export interface UpdateLessonRecord {
  title?: string
  content?: string | null
  position?: number
}

export interface ListLessonsInput {
  moduleId: string
}

export interface ILessonRepository {
  findById(id: string): Promise<Lesson | null>
  listByModule(moduleId: string): Promise<Lesson[]>
  create(data: CreateLessonRecord): Promise<Lesson>
  update(id: string, data: UpdateLessonRecord): Promise<Lesson | null>
  delete(id: string): Promise<boolean>
}

export type CreateLesson = CreateLessonRecord
export type UpdateLesson = UpdateLessonRecord

export class LessonRepository implements ILessonRepository {
  findById(id: string): Promise<Lesson | null> {
    return Lesson.findByPk(id, {
      include: [{ model: Module, as: 'module' }],
    })
  }

  listByModule(moduleId: string): Promise<Lesson[]> {
    return Lesson.findAll({
      where: { moduleId },
      order: [
        ['position', 'ASC'],
        ['createdAt', 'ASC'],
      ],
    })
  }

  create(data: CreateLessonRecord): Promise<Lesson> {
    return Lesson.create(data)
  }

  async update(id: string, data: UpdateLessonRecord): Promise<Lesson | null> {
    const lesson = await this.findById(id)
    return lesson ? lesson.update(data) : null
  }

  async delete(id: string): Promise<boolean> {
    const deletedCount = await Lesson.destroy({ where: { id } })
    return deletedCount > 0
  }
}