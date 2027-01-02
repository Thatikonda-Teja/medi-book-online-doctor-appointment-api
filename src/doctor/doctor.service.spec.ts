import { NotFoundException } from '@nestjs/common';
import { Repository } from 'typeorm';
import { Doctor } from './entity/doctor.entity';
import { DoctorService } from './doctor.service';

describe('DoctorService', () => {
  const doctorRepository = {
    findOne: jest.fn(),
  };
  let service: DoctorService;

  beforeEach(() => {
    jest.clearAllMocks();
    service = new DoctorService(
      doctorRepository as unknown as Repository<Doctor>,
    );
  });

  it('returns the linked doctor profile with its department', async () => {
    const doctor = { id: 3, consultationFeePaise: 75000 };
    doctorRepository.findOne.mockResolvedValue(doctor);

    await expect(service.findForUser(21)).resolves.toBe(doctor);
    expect(doctorRepository.findOne).toHaveBeenCalledWith({
      where: { user: { id: 21 } },
      relations: { department: true },
    });
  });

  it('reports when the account has no linked doctor profile', async () => {
    doctorRepository.findOne.mockResolvedValue(null);

    await expect(service.findForUser(21)).rejects.toBeInstanceOf(
      NotFoundException,
    );
  });
});
