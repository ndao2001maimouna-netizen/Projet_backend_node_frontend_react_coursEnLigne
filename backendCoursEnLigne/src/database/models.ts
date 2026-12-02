import { Module } from '../modules/ modules/ module.model.js'
import { AuthAuditEvent } from '../modules/auth/auth-audit-event.model.js'
import { OneTimeToken } from '../modules/auth/one-time-token.model.js'
import { RefreshToken } from '../modules/auth/refresh-token.model.js'
import { Course } from '../modules/courses/course.model.js'
import { CourseLiveAccessRequest } from '../modules/courses/course-live-access-request.model.js'
import { CourseLiveSession } from '../modules/courses/course-live-session.model.js'
import { Enrollment } from '../modules/enrollments/enrollment.model.js'
import { Lesson } from '../modules/lessons/lesson.model.js'
import { User } from '../modules/users/user.model.js'
import { LessonProgress } from '../modules/enrollments/lesson_progress/lesson_progress.model.js'
import { sequelize } from './sequelize.js'
let initialized = false

export function initializeModels(): void {
  if (initialized) return

  User.initModel(sequelize)
  RefreshToken.initModel(sequelize)
  OneTimeToken.initModel(sequelize)
  AuthAuditEvent.initModel(sequelize)
  Course.initModel(sequelize)
  CourseLiveSession.initModel(sequelize)
  CourseLiveAccessRequest.initModel(sequelize)
  Module.initModel(sequelize)
  Lesson.initModel(sequelize)
  Enrollment.initModel(sequelize)
  LessonProgress.initModel(sequelize)

  User.hasMany(RefreshToken, {foreignKey: 'userId',  as: 'refreshTokens',  onDelete: 'CASCADE', })
  RefreshToken.belongsTo(User, { foreignKey: 'userId', as: 'user' })
  RefreshToken.belongsTo(RefreshToken, { foreignKey: 'replacedById', as: 'replacement', })

  User.hasMany(OneTimeToken, {foreignKey: 'userId', as: 'oneTimeTokens', onDelete: 'CASCADE', })
  OneTimeToken.belongsTo(User, { foreignKey: 'userId', as: 'user', })

  Course.belongsTo(User, { foreignKey: 'teacherId', as: 'teacher', })
  User.hasMany(Course, { foreignKey: 'teacherId', as: 'courses', })
  Course.hasOne(CourseLiveSession, { foreignKey: 'courseId', as: 'liveSession', onDelete: 'CASCADE' })
  CourseLiveSession.belongsTo(Course, { foreignKey: 'courseId', as: 'course' })
  Course.hasMany(CourseLiveAccessRequest, { foreignKey: 'courseId', as: 'liveAccessRequests', onDelete: 'CASCADE' })
  CourseLiveAccessRequest.belongsTo(Course, { foreignKey: 'courseId', as: 'course' })
  Course.hasMany(Module,{foreignKey: 'courseId', as:'module', onDelete:'CASCADE', })
  Module.belongsTo(Course, {foreignKey:'courseId', as:'cours', })
  Module.hasMany(Lesson, { foreignKey: 'moduleId', as: 'lessons', onDelete: 'CASCADE' })
  Lesson.belongsTo(Module, { foreignKey: 'moduleId', as: 'module' })

  User.hasMany(Enrollment, { foreignKey: 'userId', as: 'enrollments', onDelete: 'CASCADE' })
  Enrollment.belongsTo(User, { foreignKey: 'userId', as: 'user' })
  Course.hasMany(Enrollment, { foreignKey: 'courseId', as: 'enrollments', onDelete: 'CASCADE' })
  Enrollment.belongsTo(Course, { foreignKey: 'courseId', as: 'course' })
  Enrollment.hasMany(LessonProgress, { foreignKey: 'enrollmentId', as: 'lessonProgress', onDelete: 'CASCADE' })
  LessonProgress.belongsTo(Enrollment, { foreignKey: 'enrollmentId', as: 'enrollment' })
  Lesson.hasMany(LessonProgress, { foreignKey: 'lessonId', as: 'progress', onDelete: 'CASCADE' })
  LessonProgress.belongsTo(Lesson, { foreignKey: 'lessonId', as: 'lesson' })


  User.hasMany(AuthAuditEvent, {foreignKey: 'userId',  as: 'authAuditEvents',   onDelete: 'SET NULL', })
  AuthAuditEvent.belongsTo(User, { foreignKey: 'userId', as: 'user' })

  initialized = true
}

export const Models = {
  User,
  RefreshToken,
  OneTimeToken,
  AuthAuditEvent,
  Course,
  CourseLiveSession,
  CourseLiveAccessRequest,
  Module,
  Lesson,
  Enrollment,
  LessonProgress,
}
