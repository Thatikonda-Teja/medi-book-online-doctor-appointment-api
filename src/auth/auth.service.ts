import {
  Injectable,
  UnauthorizedException,
  InternalServerErrorException,
} from '@nestjs/common';
import { User } from 'user/entity/user.entity';
import { UserService } from 'user/user.service';
import { CreateRegisterDto } from './dto/register.dto';
import { CreateLoginDto } from './dto/login.dto';
import { JwtService } from '@nestjs/jwt';
import * as bcrypt from 'bcryptjs';
import { RoleService } from 'role/role.service';

@Injectable()
export class AuthService {
  constructor(
    private userService: UserService,
    private jwtService: JwtService,
    private roleService: RoleService,
  ) {}

 
  async createReisterUser(registeruserdto: CreateRegisterDto): Promise<User> {

    // Get default role
    const defaultRole = await this.roleService.findByName(registeruserdto.role);
    if (!defaultRole) {
      throw new InternalServerErrorException('Default role not found');
    }

    // Assign role and create user
    const newUser = await this.userService.createUser({
      ...registeruserdto,
      roles: [defaultRole], // 💡 Add role to user object
    });

    return newUser;
  }

  // ✅ Login with role validation
  async createLoginUser(loginUser: CreateLoginDto) {
    const user = await this.userService.findByEmail(loginUser.useremail);
    if (!user) throw new UnauthorizedException('Invalid credentials');

    const isMatch = await bcrypt.compare(
      loginUser.userpassword,
      user.userpassword,
    );
    if (!isMatch) throw new UnauthorizedException('Invalid credentials');

    const payload = {
      sub: user.id,
      email: user.useremail,
      roles: user.roles.map((role) => role.name),
    };

    return {
      access_token: await this.jwtService.signAsync(payload),
    };
  }
}
