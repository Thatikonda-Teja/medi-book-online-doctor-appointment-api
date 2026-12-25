import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { AppointmentStatus } from '../appointment-status';
import { DoctorResponseDto } from '../../doctor/dto/doctor-response.dto';
import { AppointmentDocumentResponseDto } from './appointment-document-response.dto';

export class AppointmentPatientResponseDto {
  @ApiProperty({ example: 12 })
  id!: number;

  @ApiProperty({ example: 'Teja' })
  username!: string;

  @ApiProperty({ example: 'teja@example.com' })
  useremail!: string;
}

export class AppointmentResponseDto {
  @ApiProperty({ example: 42 })
  id!: number;

  @ApiProperty({ type: () => AppointmentPatientResponseDto })
  patient!: AppointmentPatientResponseDto;

  @ApiProperty({ type: () => DoctorResponseDto })
  doctor!: DoctorResponseDto;

  @ApiProperty({ example: '2026-12-20', format: 'date' })
  appointmentDate!: string;

  @ApiProperty({ example: '14:30', format: 'time' })
  appointmentTime!: string;

  @ApiPropertyOptional({ example: 'Annual check-up', nullable: true })
  reason!: string | null;

  @ApiProperty({ enum: AppointmentStatus, example: AppointmentStatus.PENDING })
  status!: AppointmentStatus;

  @ApiProperty({ example: '2026-12-01T10:00:00.000Z', format: 'date-time' })
  createdAt!: Date;

  @ApiProperty({ example: '2026-12-01T10:00:00.000Z', format: 'date-time' })
  updatedAt!: Date;

  @ApiProperty({ type: () => AppointmentDocumentResponseDto, isArray: true })
  documents!: AppointmentDocumentResponseDto[];
}
