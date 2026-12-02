import type { WhereOptions } from 'sequelize'
import { Course } from '../../courses/course.model.js'
import { Enrollment } from '../enrollment.model.js'
import { Lesson } from '../../lessons/lesson.model.js'
import { LessonProgress, type LessonProgressStatus } from './lesson_progress.model.js'

export interface CreateLessonProgressRecord {
  enrollmentId: string
  lessonId: string
  status: LessonProgressStatus
  progressPercent: number
  completedAt: Date | null
}

export interface UpdateLessonProgressRecord {
  status: LessonProgressStatus
  progressPercent: number
  completedAt: Date | null
}

export interface ListLessonProgressInput {
  page: number
  perPage: number
  enrollmentId?: string
  lessonId?: string
  status?: LessonProgressStatus
  learnerUserId?: string
  courseTeacherId?: string
}

export class LessonProgressRepository {
  findById(id: string): Promise<LessonProgress | null> {
    return LessonProgress.findByPk(id, {
      include: [
        { model: Enrollment, as: 'enrollment', include: [{ model: Course, as: 'course' }] },
        { model: Lesson, as: 'lesson' },
      ],
    })
  }

  findByEnrollmentAndLesson(
    enrollmentId: string,
    lessonId: string,
  ): Promise<LessonProgress | null> {
    return LessonProgress.findOne({ where: { enrollmentId, lessonId } })
  }

  list(input: ListLessonProgressInput): Promise<{ rows: LessonProgress[]; count: number }> {
    const where: WhereOptions = {
      ...(input.enrollmentId ? { enrollmentId: input.enrollmentId } : {}),
      ...(input.lessonId ? { lessonId: input.lessonId } : {}),
      ...(input.status ? { status: input.status } : {}),
    }

    return LessonProgress.findAndCountAll({
      where,
      include: [
        {
          model: Enrollment,
          as: 'enrollment',
          required: Boolean(input.learnerUserId || input.courseTeacherId),
          ...(input.learnerUserId ? { where: { userId: input.learnerUserId } } : {}),
          include: [
            {
              model: Course,
              as: 'course',
              ...(input.courseTeacherId
                ? { where: { teacherId: input.courseTeacherId }, required: true }
                : {}),
            },
          ],
        },
        { model: Lesson, as: 'lesson' },
      ],
      limit: input.perPage,
      offset: (input.page - 1) * input.perPage,
      order: [['updatedAt', 'DESC']],
    })
  }

  create(data: CreateLessonProgressRecord): Promise<LessonProgress> {
    return LessonProgress.create(data)
  }

  async update(
    id: string,
    data: UpdateLessonProgressRecord,
  ): Promise<LessonProgress | null> {
    const progress = await this.findById(id)
    return progress ? progress.update(data) : null
  }

  async delete(id: string): Promise<boolean> {
    return (await LessonProgress.destroy({ where: { id } })) > 0
  }
}