import { AppointmentController } from './appointment.controller';
import { AppointmentService } from './appointment.service';

describe('AppointmentController', () => {
  it('uses the authenticated patient ID and forwards server-side query filters', () => {
    const appointmentService = {
      findMine: jest.fn(),
    };
    const controller = new AppointmentController(
      appointmentService as unknown as AppointmentService,
    );
    const filters = { doctorName: 'Asha', page: 3 };

    controller.findMine({ user: { userId: 19 } }, filters);

    expect(appointmentService.findMine).toHaveBeenCalledWith(19, filters);
  });

  it('returns appointment status options from the service', () => {
    const statuses = [{ code: 'PENDING', label: 'Pending' }];
    const appointmentService = {
      findStatuses: jest.fn().mockReturnValue(statuses),
    };
    const controller = new AppointmentController(
      appointmentService as unknown as AppointmentService,
    );

    expect(controller.findStatuses()).toBe(statuses);
    expect(appointmentService.findStatuses).toHaveBeenCalledTimes(1);
  });
});

