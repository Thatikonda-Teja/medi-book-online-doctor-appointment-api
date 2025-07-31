import * as dotenv from 'dotenv';
dotenv.config();
import 'reflect-metadata';
import { DataSource } from 'typeorm';
import { Category } from 'category/category.entity';
import { Product } from 'product/product.entity';
import { User } from 'user/entity/user.entity';
import { Role } from 'role/entity/role.entity';



export default new DataSource({
  type: 'postgres',
  host: process.env.DB_HOST,
  port: parseInt(process.env.DB_PORT || '5432'),
  username: process.env.DB_USERNAME,
  password: process.env.DB_PASSWORD,
  database: process.env.DB_NAME,
  migrations: ['src/migrations/*.ts'],
  entities: [User, Category, Product, Role],
  synchronize: false,


});

  
