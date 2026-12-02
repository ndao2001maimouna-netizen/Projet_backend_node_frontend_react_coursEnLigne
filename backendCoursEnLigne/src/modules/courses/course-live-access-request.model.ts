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

export const COURSE_LIVE_ACCESS_REQUEST_STATUSES = [
  'pending',
  'approved',
  'rejected',
  'expired',
] as const
export type CourseLiveAccessRequestStatus =
  (typeof COURSE_LIVE_ACCESS_REQUEST_STATUSES)[number]

export class CourseLiveAccessRequest extends Model<
  InferAttributes<CourseLiveAccessRequest>,
  InferCreationAttributes<CourseLiveAccessRequest>
> {
  declare id: CreationOptional<string>
  declare courseId: ForeignKey<Course['id']>
  declare roomName: string
  declare displayName: string
  declare participantIdentity: string
  declare requestTokenHash: string
  declare status: CourseLiveAccessRequestStatus
  declare expiresAt: Date
  declare decidedAt: Date | null
  declare createdAt: CreationOptional<Date>
  declare updatedAt: CreationOptional<Date>

  static initModel(sequelize: Sequelize): typeof CourseLiveAccessRequest {
    CourseLiveAccessRequest.init(
      {
        id: {
          type: DataTypes.UUID,
          primaryKey: true,
          allowNull: false,
          defaultValue: DataTypes.UUIDV4,
        },
        courseId: {
          type: DataTypes.UUID,
          allowNull: false,
          field: 'course_id',
        },
        roomName: {
          type: DataTypes.STRING(100),
          allowNull: false,
          field: 'room_name',
        },
        displayName: {
          type: DataTypes.STRING(80),
          allowNull: false,
          field: 'display_name',
        },
        participantIdentity: {
          type: DataTypes.UUID,
          allowNull: false,
          field: 'participant_identity',
        },
        requestTokenHash: {
          type: DataTypes.STRING(64),
          allowNull: false,
          unique: 'course_live_access_requests_token_hash_uq',
          field: 'request_token_hash',
        },
        status: {
          type: DataTypes.STRING(20),
          allowNull: false,
          defaultValue: 'pending',
          validate: { isIn: [COURSE_LIVE_ACCESS_REQUEST_STATUSES] },
        },
        expiresAt: {
          type: DataTypes.DATE,
          allowNull: false,
          field: 'expires_at',
        },
        decidedAt: {
          type: DataTypes.DATE,
          allowNull: true,
          field: 'decided_at',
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
        tableName: 'course_live_access_requests',
        modelName: 'CourseLiveAccessRequest',
        underscored: true,
      },
    )
    return CourseLiveAccessRequest
  }
}
