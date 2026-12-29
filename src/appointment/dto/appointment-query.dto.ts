import { Transform, Type } from 'class-transformer';
import {
  IsEnum,
  IsDateString,
  IsInt,
  IsOptional,
  IsString,
  Matches,
  Max,
  MaxLength,
  Min,
} from 'class-validator';
import { ApiPropertyOptional } from '@nestjs/swagger';

export enum AppointmentSortBy {
  APPOINTMENT_DATE = 'appointmentDate',
  APPOINTMENT_TIME = 'appointmentTime',
  DOCTOR_NAME = 'doctorName',
  DEPARTMENT_NAME = 'departmentName',
  STATUS = 'status',
}

export enum AppointmentSortOrder {
  ASC = 'ASC',
  DESC = 'DESC',
}

export class AppointmentQueryDto {
  @ApiPropertyOptional({ example: '2026-10-01', format: 'date' })
  @IsOptional()
  @IsDateString({ strict: true })
  @Matches(/^\d{4}-\d{2}-\d{2}$/)
  dateFrom?: string;

  @ApiPropertyOptional({ example: '2026-10-31', format: 'date' })
  @IsOptional()
  @IsDateString({ strict: true })
  @Matches(/^\d{4}-\d{2}-\d{2}$/)
  dateTo?: string;

  @ApiPropertyOptional({ example: '09:00', format: 'time' })
  @IsOptional()
  @Matches(/^([01]\d|2[0-3]):[0-5]\d(?::[0-5]\d)?$/)
  timeFrom?: string;

  @ApiPropertyOptional({ example: '17:00', format: 'time' })
  @IsOptional()
  @Matches(/^([01]\d|2[0-3]):[0-5]\d(?::[0-5]\d)?$/)
  timeTo?: string;

  @ApiPropertyOptional({ example: 'Asha' })
  @IsOptional()
  @Transform(({ value }) =>
    typeof value === 'string' ? value.trim() : value,
  )
  @IsString()
  @MaxLength(100)
  doctorName?: string;

  @ApiPropertyOptional({ example: 'Cardiology' })
  @IsOptional()
  @Transform(({ value }) =>
    typeof value === 'string' ? value.trim() : value,
  )
  @IsString()
  @MaxLength(100)
  departmentName?: string;

  @ApiPropertyOptional({ example: 'PENDING' })
  @IsOptional()
  @Transform(({ value }) =>
    typeof value === 'string' ? value.trim().toUpperCase() : value,
  )
  @IsString()
  @MaxLength(20)
  status?: string;

  @ApiPropertyOptional({ minimum: 1, maximum: 1000000, default: 1 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(1000000)
  page?: number;

  @ApiPropertyOptional({ minimum: 1, maximum: 100, default: 10 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(100)
  limit?: number;

  @ApiPropertyOptional({ enum: AppointmentSortBy, default: AppointmentSortBy.APPOINTMENT_DATE })
  @IsOptional()
  @IsEnum(AppointmentSortBy)
  sortBy?: AppointmentSortBy;

  @ApiPropertyOptional({ enum: AppointmentSortOrder, default: AppointmentSortOrder.DESC })
  @IsOptional()
  @IsEnum(AppointmentSortOrder)
  sortOrder?: AppointmentSortOrder;
}
