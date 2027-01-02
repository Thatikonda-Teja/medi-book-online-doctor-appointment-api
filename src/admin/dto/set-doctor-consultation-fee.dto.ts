import { Type } from 'class-transformer';
import { ApiProperty } from '@nestjs/swagger';
import { IsInt, Max, Min } from 'class-validator';

export class SetDoctorConsultationFeeDto {
  @ApiProperty({
    example: 75000,
    description: 'Consultation fee in paise. The minimum supported fee is ₹1.',
  })
  @Type(() => Number)
  @IsInt()
  @Min(100)
  @Max(2147483647)
  consultationFeePaise!: number;
}
