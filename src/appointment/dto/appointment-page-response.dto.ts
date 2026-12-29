import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { AppointmentResponseDto } from './appointment-response.dto';

export class AppointmentPaginationDto {
  @ApiProperty({ example: 1 })
  page!: number;

  @ApiProperty({ example: 10 })
  limit!: number;

  @ApiProperty({ example: 42 })
  total!: number;

  @ApiProperty({ example: 5 })
  totalPages!: number;
}

export class PatientAppointmentSummaryDto {
  @ApiProperty({ example: 3 })
  upcomingCount!: number;

  @ApiProperty({ example: 12 })
  pastCount!: number;

  @ApiProperty({ example: 4 })
  documentCount!: number;

  @ApiPropertyOptional({ type: () => AppointmentResponseDto, nullable: true })
  nextAppointment!: AppointmentResponseDto | null;
}

export class DoctorAppointmentSummaryDto {
  @ApiProperty({ example: 42 })
  totalCount!: number;

  @ApiProperty({ example: 5 })
  todayCount!: number;

  @ApiProperty({ example: 2 })
  pendingCount!: number;
}

export class PatientAppointmentPageResponseDto {
  @ApiProperty({ type: () => AppointmentResponseDto, isArray: true })
  data!: AppointmentResponseDto[];

  @ApiProperty({ type: () => AppointmentPaginationDto })
  pagination!: AppointmentPaginationDto;

  @ApiProperty({ type: () => PatientAppointmentSummaryDto })
  summary!: PatientAppointmentSummaryDto;
}

export class DoctorAppointmentPageResponseDto {
  @ApiProperty({ type: () => AppointmentResponseDto, isArray: true })
  data!: AppointmentResponseDto[];

  @ApiProperty({ type: () => AppointmentPaginationDto })
  pagination!: AppointmentPaginationDto;

  @ApiProperty({ type: () => DoctorAppointmentSummaryDto })
  summary!: DoctorAppointmentSummaryDto;
}
