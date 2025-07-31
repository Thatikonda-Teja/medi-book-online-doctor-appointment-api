import { ApiProperty } from '@nestjs/swagger';



export class CreateCategoryDto{
  @ApiProperty({ example: 1, description: 'category id' })

  id: number;

  @ApiProperty({ example: 'men', description: 'category name' })
  name: string ;
 
}