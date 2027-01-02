import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { Doctor } from './entity/doctor.entity';

@Injectable()
export class DoctorService {
  constructor(
    @InjectRepository(Doctor)
    private readonly doctorRepository: Repository<Doctor>,
  ) {}

  async findForUser(userId: number): Promise<Doctor> {
    const doctor = await this.doctorRepository.findOne({
      where: { user: { id: userId } },
      relations: { department: true },
    });
    if (!doctor) {
      throw new NotFoundException('No doctor profile is linked to this account');
    }
    return doctor;
  }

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
