import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { QueryFailedError, Repository } from 'typeorm';
import { AppointmentService, AppointmentFilters } from '../appointment/appointment.service';
import { Department } from '../department/entity/department.entity';
import { Doctor } from '../doctor/entity/doctor.entity';
import { RoleName } from '../role/role-name.enum';
import { User } from '../user/entity/user.entity';
import { PaymentService } from '../payment/payment.service';

@Injectable()
export class AdminService {
  constructor(
    @InjectRepository(User)
    private readonly userRepository: Repository<User>,
    @InjectRepository(Doctor)
    private readonly doctorRepository: Repository<Doctor>,
    @InjectRepository(Department)
    private readonly departmentRepository: Repository<Department>,
    private readonly appointmentService: AppointmentService,
    private readonly paymentService: PaymentService,
  ) {}

  async findPatients() {
    return this.userRepository
      .createQueryBuilder('user')
      .select(['user.id', 'user.username', 'user.useremail'])
      .innerJoin('user.roles', 'role')
      .where('role.name = :roleName', { roleName: RoleName.PATIENT })
      .orderBy('user.username', 'ASC')
      .getMany();
  }

  findDoctors() {
    return this.doctorRepository.find({
      relations: { department: true },
      order: { name: 'ASC' },
    });
  }

  async setDoctorConsultationFee(
    doctorId: number,
    consultationFeePaise: number,
  ) {
    const doctor = await this.doctorRepository.findOne({
      where: { id: doctorId },
      relations: { department: true },
    });
    if (!doctor) throw new NotFoundException('Doctor profile not found');

    doctor.consultationFeePaise = consultationFeePaise;
    return this.doctorRepository.save(doctor);
  }

  async linkDoctorAccount(doctorId: number, userId: number) {
    const doctor = await this.doctorRepository.findOne({
      where: { id: doctorId },
      relations: { user: true },
    });
    if (!doctor) throw new NotFoundException('Doctor profile not found');

    const user = await this.userRepository.findOne({
      where: { id: userId },
      relations: { roles: true },
    });
    if (!user) throw new NotFoundException('User account not found');
    if (!user.roles.some((role) => role.name === RoleName.DOCTOR)) {
      throw new BadRequestException('User account must have the DOCTOR role');
    }
    if (doctor.user && doctor.user.id !== userId) {
      throw new ConflictException(
        'Doctor profile is already linked to another user account',
      );
    }

    const existingDoctor = await this.doctorRepository.findOne({
      where: { user: { id: userId } },
    });
    if (existingDoctor && existingDoctor.id !== doctorId) {
      throw new ConflictException(
        'User account is already linked to another doctor profile',
      );
    }

    doctor.user = user;
    try {
      await this.doctorRepository.save(doctor);
    } catch (error) {
      if (
        error instanceof QueryFailedError &&
        (error as QueryFailedError & { driverError?: { code?: string } })
          .driverError?.code === '23505'
      ) {
        throw new ConflictException(
          'User account is already linked to another doctor profile',
        );
      }
      throw error;
    }

    return { doctorId, userId };
  }

  countPatients(): Promise<number> {
    return this.userRepository
      .createQueryBuilder('user')
      .innerJoin('user.roles', 'role')
      .where('role.name = :roleName', { roleName: RoleName.PATIENT })
      .getCount();
  }

  findAppointments(filters: AppointmentFilters) {
    return this.appointmentService.findAll(filters);
  }

  findRefundAttentionItems() {
    return this.paymentService.findRefundAttentionItems();
  }

  async getDashboardStats() {
    const [patients, doctors, departments, appointments] = await Promise.all([
      this.countPatients(),
      this.doctorRepository.count({ where: { isActive: true } }),
      this.departmentRepository.count({ where: { isActive: true } }),
      this.appointmentService.count(),
    ]);

    return { patients, doctors, departments, appointments };
  }
}
