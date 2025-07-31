import { Body, Controller, Get, Post, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiResponse, ApiTags } from '@nestjs/swagger';
import { ProductService } from './product.service';
import { CreateProductDto } from './dto/product.dto';
import { JwtAuthGuard } from 'auth/jwt.guard';
import { RolesGuard } from 'role/roles.guard';
import { Roles } from 'role/roles.decorator';

@Controller('product')
@ApiTags('products')
// @UseGuards(JwtAuthGuard, RolesGuard)
// @ApiBearerAuth() // this is importantIt informs Swagger that this route needs an Authorization: Bearer <token> header.When you click Authorize in Swagger and paste your token, Swagger only includes that token for routes marked with @ApiBearerAuth().
export class ProductController {
  constructor(private readonly product: ProductService) {}

  @UseGuards(JwtAuthGuard, RolesGuard)
  @ApiBearerAuth()
  @Roles('admin')
  @Get('all')
  @ApiResponse({ status: 200, description: 'Product retrived successfully' })
  findAll(){
    return this.product.findAll();
  }

  @Post()
  @ApiResponse({ status: 201, description: 'Product Created successfully' })
  createAll(@Body() dto: CreateProductDto ){
    return this.product.createAll(dto);
  }

}
