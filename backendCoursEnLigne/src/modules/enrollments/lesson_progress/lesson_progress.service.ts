import { UniqueConstraintError } from 'sequelize'
import type { UserRole } from '../../users/user.model.js'
import { ConflictError, ForbiddenError, NotFoundError } from '../../../shared/errors.js'
import { EnrollmentRepository } from '../enrollment.repository.js'
import { LessonRepository } from '../../lessons/lesson.repository.js'
import {
  LessonProgressRepository,
  type ListLessonProgressInput,
  type UpdateLessonProgressRecord,
} from './lesson_progress.repository.js'
import { LessonProgress, type LessonProgressStatus } from './lesson_progress.model.js'

export interface UpsertLessonProgressInput {
  enrollmentId: string
  lessonId: string
  status?: LessonProgressStatus
  progressPercent?: number
}

export interface UpdateLessonProgressInput {
  status?: LessonProgressStatus
  progressPercent?: number
}

export class LessonProgressService {
  constructor(
    private readonly progress: LessonProgressRepository = new LessonProgressRepository(),
    private readonly enrollments: EnrollmentRepository = new EnrollmentRepository(),
    private readonly lessons: LessonRepository = new LessonRepository(),
  ) {}

  async list(
    userId: string,
    role: UserRole,
    input: Pick<ListLessonProgressInput, 'page' | 'perPage' | 'status' | 'enrollmentId' | 'lessonId'>,
  ) {
    const result = await this.progress.list({
      ...input,
      ...(role === 'learner' ? { learnerUserId: userId } : {}),
      ...(role === 'teacher' ? { courseTeacherId: userId } : {}),
    })

    return {
      progress: result.rows,
      pagination: {
        page: input.page,
        per_page: input.perPage,
        total: result.count,
        total_pages: Math.ceil(result.count / input.perPage),
      },
    }
  }

  async upsert(
    userId: string,
    role: UserRole,
    input: UpsertLessonProgressInput,
  ): Promise<LessonProgress> {
    const enrollment = await this.enrollments.findById(input.enrollmentId)
    if (!enrollment) throw new NotFoundError('Inscription introuvable.')
    this.assertCanManage(enrollment, userId, role)

    if (enrollment.status !== 'active') {
      throw new ConflictError('La progression ne peut être modifiée que pour une inscription active.')
    }

    const lesson = await this.lessons.findById(input.lessonId)
    if (!lesson) throw new NotFoundError('Leçon introuvable.')
    if (lesson.module?.courseId !== enrollment.courseId) {
      throw new ConflictError('Cette leçon n’appartient pas au cours de l’inscription.')
    }

    const existing = await this.progress.findByEnrollmentAndLesson(
      input.enrollmentId,
      input.lessonId,
    )
    const normalized = this.normalize(
      input.status,
      input.progressPercent,
      existing?.status,
      existing?.progressPercent,
    )

    if (existing) {
      const updated = await this.progress.update(existing.id, normalized)
      if (!updated) throw new NotFoundError('Progression introuvable.')
      return updated
    }

    try {
      return await this.progress.create({
        enrollmentId: input.enrollmentId,
        lessonId: input.lessonId,
        ...normalized,
      })
    } catch (error) {
      if (error instanceof UniqueConstraintError) {
        throw new ConflictError('Une progression existe déjà pour cette inscription et cette leçon.')
      }
      throw error
    }
  }

  async show(id: string, userId: string, role: UserRole): Promise<LessonProgress> {
    const progress = await this.progress.findById(id)
    if (!progress) throw new NotFoundError('Progression introuvable.')
    if (!progress.enrollment) throw new NotFoundError('Inscription introuvable.')
    this.assertCanManage(progress.enrollment, userId, role)
    return progress
  }

  async update(
    id: string,
    userId: string,
    role: UserRole,
    input: UpdateLessonProgressInput,
  ): Promise<LessonProgress> {
    const current = await this.show(id, userId, role)
    if (current.enrollment?.status !== 'active') {
      throw new ConflictError('La progression ne peut être modifiée que pour une inscription active.')
    }

    const normalized = this.normalize(
      input.status,
      input.progressPercent,
      current.status,
      current.progressPercent,
    )
    const updated = await this.progress.update(id, normalized)
    if (!updated) throw new NotFoundError('Progression introuvable.')
    return updated
  }

  async delete(
    id: string,
    userId: string,
    role: UserRole,
  ): Promise<{ message: string }> {
    await this.show(id, userId, role)
    if (!(await this.progress.delete(id))) {
      throw new NotFoundError('Progression introuvable.')
    }
    return { message: 'Progression supprimée.' }
  }

  private normalize(
    status?: LessonProgressStatus,
    progressPercent?: number,
    previousStatus: LessonProgressStatus = 'not_started',
    previousPercent = 0,
  ): UpdateLessonProgressRecord {
    let percent = progressPercent ?? previousPercent
    let normalizedStatus = status ?? previousStatus

    if (status === 'completed' || progressPercent === 100) {
      percent = 100
      normalizedStatus = 'completed'
    } else if (status === 'not_started' || progressPercent === 0) {
      percent = 0
      normalizedStatus = 'not_started'
    } else if (normalizedStatus === 'in_progress') {
      if (percent === 0) percent = 1
      if (percent === 100) percent = 99
    } else if (progressPercent !== undefined) {
      normalizedStatus = progressPercent > 0 ? 'in_progress' : 'not_started'
    }

    return {
      status: normalizedStatus,
      progressPercent: percent,
      completedAt: normalizedStatus === 'completed' ? new Date() : null,
    }
  }

  private assertCanManage(
    enrollment: Awaited<ReturnType<EnrollmentRepository['findById']>>,
    userId: string,
    role: UserRole,
  ): void {
    if (!enrollment) throw new NotFoundError('Inscription introuvable.')
    if (role === 'admin') return
    if (role === 'teacher' && enrollment.course?.teacherId === userId) return
    if (role === 'learner' && enrollment.userId === userId) return
    throw new ForbiddenError('Vous ne pouvez pas accéder à cette progression.')
  }
}