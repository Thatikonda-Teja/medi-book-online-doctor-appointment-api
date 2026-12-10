import { validate } from 'class-validator';
import { CreateAppointmentDto } from './create-appointment.dto';

describe('CreateAppointmentDto', () => {
  const createDto = (appointmentTime: string) =>
    Object.assign(new CreateAppointmentDto(), {
      doctorId: 1,
      appointmentDate: '2026-12-20',
      appointmentTime,
    });

  it.each(['14:30', '14:30:15'])(
    'accepts a valid appointment time %s',
    async (appointmentTime) => {
      await expect(validate(createDto(appointmentTime))).resolves.toHaveLength(0);
    },
  );

  it('rejects invalid 24-hour times', async () => {
    const errors = await validate(createDto('25:61'));

    expect(errors.map(({ property }) => property)).toContain('appointmentTime');
  });
});
