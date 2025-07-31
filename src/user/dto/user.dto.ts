import { ApiProperty } from '@nestjs/swagger';
import { IsEmail, IsNotEmpty, IsString } from 'class-validator';
import { Role } from 'role/entity/role.entity';

export class CreateUserDto {
  @IsNotEmpty()
  @IsString()
  @ApiProperty({ example: 'teja', description: 'username' })
  username: string;
  @ApiProperty({
    example: 'tejathatikonda2002@gmail.com',
    description: 'username',
  })
  @IsNotEmpty()
  @IsEmail()
  useremail: string;

  @ApiProperty({ example: 'teja123', description: 'username' })
  @IsNotEmpty()
  @IsString()
  userpassword: string;

  roles?: Role[];
}
