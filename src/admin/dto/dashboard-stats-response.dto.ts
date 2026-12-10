import { ApiProperty } from '@nestjs/swagger';

export class DashboardStatsResponseDto {
  @ApiProperty({ example: 120 })
  patients!: number;

  @ApiProperty({ example: 8 })
  doctors!: number;

  @ApiProperty({ example: 5 })
  departments!: number;

  @ApiProperty({ example: 240 })
  appointments!: number;
}
