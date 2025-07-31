import { Body, Controller, Get, Post, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiResponse, ApiTags } from '@nestjs/swagger';
import { CreateCategoryDto } from './dto/category.dto';
import { CategoryService } from './category.service';
import { JwtAuthGuard } from 'auth/jwt.guard';
import { RolesGuard } from 'role/roles.guard';
import { Roles } from 'role/roles.decorator';

@Controller('category')

@ApiTags('Categories')
export class CategoryController {
  constructor(private readonly categorySrevice: CategoryService) {}

  @UseGuards(JwtAuthGuard, RolesGuard)
  @ApiBearerAuth()
  @Roles('admin')
  @Get('all')
  @ApiResponse({ status: 200, description: 'ok' })
  findAll() {
    return this.categorySrevice.findAll()
}

  @UseGuards(JwtAuthGuard, RolesGuard)
  @ApiBearerAuth()
  @Roles('seller')
  @Post('all')
  @ApiResponse({ status: 201, description: 'category created successfully' })
  async create(@Body() dto: CreateCategoryDto) {
    return await this.categorySrevice.createAll(dto)

}
}



