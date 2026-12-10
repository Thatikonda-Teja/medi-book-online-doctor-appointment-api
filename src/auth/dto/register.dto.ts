import { ApiProperty } from '@nestjs/swagger';
import { IsEmail, IsNotEmpty, IsString, MinLength } from 'class-validator';

export class CreateRegisterDto {
  @ApiProperty({ example: 'Teja' })
  @IsString()
  @IsNotEmpty()
  username!: string;

  @ApiProperty({ example: 'teja@example.com' })
  @IsEmail()
  @IsNotEmpty()
  useremail!: string;

  @ApiProperty({ example: 'secure-password-123' })
  @IsString()
  @MinLength(8)
  userpassword!: string;
}