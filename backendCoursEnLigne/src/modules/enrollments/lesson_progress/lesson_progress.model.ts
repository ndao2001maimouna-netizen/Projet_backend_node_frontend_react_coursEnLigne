import {
  CreationOptional,
  DataTypes,
  ForeignKey,
  InferAttributes,
  InferCreationAttributes,
  Model,
  NonAttribute,
  Sequelize,
} from 'sequelize'
import { Enrollment } from '../enrollment.model.js'
import { Lesson } from '../../lessons/lesson.model.js'

export const LESSON_PROGRESS_STATUS = ['not_started', 'in_progress', 'completed'] as const
export type LessonProgressStatus = (typeof LESSON_PROGRESS_STATUS)[number]

export class LessonProgress extends Model<
  InferAttributes<LessonProgress>,
  InferCreationAttributes<LessonProgress>
> {
  declare id: CreationOptional<string>
  declare enrollmentId: ForeignKey<Enrollment['id']>
  declare lessonId: ForeignKey<Lesson['id']>
  declare status: CreationOptional<LessonProgressStatus>
  declare progressPercent: CreationOptional<number>
  declare completedAt: CreationOptional<Date | null>
  declare createdAt: CreationOptional<Date>
  declare updatedAt: CreationOptional<Date>
  declare enrollment?: NonAttribute<Enrollment>
  declare lesson?: NonAttribute<Lesson>

  static initModel(sequelize: Sequelize): typeof LessonProgress {
    LessonProgress.init(
      {
        id: {
          type: DataTypes.UUID,
          defaultValue: DataTypes.UUIDV4,
          primaryKey: true,
        },
        enrollmentId: {
          type: DataTypes.UUID,
          allowNull: false,
          field: 'enrollment_id',
        },
        lessonId: {
          type: DataTypes.UUID,
          allowNull: false,
          field: 'lesson_id',
        },
        status: {
          type: DataTypes.ENUM(...LESSON_PROGRESS_STATUS),
          allowNull: false,
          defaultValue: 'not_started',
        },
        progressPercent: {
          type: DataTypes.INTEGER.UNSIGNED,
          allowNull: false,
          defaultValue: 0,
          field: 'progress_percent',
        },
        completedAt: {
          type: DataTypes.DATE,
          allowNull: true,
          field: 'completed_at',
        },
        createdAt: {
          type: DataTypes.DATE,
          allowNull: false,
          field: 'created_at',
        },
        updatedAt: {
          type: DataTypes.DATE,
          allowNull: false,
          field: 'updated_at',
        },
      },
      {
        sequelize,
        tableName: 'lesson_progress',
        modelName: 'LessonProgress',
        underscored: true,
        indexes: [
          {
            unique: true,
            fields: ['enrollment_id', 'lesson_id'],
            name: 'lesson_progress_enrollment_lesson_uq',
          },
          {
            fields: ['lesson_id', 'status'],
            name: 'lesson_progress_lesson_status_idx',
          },
        ],
      },
    )

    return LessonProgress
  }
}