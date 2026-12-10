import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { Department } from './entity/department.entity';

@Injectable()
export class DepartmentService {
  constructor(
    @InjectRepository(Department)
    private readonly departmentRepository: Repository<Department>,
  ) {}

  findActive(): Promise<Department[]> {
    return this.departmentRepository.find({
      where: { isActive: true },
      order: { departmentName: 'ASC' },
    });
  }
}
