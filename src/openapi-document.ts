import type { INestApplication } from '@nestjs/common';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import { cleanupOpenApiDoc } from 'nestjs-zod';

export function buildOpenApiDocument(app: INestApplication) {
  const options = new DocumentBuilder()
    .setTitle('Medislot API')
    .setVersion('1.0')
    .build();
  return cleanupOpenApiDoc(SwaggerModule.createDocument(app, options));
}
