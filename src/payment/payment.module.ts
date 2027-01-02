import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { JwtAuthGuard } from '../auth/jwt.guard';
import { Appointment } from '../appointment/entity/appointment.entity';
import { Doctor } from '../doctor/entity/doctor.entity';
import { User } from '../user/entity/user.entity';
import { AppointmentStatusRecord } from '../appointment/entity/appointment-status.entity';
import { RolesGuard } from '../role/roles.guard';
import { PaymentController } from './payment.controller';
import { PaymentService } from './payment.service';

@Module({
  imports: [
    TypeOrmModule.forFeature([
      Appointment,
      AppointmentStatusRecord,
      Doctor,
      User,
    ]),
  ],
  controllers: [PaymentController],
  providers: [PaymentService, JwtAuthGuard, RolesGuard],
  exports: [PaymentService],
})
export class PaymentModule {}
