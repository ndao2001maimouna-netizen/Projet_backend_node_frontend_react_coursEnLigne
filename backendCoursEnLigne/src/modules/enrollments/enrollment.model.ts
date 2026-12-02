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
import { User } from "../users/user.model.js"
import { Course } from "../courses/course.model.js"


export const ENROLLMENT_STATUS = ['pending', 'active', 'completed', 'cancelled'] as const
export type EnrillmentStatus = (typeof ENROLLMENT_STATUS)[number]

export class Enrollment extends Model<InferAttributes<Enrollment>, InferCreationAttributes<Enrollment>> {
    declare id: CreationOptional<string>
    declare userId: ForeignKey<User['id']>
    declare courseId: ForeignKey<Course['id']>
    declare status: CreationOptional<EnrillmentStatus>
    declare enrolledAt: CreationOptional<Date>
    declare completedAt: CreationOptional<Date | null>
    declare createdAt: CreationOptional<Date>
    declare updatedAt: CreationOptional<Date>
    declare course?: NonAttribute<Course>
    declare user?: NonAttribute<User>
    

static initModel(sequelize: Sequelize): typeof Enrollment {
   Enrollment.init(
      {
        id: {
          type: DataTypes.UUID,
          defaultValue: DataTypes.UUIDV4,
          primaryKey: true,
        },
        userId:{
            type: DataTypes.UUID,
          allowNull: false,
          field: 'user_id',
        },
         courseId:{
            type: DataTypes.UUID,
          allowNull: false,
          field: 'course_id',
        },
        status: {
          type: DataTypes.ENUM(...ENROLLMENT_STATUS),
          defaultValue: 'pending',
          allowNull: false,
        },
        enrolledAt: {
          type: DataTypes.DATE,
          allowNull: false,
          defaultValue: DataTypes.NOW,
          field: 'enrolled_at',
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
        tableName: 'enrollments',
        modelName: 'Enrollment',
        underscored: true,
      },
    );

    return Enrollment
  }
}

