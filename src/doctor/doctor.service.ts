import { BadRequestException, Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { Doctor } from './entity/doctor.entity';

@Injectable()
export class DoctorService {
  constructor(
    @InjectRepository(Doctor)
    private readonly doctorRepository: Repository<Doctor>,
  ) {}

  findActive(departmentId?: string): Promise<Doctor[]> {
    const query = this.doctorRepository
      .createQueryBuilder('doctor')
      .innerJoinAndSelect('doctor.department', 'department')
      .where('doctor.isActive = :doctorActive', { doctorActive: true })
      .andWhere('department.isActive = :departmentActive', {
        departmentActive: true,
      })
      .orderBy('doctor.name', 'ASC');

    if (departmentId !== undefined) {
      if (!/^[1-9]\d*$/.test(departmentId)) {
        throw new BadRequestException('departmentId must be a positive integer');
      }

      const parsedDepartmentId = Number(departmentId);
      if (!Number.isSafeInteger(parsedDepartmentId)) {
        throw new BadRequestException('departmentId must be a positive integer');
      }

      query.andWhere('department.id = :departmentId', {
        departmentId: parsedDepartmentId,
      });
    }

    return query.getMany();
  }
}
