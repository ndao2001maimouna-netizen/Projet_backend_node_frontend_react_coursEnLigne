import { NotFoundError } from '../../shared/errors.js'
import type { Module } from './ module.model.js'
import {
  ModuleRepository,
  type CreateModule,
  type IModuleRepository,
  type UpdateModule,
} from './ module.repository.js'

export class ModuleService {
  constructor(private readonly modules: IModuleRepository = new ModuleRepository()) {}

  create(courseId: string, input: Omit<CreateModule, 'courseId'>): Promise<Module> {
    return this.modules.create({ ...input, courseId })
  }

  async show(id: string): Promise<Module> {
    const module = await this.modules.findById(id)
    if (!module) throw new NotFoundError('Module introuvable.')
    return module
  }

  listByCourse(courseId: string): Promise<Module[]> {
    return this.modules.listByCourse(courseId)
  }

  async update(id: string, input: UpdateModule): Promise<Module> {
    const module = await this.modules.update(id, input)
    if (!module) throw new NotFoundError('Module introuvable.')
    return module
  }

  async delete(id: string): Promise<{ message: string }> {
    if (!(await this.modules.delete(id))) {
      throw new NotFoundError('Module introuvable.')
    }
    return { message: 'Module supprimé.' }
  }
}