import { Body, Controller, Get, Post, UseGuards } from '@nestjs/common';
import { RoleService } from './role.service';
import { RoleDto } from './dto/role.dto';
import { JwtAuthGuard } from '../auth/jwt.guard';
import { RolesGuard } from './roles.guard';
import { Roles } from './roles.decorator';
import { RoleName } from './role-name.enum';
import {
  ApiBearerAuth,
  ApiCreatedResponse,
  ApiOkResponse,
  ApiOperation,
  ApiTags,
} from '@nestjs/swagger';
import { RoleResponseDto } from './dto/role-response.dto';

@ApiTags('Roles')
@ApiBearerAuth()
@Controller('roles')
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles(RoleName.ADMIN)
export class RoleController {
  constructor(private readonly roleService: RoleService) {}

  @Get()
  @ApiOperation({ summary: 'List available role records' })
  @ApiOkResponse({ type: RoleResponseDto, isArray: true })
  getAll() {
    return this.roleService.findAll();
  }

  @Post()
  @ApiOperation({ summary: 'Create a role record' })
  @ApiCreatedResponse({ type: RoleResponseDto })
  create(@Body() body: RoleDto) {
    return this.roleService.createRole(body);
  }
}
