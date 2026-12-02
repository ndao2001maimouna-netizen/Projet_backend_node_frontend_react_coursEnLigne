import { UniqueConstraintError } from 'sequelize'
import type { UserRole } from '../users/user.model.js'
import { CourseRepository } from '../courses/course.repository.js'
import { ConflictError, ForbiddenError, NotFoundError } from '../../shared/errors.js'
import type { EnrillmentStatus, Enrollment } from './enrollment.model.js'
import {
  EnrollmentRepository,
  type ListEnrollmentInput,
  type UpdateEnrollmentRecord,
} from './enrollment.repository.js'

type EnrollmentRepositoryPort = Pick<
  EnrollmentRepository,
  'create' | 'findById' | 'findByUserAndCourse' | 'list' | 'update'
>

type CourseRepositoryPort = Pick<CourseRepository, 'findById'>

export class EnrollmentService {
  constructor(
    private readonly enrollments: EnrollmentRepositoryPort = new EnrollmentRepository(),
    private readonly courses: CourseRepositoryPort = new CourseRepository(),
  ) {}

  async create(userId: string, role: UserRole, courseId: string): Promise<Enrollment> {
    if (role !== 'learner') {
      throw new ForbiddenError('Seuls les apprenants peuvent s’inscrire à un cours.')
    }

    const course = await this.courses.findById(courseId)
    if (!course) throw new NotFoundError('Cours introuvable.')
    if (course.status !== 'publier') {
      throw new ConflictError('Seuls les cours publiés acceptent des inscriptions.')
    }
    if (await this.enrollments.findByUserAndCourse(userId, courseId)) {
      throw new ConflictError(
        'Une demande ou une inscription existe déjà pour ce cours. Une seule est autorisée.',
      )
    }

    try {
      return await this.enrollments.create({
        userId,
        courseId,
        status: 'pending',
        enrolledAt: new Date(),
      })
    } catch (error) {
      if (error instanceof UniqueConstraintError) {
        throw new ConflictError(
          'Une demande ou une inscription existe déjà pour ce cours. Une seule est autorisée.',
        )
      }
      throw error
    }
  }

  async list(
    userId: string,
    role: UserRole,
    input: Pick<ListEnrollmentInput, 'page' | 'perPage' | 'status'>,
  ) {
    const result = await this.enrollments.list({
      ...input,
      ...(role === 'learner' ? { userId } : {}),
      ...(role === 'teacher' ? { courseTeacherId: userId } : {}),
    })

    return {
      enrollments: result.rows,
      pagination: {
        page: input.page,
        per_page: input.perPage,
        total: result.count,
        total_pages: Math.ceil(result.count / input.perPage),
      },
    }
  }

  async show(id: string, userId: string, role: UserRole): Promise<Enrollment> {
    const enrollment = await this.enrollments.findById(id)
    if (!enrollment) throw new NotFoundError('Inscription introuvable.')
    this.assertCanManage(enrollment, userId, role)
    return enrollment
  }

  async update(
    id: string,
    userId: string,
    role: UserRole,
    status: EnrillmentStatus,
  ): Promise<Enrollment> {
    const enrollment = await this.show(id, userId, role)
    if (role === 'learner') {
      if (status !== 'cancelled') {
        throw new ForbiddenError('Un apprenant peut uniquement annuler sa demande.')
      }
      if (enrollment.status !== 'pending' && enrollment.status !== 'active') {
        throw new ConflictError('Seule une demande en attente ou une inscription active peut être annulée.')
      }
    } else if (role === 'teacher') {
      if (enrollment.status !== 'pending') {
        throw new ConflictError('Seules les demandes en attente peuvent être traitées.')
      }
      if (status !== 'active' && status !== 'cancelled') {
        throw new ForbiddenError('Un professeur peut accepter ou refuser une demande.')
      }
    }

    const update: UpdateEnrollmentRecord = {
      status,
      completedAt: status === 'completed' ? new Date() : null,
    }
    const updated = await this.enrollments.update(id, update)
    if (!updated) throw new NotFoundError('Inscription introuvable.')
    return updated
  }

  private assertCanManage(enrollment: Enrollment, userId: string, role: UserRole): void {
    if (role === 'admin') return
    if (role === 'teacher' && enrollment.course?.teacherId === userId) return
    if (role === 'learner' && enrollment.userId === userId) return
    throw new ForbiddenError('Vous ne pouvez pas accéder à cette inscription.')
  }
}