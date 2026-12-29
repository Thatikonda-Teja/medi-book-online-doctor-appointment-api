import * as dotenv from 'dotenv';
dotenv.config();
import 'reflect-metadata';
import { DataSource } from 'typeorm';
import { User } from './user/entity/user.entity';
import { Role } from './role/entity/role.entity';
import { Department } from './department/entity/department.entity';
import { Doctor } from './doctor/entity/doctor.entity';
import { Appointment } from './appointment/entity/appointment.entity';
import { AppointmentDocument } from './appointment/entity/appointment-document.entity';
import { AppointmentStatusRecord } from './appointment/entity/appointment-status.entity';
import { RevokedToken } from './auth/entity/revoked-token.entity';

export default new DataSource({
  type: 'postgres',
  host: process.env.DB_HOST,
  port: parseInt(process.env.DB_PORT || '5432'),
  username: process.env.DB_USER,
  password: process.env.DB_PASSWORD,
  database: process.env.DB_NAME,
  migrations: ['src/migrations/*.ts'],
  entities: [
    User,
    Role,
    Department,
    Doctor,
    Appointment,
    AppointmentDocument,
    AppointmentStatusRecord,
    RevokedToken,
  ],
  synchronize: false,
});
