import { NestFactory } from '@nestjs/core';
import { AppModule } from './app.module';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import { Logger, ValidationPipe } from '@nestjs/common';
async function bootstrap() {
  const app = await NestFactory.create(AppModule, { rawBody: true });
  const logger = new Logger('Bootstrap');
  app.useGlobalPipes(
    new ValidationPipe({ whitelist: true, forbidNonWhitelisted: true, transform: true }),
  );
  app.enableCors({
    origin: process.env.FRONTEND_URL || 'http://localhost:3000',
  });


  const config = new DocumentBuilder()
    .setTitle('Teja api')
    .setVersion('1.0')
    .setDescription('swagger ')
    .addBearerAuth() // ✅ Add this line
    .build() 
  const document = SwaggerModule.createDocument(app, config);
  SwaggerModule.setup('api', app, document);
  const port = Number(process.env.PORT ?? 3000);
  await app.listen(port);
  const appUrl = `http://localhost:${port}`;
  logger.log(`Application is running at ${appUrl}`);
  logger.log(`Swagger documentation is available at ${appUrl}/api`);
}
bootstrap();
