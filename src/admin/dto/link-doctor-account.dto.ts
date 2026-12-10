import { Type } from 'class-transformer';
import { ApiProperty } from '@nestjs/swagger';
import { IsInt, Min } from 'class-validator';

export class LinkDoctorAccountDto {
  @ApiProperty({ example: 12, description: 'ID of the user with the DOCTOR role' })
  @Type(() => Number)
  @IsInt()
  @Min(1)
  userId: number;
}
