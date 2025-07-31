import { Body, Controller, Get, Post } from '@nestjs/common';
import { RoleService } from './role.service';
import { RoleDto } from './dto/role.dto';

@Controller('roles')
export class RoleController {
  constructor(private readonly roleService: RoleService) {}

  @Get()
  getAll() {
    return this.roleService.findAll();
  }

  @Post()
  create(@Body() body: RoleDto) {
    return this.roleService.createRole(body);
  }
}
