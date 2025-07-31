import { NestFactory } from '@nestjs/core';
import { AppModule } from './app.module';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
// import * as dotenv from 'dotenv';
// dotenv.config();
async function bootstrap() {
  

  const app = await NestFactory.create(AppModule);


  const config = new DocumentBuilder()
    .setTitle('Teja api')
    .setVersion('1.0')
    .setDescription('swagger ')
    .addBearerAuth() // ✅ Add this line
    .build() 
  const document = SwaggerModule.createDocument(app, config);
  SwaggerModule.setup('teja', app, document)
  await app.listen(process.env.PORT ?? 3000);
}
bootstrap();
