import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { buildOpenApiDocument } from '../../src/openapi-document.js';
import { ROUTE_RESPONSES } from '../../src/openapi/route-responses.map.js';
import { startTestApp } from '../helpers/test-app.js';

const METHODS = ['get', 'post', 'put', 'patch', 'delete'] as const;

describe('OpenAPI responses', () => {
  let context: Awaited<ReturnType<typeof startTestApp>>;

  beforeAll(async () => {
    context = await startTestApp();
  });
  afterAll(() => context?.stop());

  function successResponses() {
    const { paths } = buildOpenApiDocument(context.app);
    return Object.entries(paths).flatMap(([path, item]) =>
      METHODS.flatMap((method) =>
        Object.entries(item[method]?.responses ?? {})
          .filter(([code]) => code.startsWith('2') && code !== '204')
          .map(([code, response]) => ({
            key: `${method.toUpperCase()} ${path.replace(/\{(\w+)\}/g, ':$1')}`,
            code,
            response,
          })),
      ),
    );
  }

  it('gives every success response a body schema', () => {
    const missing = successResponses()
      .filter(({ response }) => !JSON.stringify(response).includes('"schema"'))
      .map(({ key, code }) => `${key} ${code}`);

    expect(missing).toEqual([]);
  });

  it('has no schema for a route that does not exist', () => {
    const documented = new Set(successResponses().map(({ key }) => key));

    expect([...ROUTE_RESPONSES.keys()].filter((key) => !documented.has(key))).toEqual([]);
  });
});
