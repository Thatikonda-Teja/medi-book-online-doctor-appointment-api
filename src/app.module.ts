import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';

import { AppController } from './app.controller';
import { AppService } from './app.service';
import { CategoryModule } from './category/category.module';
import { ProductModule } from './product/product.module';
import { ConfigModule } from '@nestjs/config';
import { UserModule } from './user/user.module';
import { AuthModule } from './auth/auth.module';
import { RoleModule } from './role/role.module';


@Module({
  imports: [

    // Load .env variables globally
    // eslint-disable-next-line @typescript-eslint/no-unsafe-call, @typescript-eslint/no-unsafe-member-access
    ConfigModule.forRoot({ isGlobal: true }),

    // TypeORM configuration for runtime (NestJS only)
    TypeOrmModule.forRoot({
      type: 'postgres',
      host: process.env.DB_HOST || 'localhost',
      port: parseInt(process.env.DB_PORT || '5432'),
      username: process.env.DB_USERNAME || 'postgres',
      password: (process.env.DB_PASSWORD || '').toString(),
      database: process.env.DB_NAME || 'ecom-api',
      entities: [__dirname + '/**/*.entity{.ts,.js}'],
      synchronize: false, // ❗ Migrations handle schema now
      logging: true,
    }),

    CategoryModule,
    ProductModule,
    UserModule,
    AuthModule,
    RoleModule,
  ],
  controllers: [AppController],
  providers: [AppService],

})
export class AppModule {}
