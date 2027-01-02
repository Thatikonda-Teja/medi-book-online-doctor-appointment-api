import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { AppointmentModule } from '../appointment/appointment.module';
import { Department } from '../department/entity/department.entity';
import { Doctor } from '../doctor/entity/doctor.entity';
import { User } from '../user/entity/user.entity';
import { JwtAuthGuard } from '../auth/jwt.guard';
import { RolesGuard } from '../role/roles.guard';
import { AdminController } from './admin.controller';
import { AdminService } from './admin.service';
import { PaymentModule } from '../payment/payment.module';

@Module({
  imports: [
    TypeOrmModule.forFeature([User, Doctor, Department]),
    AppointmentModule,
    PaymentModule,
  ],
  controllers: [AdminController],
  providers: [AdminService, JwtAuthGuard, RolesGuard],
})
export class AdminModule {}
