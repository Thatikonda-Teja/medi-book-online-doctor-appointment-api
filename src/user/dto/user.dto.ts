import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsArray,
  IsEmail,
  IsNotEmpty,
  IsOptional,
  IsString,
  MinLength,
} from 'class-validator';
import { RoleResponseDto } from '../../role/dto/role-response.dto';
import { Role } from '../../role/entity/role.entity';

export class CreateUserDto {
  @ApiProperty({ example: 'Teja', description: 'Display name' })
  @IsNotEmpty()
  @IsString()
  username!: string;

  @ApiProperty({
    example: 'teja@example.com',
    description: 'Unique account email',
  })
  @IsNotEmpty()
  @IsEmail()
  useremail!: string;

  @ApiProperty({
    example: 'secure-password-123',
    description: 'Password; stored as a bcrypt hash',
    minLength: 8,
    writeOnly: true,
  })
  @IsNotEmpty()
  @IsString()
  @MinLength(8)
  userpassword!: string;

  @ApiPropertyOptional({
    type: () => [RoleResponseDto],
    description: 'Existing role records to assign to this user',
  })
  @IsOptional()
  @IsArray()
  roles?: Role[];
}
