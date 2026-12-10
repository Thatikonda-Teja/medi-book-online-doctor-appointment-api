import { Body, Controller, Get, Post, Request, UseGuards } from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiCreatedResponse,
  ApiOkResponse,
  ApiOperation,
  ApiTags,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';
import { JwtAuthGuard } from '../auth/jwt.guard';
import { Roles } from '../role/roles.decorator';
import { RolesGuard } from '../role/roles.guard';
import { RoleName } from '../role/role-name.enum';
import { CreateAppointmentDto } from './dto/create-appointment.dto';
import { AppointmentResponseDto } from './dto/appointment-response.dto';
import { AppointmentService } from './appointment.service';

interface AuthenticatedRequest {
  user: { userId: number };
}

@ApiTags('Appointments')
@ApiBearerAuth()
@Controller('appointments')
@UseGuards(JwtAuthGuard, RolesGuard)
export class AppointmentController {
  constructor(private readonly appointmentService: AppointmentService) {}

  @Post()
  @Roles(RoleName.PATIENT)
  @ApiOperation({
    summary: 'Book an appointment for the authenticated patient',
    description: 'The patient ID is read from the JWT and must not be sent in the request body.',
  })
  @ApiCreatedResponse({ type: AppointmentResponseDto })
  @ApiUnauthorizedResponse({ description: 'Missing or invalid JWT' })
  create(
    @Request() request: AuthenticatedRequest,
    @Body() dto: CreateAppointmentDto,
  ) {
    return this.appointmentService.create(request.user.userId, dto);
  }

  @Get('my')
  @Roles(RoleName.PATIENT)
  @ApiOperation({ summary: 'List appointments belonging to the authenticated patient' })
  @ApiOkResponse({ type: AppointmentResponseDto, isArray: true })
  @ApiUnauthorizedResponse({ description: 'Missing or invalid JWT' })
  findMine(@Request() request: AuthenticatedRequest) {
    return this.appointmentService.findMine(request.user.userId);
  }
}
