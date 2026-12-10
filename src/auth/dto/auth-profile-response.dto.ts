import { ApiProperty } from '@nestjs/swagger';

export class AuthProfileResponseDto {
  @ApiProperty({ example: 12 })
  userId!: number;

  @ApiProperty({ example: 'teja@example.com' })
  email!: string;

  @ApiProperty({ example: 'Teja' })
  username!: string;

  @ApiProperty({ type: [String], example: ['PATIENT'] })
  roles!: string[];
}
