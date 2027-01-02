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
import { SetDoctorConsultationFeeDto } from './dto/set-doctor-consultation-fee.dto';
import { DoctorResponseDto } from '../doctor/dto/doctor-response.dto';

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
  @Get('doctors')
  @ApiOperation({ summary: 'List doctors and their configured consultation fees' })
  @ApiOkResponse({ type: DoctorResponseDto, isArray: true })
  findDoctors() {
    return this.adminService.findDoctors();
  }

  @Roles(RoleName.ADMIN)
  @Patch('doctors/:doctorId/consultation-fee')
  @ApiOperation({ summary: 'Set a doctor consultation fee in paise' })
  @ApiOkResponse({ type: DoctorResponseDto })
  setDoctorConsultationFee(
    @Param('doctorId', ParseIntPipe) doctorId: number,
    @Body() dto: SetDoctorConsultationFeeDto,
  ) {
    return this.adminService.setDoctorConsultationFee(
      doctorId,
      dto.consultationFeePaise,
    );
  }

  @Roles(RoleName.ADMIN)
  @Get('payments/refund-attention')
  @ApiOperation({ summary: 'List payments requiring refund follow-up' })
  @ApiOkResponse()
  findRefundAttentionItems() {
    return this.adminService.findRefundAttentionItems();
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
