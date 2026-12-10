import { NotFoundException } from '@nestjs/common';
import { Repository } from 'typeorm';
import { Doctor } from '../doctor/entity/doctor.entity';
import { User } from '../user/entity/user.entity';
import { Appointment } from './entity/appointment.entity';
import { AppointmentService } from './appointment.service';

describe('AppointmentService doctor appointments', () => {
  const queryBuilder = {
    innerJoin: jest.fn(),
    addSelect: jest.fn(),
    innerJoinAndSelect: jest.fn(),
    orderBy: jest.fn(),
    addOrderBy: jest.fn(),
    andWhere: jest.fn(),
    getMany: jest.fn(),
  };
  const appointmentRepository = {
    createQueryBuilder: jest.fn(),
  };
  const doctorRepository = {
    findOne: jest.fn(),
  };
  let service: AppointmentService;

  beforeEach(() => {
    Object.values(queryBuilder).forEach((method) => method.mockReset());
    Object.values(queryBuilder).forEach((method) =>
      method.mockReturnValue(queryBuilder),
    );
    appointmentRepository.createQueryBuilder.mockReset();
    appointmentRepository.createQueryBuilder.mockReturnValue(queryBuilder);
    doctorRepository.findOne.mockReset();
    service = new AppointmentService(
      appointmentRepository as unknown as Repository<Appointment>,
      doctorRepository as unknown as Repository<Doctor>,
      {} as Repository<User>,
    );
  });

  it('filters appointments by the doctor profile linked to the logged-in user', async () => {
    const appointment = { id: 8 } as Appointment;
    doctorRepository.findOne.mockResolvedValue({ id: 4 });
    queryBuilder.getMany.mockResolvedValue([appointment]);

    await expect(service.findForDoctorUser(21)).resolves.toEqual([appointment]);

    expect(doctorRepository.findOne).toHaveBeenCalledWith({
      where: { user: { id: 21 } },
    });
    expect(queryBuilder.andWhere).toHaveBeenCalledWith(
      'doctor.id = :doctorId',
      { doctorId: 4 },
    );
  });

  it('rejects doctor accounts without a linked profile', async () => {
    doctorRepository.findOne.mockResolvedValue(null);

    await expect(service.findForDoctorUser(21)).rejects.toBeInstanceOf(
      NotFoundException,
    );
    expect(appointmentRepository.createQueryBuilder).not.toHaveBeenCalled();
  });
});
