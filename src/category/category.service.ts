import { Injectable } from '@nestjs/common';

import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm/repository/Repository';
import { CreateCategoryDto } from './dto/category.dto';
import { Category } from './category.entity';

@Injectable()
export class CategoryService {
  constructor(
    @InjectRepository(Category)
    private catRepo: Repository<Category>,
  ) {}


  async findAll(): Promise<Category[]> {
    return await this.catRepo.find();
  }

  async createAll(categoryDto: CreateCategoryDto): Promise<Category> {
    return await this.catRepo.save(categoryDto)

  }
}




