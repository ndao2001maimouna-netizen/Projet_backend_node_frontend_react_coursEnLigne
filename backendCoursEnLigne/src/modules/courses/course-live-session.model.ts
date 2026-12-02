import {
  CreationOptional,
  DataTypes,
  ForeignKey,
  InferAttributes,
  InferCreationAttributes,
  Model,
  Sequelize,
} from 'sequelize'
import type { Course } from './course.model.js'
import type { User } from '../users/user.model.js'

export const COURSE_LIVE_ACCESS_MODES = ['public', 'approval', 'enrolled'] as const
export type CourseLiveAccessMode = (typeof COURSE_LIVE_ACCESS_MODES)[number]

export class CourseLiveSession extends Model<
  InferAttributes<CourseLiveSession>,
  InferCreationAttributes<CourseLiveSession>
> {
  declare courseId: ForeignKey<Course['id']>
  declare roomName: string
  declare startedBy: ForeignKey<User['id']>
  declare startedAt: Date
  declare accessMode: CourseLiveAccessMode
  declare inviteTokenHash: string | null
  declare createdAt: CreationOptional<Date>
  declare updatedAt: CreationOptional<Date>

  static initModel(sequelize: Sequelize): typeof CourseLiveSession {
    CourseLiveSession.init(
      {
        courseId: {
          type: DataTypes.UUID,
          primaryKey: true,
          allowNull: false,
          field: 'course_id',
        },
        roomName: {
          type: DataTypes.STRING(100),
          allowNull: false,
          unique: 'course_live_sessions_room_name_uq',
          field: 'room_name',
        },
        startedBy: {
          type: DataTypes.UUID,
          allowNull: false,
          field: 'started_by',
        },
        startedAt: {
          type: DataTypes.DATE,
          allowNull: false,
          field: 'started_at',
        },
        accessMode: {
          type: DataTypes.STRING(20),
          allowNull: false,
          defaultValue: 'enrolled',
          field: 'access_mode',
          validate: { isIn: [COURSE_LIVE_ACCESS_MODES] },
        },
        inviteTokenHash: {
          type: DataTypes.STRING(64),
          allowNull: true,
          unique: 'course_live_sessions_invite_token_hash_uq',
          field: 'invite_token_hash',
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
        tableName: 'course_live_sessions',
        modelName: 'CourseLiveSession',
        underscored: true,
      },
    )
    return CourseLiveSession
  }
}
