import { ApiPropertyOptional } from '@nestjs/swagger';
import { IsOptional, Matches } from 'class-validator';

export class AdminAppointmentFilterDto {
  @ApiPropertyOptional({
    type: Number,
    example: 1,
    description: 'Filter appointments by doctor ID',
  })
  @IsOptional()
  @Matches(/^[1-9]\d*$/)
  doctorId?: string;

  @ApiPropertyOptional({
    type: Number,
    example: 12,
    description: 'Filter appointments by patient user ID',
  })
  @IsOptional()
  @Matches(/^[1-9]\d*$/)
  patientId?: string;
}
