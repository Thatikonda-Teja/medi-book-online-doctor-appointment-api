import { ApiProperty } from '@nestjs/swagger';

export class CreateProductDto{
  // @ApiProperty({ example: 1, description: 'product id' })

  // id: number;
 
  @ApiProperty({ example: 'bag', description: 'product name' })


  name: string ;
  @ApiProperty({ example: 500, description: 'product price' })
  price: number;

}
//   @ApiProperty({ example: '1', description: 'product category' })
//   category: number
 