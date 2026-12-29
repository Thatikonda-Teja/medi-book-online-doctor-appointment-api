import { ApiProperty } from '@nestjs/swagger';

export class AppointmentStatusResponseDto {
  @ApiProperty({ example: 'PENDING' })
  code!: string;

  @ApiProperty({ example: 'Pending' })
  label!: string;
}
