import {
  ConflictException,
  Injectable,
  InternalServerErrorException,
  UnauthorizedException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { UserService } from '../user/user.service';
import { CreateRegisterDto } from './dto/register.dto';
import { CreateLoginDto } from './dto/login.dto';
import { JwtService } from '@nestjs/jwt';
import * as bcrypt from 'bcryptjs';
import { RoleService } from '../role/role.service';
import { RoleName } from '../role/role-name.enum';
import { randomUUID } from 'crypto';
import { LessThanOrEqual, Repository } from 'typeorm';
import { RevokedToken } from './entity/revoked-token.entity';

@Injectable()
export class AuthService {
  constructor(
    private userService: UserService,
    private jwtService: JwtService,
    private roleService: RoleService,
    @InjectRepository(RevokedToken)
    private revokedTokenRepository: Repository<RevokedToken>,
  ) {}

 
  async createReisterUser(registerUserDto: CreateRegisterDto) {
    const useremail = registerUserDto.useremail.trim().toLowerCase();
    if (await this.userService.findByEmail(useremail)) {
      throw new ConflictException('An account with this email already exists');
    }

    const patientRole = await this.roleService.findByName(RoleName.PATIENT);
    if (!patientRole) {
      throw new InternalServerErrorException('Default PATIENT role is not seeded');
    }

    const user = await this.userService.createUser({
      username: registerUserDto.username.trim(),
      useremail,
      userpassword: registerUserDto.userpassword,
      roles: [patientRole],
    });

    return {
      id: user.id,
      username: user.username,
      useremail: user.useremail,
      roles: [RoleName.PATIENT],
    };
  }

  async createLoginUser(loginUser: CreateLoginDto) {
    const user = await this.userService.findByEmail(
      loginUser.useremail.trim().toLowerCase(),
    );
    if (!user) throw new UnauthorizedException('Invalid credentials');

    const isMatch = await bcrypt.compare(
      loginUser.userpassword,
      user.userpassword,
    );
    if (!isMatch) throw new UnauthorizedException('Invalid credentials');

    const payload = {
      sub: user.id,
      email: user.useremail,
      username: user.username,
      roles: user.roles.map((role) => role.name),
      jti: randomUUID(),
    };

    return {
      access_token: await this.jwtService.signAsync(payload),
      user: {
        id: user.id,
        username: user.username,
        useremail: user.useremail,
        roles: payload.roles,
      },
    };
  }

  async logout(jti: string, expiresAtSeconds: number) {
    const expiresAt = new Date(expiresAtSeconds * 1000);
    await this.revokedTokenRepository.delete({
      expiresAt: LessThanOrEqual(new Date()),
    });
    await this.revokedTokenRepository.insert({ jti, expiresAt });

    return { message: 'Logged out successfully' };
  }

  async isTokenRevoked(jti: string): Promise<boolean> {
    return (await this.revokedTokenRepository.findOneBy({ jti })) !== null;
  }
}
