import { ApiProperty } from '@nestjs/swagger';
import { IsNotEmpty, IsString } from 'class-validator';


export class CreateRegisterDto {
  @ApiProperty({ example: 'teja', description: 'username' })
    @IsString()
      @IsNotEmpty()
  username: string;

  @ApiProperty({ example: 'teja123@gmail.com', description: 'useremail' })
    @IsString()
      @IsNotEmpty()
  useremail: string;
  
  @ApiProperty({ example: 'teja123#133', description: 'username' })
    @IsString()
      @IsNotEmpty()
  userpassword: string;
  
  @ApiProperty({ example: '9392001971', description: 'username' })
   @IsString()
     @IsNotEmpty()
  usermobile: string;

  @ApiProperty({ example: 'user', description: 'username' })
   @IsString()
     @IsNotEmpty()
    
  role: string;
  
 
    

}