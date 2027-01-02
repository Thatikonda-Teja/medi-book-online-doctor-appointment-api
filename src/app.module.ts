import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';

import { AppController } from './app.controller';
import { AppService } from './app.service';
import { ConfigModule } from '@nestjs/config';
import { UserModule } from './user/user.module';
import { AuthModule } from './auth/auth.module';
import { RoleModule } from './role/role.module';
import { DepartmentModule } from './department/department.module';
import { DoctorModule } from './doctor/doctor.module';
import { AppointmentModule } from './appointment/appointment.module';
import { AdminModule } from './admin/admin.module';
import { PaymentModule } from './payment/payment.module';

@Module({
  imports: [

    // Load .env variables globally
    // eslint-disable-next-line @typescript-eslint/no-unsafe-call, @typescript-eslint/no-unsafe-member-access
    ConfigModule.forRoot({ isGlobal: true }),

    // TypeORM configuration for runtime (NestJS only)
    TypeOrmModule.forRoot({
      type: 'postgres',
      host: process.env.DB_HOST || 'localhost',
      port: parseInt(process.env.DB_PORT || '5432'),
      username: process.env.DB_USER || 'postgres',
      password: (process.env.DB_PASSWORD || '').toString(),
      database: process.env.DB_NAME || 'pb-sol-api',
      entities: [__dirname + '/**/*.entity{.ts,.js}'],
      synchronize: false, // ❗ Migrations handle schema now
      logging: true,
    }),

    UserModule,
    AuthModule,
    RoleModule,
    DepartmentModule,
    DoctorModule,
    AppointmentModule,
    AdminModule,
    PaymentModule,
  ],
  controllers: [AppController],
  providers: [AppService],

})
export class AppModule {}
