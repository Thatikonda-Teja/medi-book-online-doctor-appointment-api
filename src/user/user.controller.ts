import { Body, Controller, Get, Post, UseGuards } from '@nestjs/common';
import { CreateUserDto } from './dto/user.dto';
import { UserService } from './user.service';
import { JwtAuthGuard } from '../auth/jwt.guard';
import { RolesGuard } from '../role/roles.guard';
import { Roles } from '../role/roles.decorator';
import { RoleName } from '../role/role-name.enum';
import {
  ApiBearerAuth,
  ApiCreatedResponse,
  ApiOkResponse,
  ApiOperation,
  ApiTags,
} from '@nestjs/swagger';
import { UserResponseDto } from './dto/user-response.dto';

@ApiTags('Users')
@ApiBearerAuth()
@Controller('user')
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles(RoleName.ADMIN)
export class UserController {
  constructor(private readonly userService: UserService) {}

  @Post()
  @ApiOperation({ summary: 'Create a user account' })
  @ApiCreatedResponse({ type: UserResponseDto })
  async create(@Body() userDto: CreateUserDto) {
    const user = await this.userService.createUser(userDto);
    const { userpassword: _password, ...safeUser } = user;
    return safeUser;
  }

  @Get()
  @ApiOperation({ summary: 'List user accounts without password hashes' })
  @ApiOkResponse({ type: UserResponseDto, isArray: true })
  async find() {
    const users = await this.userService.findUser();
    return users.map(({ userpassword: _password, ...user }) => user);
  }
}
