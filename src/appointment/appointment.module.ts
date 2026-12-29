import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { JwtAuthGuard } from '../auth/jwt.guard';
import { RolesGuard } from '../role/roles.guard';
import { Doctor } from '../doctor/entity/doctor.entity';
import { User } from '../user/entity/user.entity';
import { AppointmentController } from './appointment.controller';
import { AppointmentService } from './appointment.service';
import { Appointment } from './entity/appointment.entity';
import { AppointmentDocument } from './entity/appointment-document.entity';
import { AppointmentStatusRecord } from './entity/appointment-status.entity';

@Module({
  imports: [
    TypeOrmModule.forFeature([
      Appointment,
      AppointmentDocument,
      AppointmentStatusRecord,
      Doctor,
      User,
    ]),
  ],
  controllers: [AppointmentController],
  providers: [AppointmentService, JwtAuthGuard, RolesGuard],
  exports: [AppointmentService],
})
export class AppointmentModule {}
