import { ApiProperty } from '@nestjs/swagger';
import { IsEmail, IsNotEmpty, IsString } from 'class-validator';

export class CreateLoginDto {
  @ApiProperty({ example: 'teja@example.com' })
  @IsEmail()
  @IsNotEmpty()
  useremail!: string;

  @ApiProperty({ example: 'secure-password-123' })
  @IsString()
  @IsNotEmpty()
  userpassword!: string;
}