import { Module } from '@nestjs/common';
import { AuthController } from './auth.controller';
import { AuthService } from './auth.service';

import { UserModule } from 'user/user.module';
import { PassportModule } from '@nestjs/passport';
import { JwtModule } from '@nestjs/jwt';
import { JwtStrategy } from './jwt.strategy';
import { ConfigModule } from '@nestjs/config';
import { TypeOrmModule } from '@nestjs/typeorm';
import { RoleModule } from 'role/role.module';

@Module({
  imports: [
    TypeOrmModule.forFeature([]), // any entities you use in auth module
    ConfigModule.forRoot({ isGlobal: true }),  // makes .env variables available globally.
    UserModule,
    PassportModule,
    RoleModule,
    JwtModule.register({
      secret: process.env.JWT_SECRET, // Use process.env.JWT_SECRET in real apps
      signOptions: { expiresIn: '5min' },
    }),
  
  ],
  controllers: [AuthController],
  providers: [AuthService, JwtStrategy],
})
export class AuthModule {}
