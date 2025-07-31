import { ApiProperty } from '@nestjs/swagger';


export class RoleDto {

  @ApiProperty({ example: 'user', description: 'user role ' })
  name: string;
  

}
