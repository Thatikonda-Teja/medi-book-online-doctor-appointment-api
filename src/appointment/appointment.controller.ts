import {
  BadRequestException,
  Body,
  Controller,
  Get,
  Header,
  Param,
  ParseIntPipe,
  Post,
  Query,
  Request,
  StreamableFile,
  UploadedFile,
  UseGuards,
  UseInterceptors,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import {
  ApiBearerAuth,
  ApiBody,
  ApiCreatedResponse,
  ApiConsumes,
  ApiOkResponse,
  ApiOperation,
  ApiProduces,
  ApiTags,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';
import { JwtAuthGuard } from '../auth/jwt.guard';
import { Roles } from '../role/roles.decorator';
import { RolesGuard } from '../role/roles.guard';
import { RoleName } from '../role/role-name.enum';
import { CreateAppointmentDto } from './dto/create-appointment.dto';
import { AppointmentResponseDto } from './dto/appointment-response.dto';
import {
  AppointmentDocumentUpload,
  AppointmentService,
} from './appointment.service';
import { AppointmentDocumentResponseDto } from './dto/appointment-document-response.dto';
import { AppointmentQueryDto } from './dto/appointment-query.dto';
import { PatientAppointmentPageResponseDto } from './dto/appointment-page-response.dto';
import { AppointmentStatusResponseDto } from './dto/appointment-status-response.dto';

const MAX_DOCUMENT_SIZE = 10 * 1024 * 1024;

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
    description:
      'The patient ID is read from the JWT and must not be sent in the request body.',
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
  @ApiOperation({
    summary: 'List appointments belonging to the authenticated patient',
  })
  @ApiOkResponse({ type: PatientAppointmentPageResponseDto })
  @ApiUnauthorizedResponse({ description: 'Missing or invalid JWT' })
  findMine(
    @Request() request: AuthenticatedRequest,
    @Query() filters: AppointmentQueryDto,
  ) {
    return this.appointmentService.findMine(request.user.userId, filters);
  }

  @Get('statuses')
  @Roles(RoleName.PATIENT, RoleName.DOCTOR, RoleName.ADMIN)
  @ApiOperation({ summary: 'List appointment statuses available for filtering' })
  @ApiOkResponse({ type: AppointmentStatusResponseDto, isArray: true })
  findStatuses() {
    return this.appointmentService.findStatuses();
  }

  @Post(':appointmentId/documents')
  @Roles(RoleName.PATIENT)
  @UseInterceptors(
    FileInterceptor('file', { limits: { fileSize: MAX_DOCUMENT_SIZE } }),
  )
  @ApiOperation({ summary: 'Upload a report to the patient’s appointment' })
  @ApiConsumes('multipart/form-data')
  @ApiBody({
    schema: {
      type: 'object',
      properties: { file: { type: 'string', format: 'binary' } },
      required: ['file'],
    },
  })
  @ApiCreatedResponse({ type: AppointmentDocumentResponseDto })
  uploadDocument(
    @Request() request: AuthenticatedRequest,
    @Param('appointmentId', ParseIntPipe) appointmentId: number,
    @UploadedFile() file?: AppointmentDocumentUpload,
  ) {
    if (!file) {
      throw new BadRequestException('A report file is required');
    }

    return this.appointmentService.uploadDocument(
      request.user.userId,
      appointmentId,
      file,
      file.fileType
    );
  }

  @Get(':appointmentId/documents')
  @Roles(RoleName.PATIENT)
  @ApiOperation({ summary: 'List reports for the patient’s appointment' })
  @ApiOkResponse({ type: AppointmentDocumentResponseDto, isArray: true })
  findAppointmentDocuments(
    @Request() request: AuthenticatedRequest,
    @Param('appointmentId', ParseIntPipe) appointmentId: number,
  ) {
    return this.appointmentService.findAppointmentDocuments(
      request.user.userId,
      appointmentId,
    );
  }

  @Get(':appointmentId/documents/:documentId/download')
  @Roles(RoleName.PATIENT)
  @Header('Cache-Control', 'private, no-store')
  @Header('X-Content-Type-Options', 'nosniff')
  @ApiOperation({ summary: 'Download a report from the patient’s appointment' })
  @ApiProduces('application/pdf', 'image/png', 'image/jpeg')
  findAppointmentDocument(
    @Request() request: AuthenticatedRequest,
    @Param('appointmentId', ParseIntPipe) appointmentId: number,
    @Param('documentId', ParseIntPipe) documentId: number,
  ) {
    return this.appointmentService
      .findAppointmentDocument(request.user.userId, appointmentId, documentId)
      .then(
        (document) =>
          new StreamableFile(document.content, {
            type: document.mimeType,
            disposition: `attachment; filename*=UTF-8''${encodeURIComponent(document.originalName)}`,
          }),
      );
  }
}
