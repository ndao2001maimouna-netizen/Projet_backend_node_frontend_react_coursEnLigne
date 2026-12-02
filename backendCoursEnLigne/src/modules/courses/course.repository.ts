import { Op, type WhereOptions } from 'sequelize'
import { Lesson } from '../lessons/lesson.model.js'
import { Module } from '../ modules/ module.model.js'
import { User } from '../users/user.model.js'
import type { CourseStatus } from './course.model.js'
import { Course } from './course.model.js'
import type { CourseCategorie } from './course.model.js'
export interface CreateCourseRecord {
  title: string
  description: string
  niveau: string
  teacherId: string
  status?: CourseStatus
  categorie?: CourseCategorie
  publishedAt?: Date | null
}

export interface ListCoursesInput {
  page: number
  perPage: number
  teacherId?: string
  status?: CourseStatus
  niveau?: string
  search?: string
  categorie?:CourseCategorie 
}

export interface UpdateCourseRecord {
  title?: string
  description?: string
  niveau?: string
  status?: CourseStatus
  categorie?:CourseCategorie 
} 

export class CourseRepository {
  findById(id: string, teacherId?: string): Promise<Course | null> {
    return Course.findOne({
      where: { id, ...(teacherId ? { teacherId } : {}) },
    })
  }

  findDetailsById(id: string, teacherId?: string): Promise<Course | null> {
    return Course.findOne({
      where: { id, ...(teacherId ? { teacherId } : {}) },
      include: [
        {
          model: User,
          as: 'teacher',
          attributes: ['id', 'name'],
          required: false,
        },
        {
          model: Module,
          as: 'module',
          attributes: ['id', 'title', 'description', 'position'],
          required: false,
          include: [
            {
              model: Lesson,
              as: 'lessons',
              attributes: ['id', 'title', 'content', 'position'],
              required: false,
            },
          ],
        },
      ],
      order: [
        [{ model: Module, as: 'module' }, 'position', 'ASC'],
        [{ model: Module, as: 'module' }, { model: Lesson, as: 'lessons' }, 'position', 'ASC'],
      ],
    })
  }

  findPublishedPlan(id: string): Promise<Course | null> {
    return Course.findOne({
      where: { id, status: 'publier' },
      include: [
        {
          model: User,
          as: 'teacher',
          attributes: ['id', 'name'],
          required: false,
        },
        {
          model: Module,
          as: 'module',
          attributes: ['id', 'title', 'position'],
          required: false,
          include: [
            {
              model: Lesson,
              as: 'lessons',
              attributes: ['id', 'title', 'position'],
              required: false,
            },
          ],
        },
      ],
      order: [
        [{ model: Module, as: 'module' }, 'position', 'ASC'],
        [{ model: Module, as: 'module' }, { model: Lesson, as: 'lessons' }, 'position', 'ASC'],
      ],
    })
  }

  create(data: CreateCourseRecord): Promise<Course> {
    return Course.create(data)
  }

  list(input: ListCoursesInput): Promise<{ rows: Course[]; count: number }> {
    const where: WhereOptions = {
      ...(input.teacherId ? { teacherId: input.teacherId } : {}),
      ...(input.status ? { status: input.status } : {}),
      ...(input.categorie? {categorie: input.categorie}: {}),
      ...(input.niveau ? { niveau: { [Op.like]: `%${input.niveau}%` } } : {}),
      ...(input.search
        ? {
            [Op.or]: [
              { title: { [Op.like]: `%${input.search}%` } },
              { description: { [Op.like]: `%${input.search}%` } },
            ],
          }
        : {}),
    }

    return Course.findAndCountAll({
      where,
      limit: input.perPage,
      offset: (input.page - 1) * input.perPage,
      order: [['createdAt', 'DESC']],
      include: [
        {
          model: User,
          as: 'teacher',
          attributes: ['id', 'name'],
        },
      ],
    })
  }

  async update(id: string, data: UpdateCourseRecord, teacherId?: string): Promise<Course | null> {
    const course = await this.findById(id, teacherId)
    return course ? course.update(data) : null
  }

  async publish(id: string, teacherId?: string): Promise<Course | null> {
    const course = await this.findById(id, teacherId)
    if (!course) return null

    return course.update({
      status: 'publier',
      publishedAt: new Date(),
    })
  }

  async deleteDraft(id: string, teacherId?: string): Promise<boolean> {
    const deletedCount = await Course.destroy({
      where: { id, status: 'brouillon', ...(teacherId ? { teacherId } : {}) },
    })
    return deletedCount > 0
  }

}
