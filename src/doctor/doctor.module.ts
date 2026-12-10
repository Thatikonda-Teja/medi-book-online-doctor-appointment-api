import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { DoctorController } from './doctor.controller';
import { DoctorService } from './doctor.service';
import { Doctor } from './entity/doctor.entity';
import { AppointmentModule } from '../appointment/appointment.module';
import { JwtAuthGuard } from '../auth/jwt.guard';
import { RolesGuard } from '../role/roles.guard';

@Module({
  imports: [TypeOrmModule.forFeature([Doctor]), AppointmentModule],
  controllers: [DoctorController],
  providers: [DoctorService, JwtAuthGuard, RolesGuard],
})
export class DoctorModule {}
