import { ApiProperty } from '@nestjs/swagger';
import { IsNotEmpty, IsString } from 'class-validator';

export class RoleDto {
  @ApiProperty({ example: 'PATIENT', description: 'Role name' })
  @IsString()
  @IsNotEmpty()
  name!: string;
}
