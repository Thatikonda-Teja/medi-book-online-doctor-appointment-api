import { Controller, Get, Query, Request, UseGuards } from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiOkResponse,
  ApiOperation,
  ApiQuery,
  ApiTags,
} from '@nestjs/swagger';
import { DoctorService } from './doctor.service';
import { DoctorResponseDto } from './dto/doctor-response.dto';
import { DoctorFilterDto } from './dto/doctor-filter.dto';
import { AppointmentService } from '../appointment/appointment.service';
import { AppointmentQueryDto } from '../appointment/dto/appointment-query.dto';
import { DoctorAppointmentPageResponseDto } from '../appointment/dto/appointment-page-response.dto';
import { JwtAuthGuard } from '../auth/jwt.guard';
import { RolesGuard } from '../role/roles.guard';
import { Roles } from '../role/roles.decorator';
import { RoleName } from '../role/role-name.enum';

interface AuthenticatedRequest {
  user: { userId: number };
}

@ApiTags('Doctors')
@Controller('doctors')
export class DoctorController {
  constructor(
    private readonly doctorService: DoctorService,
    private readonly appointmentService: AppointmentService,
  ) {}

  @Get()
  @ApiOperation({ summary: 'List active doctors, optionally filtered by department' })
  @ApiQuery({
    name: 'departmentId',
    required: false,
    type: Number,
    example: 1,
  })
  @ApiOkResponse({ type: DoctorResponseDto, isArray: true })
  findActive(@Query() filters: DoctorFilterDto) {
    return this.doctorService.findActive(filters.departmentId);
  }

  @Get('me')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(RoleName.DOCTOR)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Get the signed-in doctor profile and consultation fee' })
  @ApiOkResponse({ type: DoctorResponseDto })
  findMyProfile(@Request() request: AuthenticatedRequest) {
    return this.doctorService.findForUser(request.user.userId);
  }

  @Get('me/appointments')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(RoleName.DOCTOR)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'List appointments assigned to the signed-in doctor' })
  @ApiOkResponse({ type: DoctorAppointmentPageResponseDto })
  findMyAppointments(
    @Request() request: AuthenticatedRequest,
    @Query() filters: AppointmentQueryDto,
  ) {
    return this.appointmentService.findForDoctorUser(
      request.user.userId,
      filters,
    );
  }
}
