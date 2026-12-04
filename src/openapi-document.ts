import type { INestApplication } from '@nestjs/common';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import { cleanupOpenApiDoc } from 'nestjs-zod';
import { z } from 'zod';
import { ROUTE_RESPONSES } from './openapi/route-responses.map.js';

const METHODS = ['get', 'post', 'put', 'patch', 'delete'] as const;
// A repeated booking answers 200 instead of 201.
const EXTRA_STATUSES = new Map([['POST /api/v1/appointments', ['200']]]);

export function buildOpenApiDocument(app: INestApplication) {
  const options = new DocumentBuilder()
    .setTitle('Medislot API')
    .setVersion('1.0')
    .build();
  const document = cleanupOpenApiDoc(SwaggerModule.createDocument(app, options));

  for (const [path, item] of Object.entries(document.paths)) {
    for (const method of METHODS) {
      const operation = item[method];
      const key = `${method.toUpperCase()} ${path.replace(/\{(\w+)\}/g, ':$1')}`;
      const schema = ROUTE_RESPONSES.get(key);
      if (!operation || !schema) continue;

      const statuses = [
        ...Object.keys(operation.responses).filter((code) => code.startsWith('2')),
        ...(EXTRA_STATUSES.get(key) ?? []),
      ];
      const content = {
        'application/json': {
          schema: z.toJSONSchema(schema, { target: 'openapi-3.0' }),
        },
      };
      for (const code of statuses) {
        Object.assign(operation.responses, { [code]: { description: '', content } });
      }
    }
  }
  return document;
}
