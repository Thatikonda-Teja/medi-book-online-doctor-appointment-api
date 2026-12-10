import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { RoleResponseDto } from '../../role/dto/role-response.dto';

export class UserResponseDto {
  @ApiProperty({ example: 12 })
  id!: number;

  @ApiProperty({ example: 'Teja' })
  username!: string;

  @ApiProperty({ example: 'teja@example.com' })
  useremail!: string;

  @ApiPropertyOptional({ type: () => [RoleResponseDto] })
  roles?: RoleResponseDto[];
}
