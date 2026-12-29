import { BadRequestException, NotFoundException } from '@nestjs/common';
import { Repository } from 'typeorm';
import { Doctor } from '../doctor/entity/doctor.entity';
import { User } from '../user/entity/user.entity';
import { Appointment } from './entity/appointment.entity';
import { AppointmentDocument } from './entity/appointment-document.entity';
import { AppointmentStatusRecord } from './entity/appointment-status.entity';
import {
  AppointmentSortBy,
  AppointmentSortOrder,
} from './dto/appointment-query.dto';
import { AppointmentService } from './appointment.service';

describe('AppointmentService appointment lists', () => {
  const queryBuilder = {
    addSelect: jest.fn(),
    addOrderBy: jest.fn(),
    andWhere: jest.fn(),
    clone: jest.fn(),
    execute: jest.fn(),
    getCount: jest.fn(),
    getManyAndCount: jest.fn(),
    getOne: jest.fn(),
    getRawMany: jest.fn(),
    innerJoin: jest.fn(),
    innerJoinAndSelect: jest.fn(),
    orderBy: jest.fn(),
    select: jest.fn(),
    set: jest.fn(),
    skip: jest.fn(),
    take: jest.fn(),
    update: jest.fn(),
    where: jest.fn(),
  };
  const appointmentRepository = {
    createQueryBuilder: jest.fn(),
  };
  const doctorRepository = {
    findOne: jest.fn(),
  };
  const documentRepository = {
    createQueryBuilder: jest.fn(),
  };
  const statusRepository = {
    find: jest.fn(),
    findOneBy: jest.fn(),
  };
  let service: AppointmentService;

  beforeEach(() => {
    Object.values(queryBuilder).forEach((method) => method.mockReset());
    Object.values(queryBuilder).forEach((method) =>
      method.mockReturnValue(queryBuilder),
    );
    queryBuilder.clone.mockReturnValue(queryBuilder);
    queryBuilder.execute.mockResolvedValue(undefined);
    queryBuilder.getCount.mockResolvedValue(0);
    queryBuilder.getManyAndCount.mockResolvedValue([[], 0]);
    queryBuilder.getOne.mockResolvedValue(null);
    queryBuilder.getRawMany.mockResolvedValue([]);
    appointmentRepository.createQueryBuilder.mockReset();
    appointmentRepository.createQueryBuilder.mockReturnValue(queryBuilder);
    doctorRepository.findOne.mockReset();
    statusRepository.find.mockReset();
    statusRepository.findOneBy.mockReset();
    statusRepository.findOneBy.mockResolvedValue(null);
    documentRepository.createQueryBuilder.mockReset();
    documentRepository.createQueryBuilder.mockReturnValue(queryBuilder);
    service = new AppointmentService(
      appointmentRepository as unknown as Repository<Appointment>,
      doctorRepository as unknown as Repository<Doctor>,
      {} as Repository<User>,
      statusRepository as unknown as Repository<AppointmentStatusRecord>,
      documentRepository as unknown as Repository<AppointmentDocument>,
    );
  });

  it('filters, sorts, and paginates the authenticated patient appointments', async () => {
    const filters = {
      dateFrom: '2026-10-01',
      dateTo: '2026-10-31',
      timeFrom: '09:00',
      timeTo: '17:00',
      doctorName: ' Asha ',
      departmentName: 'Cardiology',
      status: 'CONFIRMED',
      page: 2,
      limit: 5,
      sortBy: AppointmentSortBy.DOCTOR_NAME,
      sortOrder: AppointmentSortOrder.ASC,
    };

    statusRepository.findOneBy.mockResolvedValue({
      code: 'CONFIRMED',
      label: 'Confirmed',
    });
    const result = await service.findMine(21, filters);

    expect(result).toEqual({
      data: [],
      pagination: { page: 2, limit: 5, total: 0, totalPages: 0 },
      summary: {
        upcomingCount: 0,
        pastCount: 0,
        documentCount: 0,
        nextAppointment: null,
      },
    });
    expect(queryBuilder.andWhere).toHaveBeenCalledWith(
      'patient.id = :patientId',
      { patientId: 21 },
    );
    expect(queryBuilder.andWhere).toHaveBeenCalledWith(
      'appointment.appointmentDate >= :dateFrom',
      { dateFrom: '2026-10-01' },
    );
    expect(queryBuilder.andWhere).toHaveBeenCalledWith(
      'appointment.appointmentDate <= :dateTo',
      { dateTo: '2026-10-31' },
    );
    expect(queryBuilder.andWhere).toHaveBeenCalledWith(
      'appointment.appointmentTime >= :timeFrom',
      { timeFrom: '09:00' },
    );
    expect(queryBuilder.andWhere).toHaveBeenCalledWith(
      'appointment.appointmentTime <= :timeTo',
      { timeTo: '17:00' },
    );
    expect(queryBuilder.andWhere).toHaveBeenCalledWith(
      'doctor.name ILIKE :doctorName',
      { doctorName: '%Asha%' },
    );
    expect(queryBuilder.andWhere).toHaveBeenCalledWith(
      'department.departmentName ILIKE :departmentName',
      { departmentName: '%Cardiology%' },
    );
    expect(queryBuilder.andWhere).toHaveBeenCalledWith(
      'appointmentStatus.code = :status',
      { status: 'CONFIRMED' },
    );
    expect(queryBuilder.orderBy).toHaveBeenCalledWith('doctor.name', 'ASC');
    expect(queryBuilder.skip).toHaveBeenCalledWith(5);
    expect(queryBuilder.take).toHaveBeenCalledWith(5);
    expect(documentRepository.createQueryBuilder).toHaveBeenCalledWith(
      'document',
    );
  });

  it('attaches every report row to its appointment without limiting the list', async () => {
    const appointment = {
      id: 8,
      statusRecord: { code: 'PENDING' },
    } as Appointment;
    queryBuilder.getManyAndCount.mockResolvedValue([[appointment], 1]);
    queryBuilder.getRawMany.mockResolvedValue([
      {
        id: '31',
        originalName: 'lab-report.pdf',
        mimeType: 'application/pdf',
        fileSize: '512',
        createdAt: new Date('2026-10-01T10:00:00.000Z'),
        fileType: 'medical-report',
        appointmentId: '8',
      },
    ]);
    queryBuilder.getCount.mockResolvedValue(1);

    const result = await service.findMine(21);

    expect(result.data[0].documents).toEqual([
      {
        id: 31,
        originalName: 'lab-report.pdf',
        mimeType: 'application/pdf',
        fileSize: 512,
        createdAt: new Date('2026-10-01T10:00:00.000Z'),
        fileType: 'medical-report',
      },
    ]);
  });

  it('keeps doctor appointments scoped to the linked doctor and returns server summaries', async () => {
    const appointment = {
      id: 8,
      statusRecord: { code: 'PENDING' },
    } as Appointment;
    doctorRepository.findOne.mockResolvedValue({ id: 4 });
    queryBuilder.getManyAndCount.mockResolvedValue([[appointment], 12]);
    queryBuilder.getCount.mockResolvedValue(3);

    const result = await service.findForDoctorUser(21, {
      page: 2,
      limit: 5,
      sortBy: AppointmentSortBy.APPOINTMENT_DATE,
      sortOrder: AppointmentSortOrder.ASC,
    });

    expect(result).toEqual({
      data: [{ id: 8, status: 'PENDING' }],
      pagination: { page: 2, limit: 5, total: 12, totalPages: 3 },
      summary: { totalCount: 3, todayCount: 3, pendingCount: 3 },
    });
    expect(doctorRepository.findOne).toHaveBeenCalledWith({
      where: { user: { id: 21 } },
    });
    expect(queryBuilder.andWhere).toHaveBeenCalledWith(
      'doctor.id = :doctorId',
      { doctorId: 4 },
    );
    expect(queryBuilder.skip).toHaveBeenCalledWith(5);
    expect(queryBuilder.take).toHaveBeenCalledWith(5);
  });

  it('rejects reversed date ranges before querying appointment data', async () => {
    await expect(
      service.findMine(21, {
        dateFrom: '2026-10-31',
        dateTo: '2026-10-01',
      }),
    ).rejects.toBeInstanceOf(BadRequestException);
    expect(documentRepository.createQueryBuilder).not.toHaveBeenCalled();
    expect(doctorRepository.findOne).not.toHaveBeenCalled();
  });

  it('rejects appointment statuses missing from the lookup table', async () => {
    await expect(
      service.findMine(21, { status: 'UNKNOWN' }),
    ).rejects.toBeInstanceOf(BadRequestException);
    expect(appointmentRepository.createQueryBuilder).not.toHaveBeenCalled();
  });

  it('returns appointment status options in configured order', async () => {
    statusRepository.find.mockResolvedValue([
      { code: 'PENDING', label: 'Pending', displayOrder: 1 },
      { code: 'CONFIRMED', label: 'Confirmed', displayOrder: 2 },
    ]);

    await expect(service.findStatuses()).resolves.toEqual([
      { code: 'PENDING', label: 'Pending' },
      { code: 'CONFIRMED', label: 'Confirmed' },
    ]);
    expect(statusRepository.find).toHaveBeenCalledWith({
      order: { displayOrder: 'ASC', code: 'ASC' },
    });
  });

  it('rejects doctor accounts without a linked profile', async () => {
    doctorRepository.findOne.mockResolvedValue(null);

    await expect(service.findForDoctorUser(21)).rejects.toBeInstanceOf(
      NotFoundException,
    );
    expect(appointmentRepository.createQueryBuilder).toHaveBeenCalledTimes(1);
    expect(queryBuilder.getManyAndCount).not.toHaveBeenCalled();
  });
});
