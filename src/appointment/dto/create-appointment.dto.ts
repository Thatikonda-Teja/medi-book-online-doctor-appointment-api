import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsDateString,
  IsInt,
  IsOptional,
  IsString,
  Matches,
  MaxLength,
  Min,
} from 'class-validator';

export class CreateAppointmentDto {
  @ApiProperty({ example: 1 })
  @IsInt()
  @Min(1)
  doctorId!: number;

  @ApiProperty({ example: '2026-12-20' })
  @IsDateString()
  appointmentDate!: string;

  @ApiProperty({
    example: '14:30',
    description: '24-hour local time in HH:mm or HH:mm:ss format',
  })
  @Matches(/^([01]\d|2[0-3]):[0-5]\d(?::[0-5]\d)?$/)
  appointmentTime!: string;

  @ApiPropertyOptional({ example: 'Annual check-up' })
  @IsOptional()
  @IsString()
  @MaxLength(1000)
  reason?: string;
}
