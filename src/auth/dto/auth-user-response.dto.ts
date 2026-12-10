import { ApiProperty } from '@nestjs/swagger';

export class AuthUserResponseDto {
  @ApiProperty({ example: 12 })
  id!: number;

  @ApiProperty({ example: 'Teja' })
  username!: string;

  @ApiProperty({ example: 'teja@example.com' })
  useremail!: string;

  @ApiProperty({ type: [String], example: ['PATIENT'] })
  roles!: string[];
}
