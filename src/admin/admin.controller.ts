import {
  Controller,
  Get,
  Param,
  ParseIntPipe,
  Patch,
  Query,
  UseGuards,
  Body,
} from '@nestjs/common';
import { JwtAuthGuard } from '../auth/jwt.guard';
import { Roles } from '../role/roles.decorator';
import { RoleName } from '../role/role-name.enum';
import { RolesGuard } from '../role/roles.guard';
import {
  ApiBearerAuth,
  ApiOkResponse,
  ApiOperation,
  ApiQuery,
  ApiTags,
} from '@nestjs/swagger';
import { UserResponseDto } from '../user/dto/user-response.dto';
import { AppointmentResponseDto } from '../appointment/dto/appointment-response.dto';
import { AdminAppointmentFilterDto } from './dto/admin-appointment-filter.dto';
import { DashboardStatsResponseDto } from './dto/dashboard-stats-response.dto';
import { AdminService } from './admin.service';
import { LinkDoctorAccountDto } from './dto/link-doctor-account.dto';

@ApiTags('Admin')
@ApiBearerAuth()
@Controller('admin')
@UseGuards(JwtAuthGuard, RolesGuard)
export class AdminController {
  constructor(private readonly adminService: AdminService) {}
  @Roles(RoleName.ADMIN)
  @Get('dashboard/stats')
  @ApiOperation({ summary: 'Get admin dashboard counts' })
  @ApiOkResponse({ type: DashboardStatsResponseDto })
  getDashboardStats() {
    return this.adminService.getDashboardStats();
  }
  @Roles(RoleName.ADMIN)
  @Get('patients')
  @ApiOperation({ summary: 'List patient accounts without password hashes' })
  @ApiOkResponse({ type: UserResponseDto, isArray: true })
  findPatients() {
    return this.adminService.findPatients();
  }

  @Roles(RoleName.ADMIN)
  @Patch('doctors/:doctorId/account')
  @ApiOperation({ summary: 'Link a doctor profile to a DOCTOR user account' })
  linkDoctorAccount(
    @Param('doctorId', ParseIntPipe) doctorId: number,
    @Body() dto: LinkDoctorAccountDto,
  ) {
    return this.adminService.linkDoctorAccount(doctorId, dto.userId);
  }

  @Roles(RoleName.ADMIN)
  @Get('appointments')
  @ApiOperation({ summary: 'List appointments with optional patient and doctor filters' })
  @ApiQuery({ name: 'doctorId', required: false, type: Number, example: 1 })
  @ApiQuery({ name: 'patientId', required: false, type: Number, example: 12 })
  @ApiOkResponse({ type: AppointmentResponseDto, isArray: true })
  findAppointments(@Query() filters: AdminAppointmentFilterDto) {
    return this.adminService.findAppointments(filters);
  }
}
