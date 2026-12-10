import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { QueryFailedError, Repository } from 'typeorm';
import { Doctor } from '../doctor/entity/doctor.entity';
import { User } from '../user/entity/user.entity';
import { AppointmentStatus } from './appointment-status';
import { CreateAppointmentDto } from './dto/create-appointment.dto';
import { Appointment } from './entity/appointment.entity';

export interface AppointmentFilters {
  doctorId?: string;
  patientId?: string;
}

@Injectable()
export class AppointmentService {
  constructor(
    @InjectRepository(Appointment)
    private readonly appointmentRepository: Repository<Appointment>,
    @InjectRepository(Doctor)
    private readonly doctorRepository: Repository<Doctor>,
    @InjectRepository(User)
    private readonly userRepository: Repository<User>,
  ) {}

  async create(patientId: number, dto: CreateAppointmentDto) {
    const doctor = await this.doctorRepository.findOne({
      where: { id: dto.doctorId, isActive: true, department: { isActive: true } },
      relations: { department: true },
    });
    if (!doctor) {
      throw new NotFoundException('Active doctor not found');
    }

    const appointmentTime =
      dto.appointmentTime.length === 5
        ? `${dto.appointmentTime}:00`
        : dto.appointmentTime;
    const appointmentDateTime = new Date(
      `${dto.appointmentDate}T${appointmentTime}`,
    );
    if (
      Number.isNaN(appointmentDateTime.getTime()) ||
      appointmentDateTime <= new Date()
    ) {
      throw new BadRequestException('Appointment must be in the future');
    }

    const patient = await this.userRepository.findOneBy({ id: patientId });
    if (!patient) {
      throw new NotFoundException('Patient account not found');
    }

    const appointment = this.appointmentRepository.create({
      patient,
      doctor,
      appointmentDate: dto.appointmentDate,
      appointmentTime: dto.appointmentTime,
      reason: dto.reason?.trim() || null,
      status: AppointmentStatus.PENDING,
    });

    try {
      const saved = await this.appointmentRepository.save(appointment);
      return this.findById(saved.id);
    } catch (error) {
      if (
        error instanceof QueryFailedError &&
        (error as QueryFailedError & { driverError?: { code?: string } })
          .driverError?.code === '23505'
      ) {
        throw new ConflictException(
          'This doctor already has an appointment at that date and time',
        );
      }
      throw error;
    }
  }

  findMine(patientId: number) {
    return this.createAppointmentQuery()
      .andWhere('patient.id = :patientId', { patientId })
      .getMany();
  }

  async findAll(filters: AppointmentFilters = {}) {
    const query = this.createAppointmentQuery();
    const doctorId = this.parseFilterId(filters.doctorId, 'doctorId');
    const patientId = this.parseFilterId(filters.patientId, 'patientId');

    if (doctorId !== undefined) {
      query.andWhere('doctor.id = :doctorId', { doctorId });
    }
    if (patientId !== undefined) {
      query.andWhere('patient.id = :patientId', { patientId });
    }

    return query.getMany();
  }

  async findForDoctorUser(userId: number) {
    const doctor = await this.doctorRepository.findOne({
      where: { user: { id: userId } },
    });
    if (!doctor) {
      throw new NotFoundException(
        'No doctor profile is linked to this account',
      );
    }

    return this.createAppointmentQuery()
      .andWhere('doctor.id = :doctorId', { doctorId: doctor.id })
      .getMany();
  }

  count(): Promise<number> {
    return this.appointmentRepository.count();
  }

  private findById(id: number) {
    return this.createAppointmentQuery()
      .andWhere('appointment.id = :id', { id })
      .getOneOrFail();
  }

  private createAppointmentQuery() {
    return this.appointmentRepository
      .createQueryBuilder('appointment')
      .innerJoin('appointment.patient', 'patient')
      .addSelect(['patient.id', 'patient.username', 'patient.useremail'])
      .innerJoinAndSelect('appointment.doctor', 'doctor')
      .innerJoinAndSelect('doctor.department', 'department')
      .orderBy('appointment.appointmentDate', 'DESC')
      .addOrderBy('appointment.appointmentTime', 'DESC');
  }

  private parseFilterId(value: string | undefined, fieldName: string) {
    if (value === undefined) return undefined;
    if (!/^[1-9]\d*$/.test(value)) {
      throw new BadRequestException(`${fieldName} must be a positive integer`);
    }
    const parsed = Number(value);
    if (!Number.isSafeInteger(parsed)) {
      throw new BadRequestException(`${fieldName} must be a positive integer`);
    }
    return parsed;
  }
}
