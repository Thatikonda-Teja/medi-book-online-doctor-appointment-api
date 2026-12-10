import { ApiPropertyOptional } from '@nestjs/swagger';
import { IsOptional, Matches } from 'class-validator';

export class DoctorFilterDto {
  @ApiPropertyOptional({
    type: Number,
    example: 1,
    description: 'Filter active doctors by department ID',
  })
  @IsOptional()
  @Matches(/^[1-9]\d*$/)
  departmentId?: string;
}
