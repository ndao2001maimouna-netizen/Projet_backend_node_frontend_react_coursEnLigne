import { Op, type WhereOptions } from 'sequelize'
import { Course } from '../courses/course.model.js'
import { User } from '../users/user.model.js'
import type { EnrillmentStatus } from './enrollment.model.js'
import { Enrollment } from './enrollment.model.js'

export interface CreateEnrollmentRecord {
  userId: string
  courseId: string
  status?: EnrillmentStatus
  enrolledAt: Date
}

export interface ListEnrollmentInput {
  page: number
  perPage: number
  status?: EnrillmentStatus
  userId?: string
  courseTeacherId?: string
  search?: string 
}

export interface UpdateEnrollmentRecord {
  status: EnrillmentStatus
  completedAt: Date | null
}

export class EnrollmentRepository {
  findById(id: string): Promise<Enrollment | null> {
    return Enrollment.findByPk(id, {
      include: [{ model: Course, as: 'course' }],
    })
  }

  findByUserAndCourse(userId: string, courseId: string): Promise<Enrollment | null> {
    return Enrollment.findOne({
      where: { userId, courseId },
      include: [{ model: Course, as: 'course' }],
    })
  }

  create(data: CreateEnrollmentRecord): Promise<Enrollment> {
    return Enrollment.create(data)
  }

  list(input: ListEnrollmentInput): Promise<{ rows: Enrollment[]; count: number }> {
    const searchTerm = input.search?.trim()

    const where: WhereOptions = {
      ...(input.status ? { status: input.status } : {}),
      ...(input.userId ? { userId: input.userId } : {}),
    }

    const courseWhere: WhereOptions = {
      ...(input.courseTeacherId ? { teacherId: input.courseTeacherId } : {}),
      ...(searchTerm
        ? {
            title: { [Op.iLike]: `%${searchTerm}%` }, 
          }
        : {}),
    }

    const hasCourseFilter = Boolean(input.courseTeacherId || searchTerm)

    return Enrollment.findAndCountAll({
      where,
      include: [
        {
          model: Course,
          as: 'course',
          ...(hasCourseFilter ? { where: courseWhere, required: true } : {}),
        },
        {
          model: User,
          as: 'user',
          attributes: ['id', 'name', 'email'],
        },
      ],
      limit: input.perPage,
      offset: (input.page - 1) * input.perPage,
      order: [['enrolledAt', 'DESC']],
    })
  }

  async update(id: string, data: UpdateEnrollmentRecord): Promise<Enrollment | null> {
    const enrollment = await this.findById(id)
    return enrollment ? enrollment.update(data) : null
  }
}
