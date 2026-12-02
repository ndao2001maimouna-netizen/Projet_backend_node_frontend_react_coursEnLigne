import { Module } from './ module.model.js'

export interface CreateModule {
  courseId: string
  title: string
  description?: string | null
  position?: number
}

export interface UpdateModule {
  title?: string
  description?: string | null
  position?: number
}

export interface IModuleRepository {
  findById(id: string): Promise<Module | null>
  listByCourse(courseId: string): Promise<Module[]>
  create(data: CreateModule): Promise<Module>
  update(id: string, data: UpdateModule): Promise<Module | null>
  delete(id: string): Promise<boolean>
}

export class ModuleRepository implements IModuleRepository {
  findById(id: string): Promise<Module | null> {
    return Module.findByPk(id)
  }

  listByCourse(courseId: string): Promise<Module[]> {
    return Module.findAll({
      where: { courseId },
      order: [
        ['position', 'ASC'],
        ['createdAt', 'ASC'],
      ],
    })
  }

  create(data: CreateModule): Promise<Module> {
    return Module.create(data)
  }

  async update(id: string, data: UpdateModule): Promise<Module | null> {
    const module = await this.findById(id)
    return module ? module.update(data) : null
  }

  async delete(id: string): Promise<boolean> {
    const deletedCount = await Module.destroy({ where: { id } })
    return deletedCount > 0
  }
}
