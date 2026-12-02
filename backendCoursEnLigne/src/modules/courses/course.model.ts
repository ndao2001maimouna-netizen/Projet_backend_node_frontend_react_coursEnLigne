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
import type { Module } from '../ modules/ module.model.js'
import { User } from '../users/user.model.js'

export const COURS_STATUS = ['brouillon', 'publier', 'archiver'] as const
export type CourseStatus = (typeof COURS_STATUS)[number]

export const COURS_CATEGORIE = ['dev', 'data', 'other'] as const
export type CourseCategorie= (typeof COURS_CATEGORIE)[number]


export class Course extends Model<InferAttributes<Course>, InferCreationAttributes<Course>> {
  declare id: CreationOptional<string>
  declare title: string
  declare description: string
  declare status: CreationOptional<CourseStatus>
  declare teacherId: ForeignKey<User['id']>
  declare teacher?: NonAttribute<User>
  declare module?: NonAttribute<Module[]>
  declare niveau: string
  declare publishedAt: CreationOptional<Date | null>
  declare createdAt: CreationOptional<Date>
  declare updatedAt: CreationOptional<Date>
  declare categorie: CreationOptional<CourseCategorie>

  static initModel(sequelize: Sequelize): typeof Course {
    Course.init(
      {
        id: {
          type: DataTypes.UUID,
          defaultValue: DataTypes.UUIDV4,
          primaryKey: true,
        },
        title: {
          type: DataTypes.STRING(180),
          allowNull: false,
        },
        description: {
          type: DataTypes.TEXT,
          allowNull: false,
        },
        status: {
          type: DataTypes.ENUM(...COURS_STATUS),
          defaultValue: 'brouillon',
          allowNull: false,
        },
         categorie: {
          type: DataTypes.ENUM(...COURS_CATEGORIE ),
          defaultValue: 'dev',
          allowNull: false,
        },
        teacherId: {
          type: DataTypes.UUID,
          allowNull: false,
          field: 'teacher_id',
        },
        niveau: {
          type: DataTypes.STRING,
          allowNull: false,
        },
        publishedAt: {
          type: DataTypes.DATE,
          allowNull: true,
          field: 'published_at',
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
        tableName: 'courses',
        modelName: 'Course',
        underscored: true,
      },
    );

    return Course
  }
}
