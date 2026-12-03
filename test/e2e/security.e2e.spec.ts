import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { AppConfig } from '../../src/config/app.config.js';
import { buildOpenApiDocument } from '../../src/openapi-document.js';
import { startTestApp } from '../helpers/test-app.js';

const ORIGIN = 'http://localhost:3000';
const ID = '00000000-0000-4000-8000-000000000000';
const METHODS = ['get', 'post', 'put', 'patch', 'delete'] as const;

const isPublic = (method: string, path: string) =>
  /^\/api\/v1\/(health$|auth\/|assistant\/)/.test(path) ||
  (method === 'get' &&
    /^\/api\/v1\/(specialties|clinics|cities|doctors)(\/|$)/.test(path));

describe('security', () => {
  let context: Awaited<ReturnType<typeof startTestApp>>;

  beforeAll(async () => {
    context = await startTestApp();
  });
  afterAll(() => context?.stop());

  const server = () => context.app.getHttpServer();

  it('requires authentication on every route that is not public', async () => {
    const { paths } = buildOpenApiDocument(context.app);
    const open: string[] = [];
    let checked = 0;

    for (const [path, item] of Object.entries(paths)) {
      for (const method of METHODS) {
        if (!item[method] || isPublic(method, path)) continue;
        const url = path.replace(/\{[^}]+\}/g, ID);
        const { status } = await request(server())[method](url);
        checked += 1;
        if (status !== 401) open.push(`${method} ${path} -> ${status}`);
      }
    }

    expect(checked).toBeGreaterThan(10);
    expect(open).toEqual([]);
  });

  it.each([
    '/auth/login',
    '/auth/refresh',
    '/auth/sign-up',
    '/auth/verify-email',
    '/auth/resend-verification',
    '/auth/forgot-password',
    '/auth/reset-password',
    '/auth/google/start',
    '/auth/google/callback',
    '/appointments',
  ])('throttles POST %s more strictly than the global limit', async (path) => {
    const statuses: number[] = [];
    for (let i = 0; i < 31 && !statuses.includes(429); i += 1) {
      const response = await request(server())
        .post(`/api/v1${path}`)
        .set('Origin', ORIGIN)
        .send({});
      statuses.push(response.status);
    }

    expect(statuses).toContain(429);
  });

  it('limits by the real client IP behind a proxy', async () => {
    const login = (forwardedFor: string) =>
      request(server())
        .post('/api/v1/auth/login')
        .set('Origin', ORIGIN)
        .set('X-Forwarded-For', forwardedFor)
        .send({ email: 'nobody@example.test', password: 'wrong-password' });

    for (let i = 0; i < 10; i += 1) await login('203.0.113.1').expect(401);
    await login('203.0.113.1').expect(429);
    // A value invented by the client, on the left, changes nothing.
    await login('198.51.100.9, 203.0.113.1').expect(429);
    await login('203.0.113.2').expect(401);
  });

  it('sets Secure, HttpOnly and SameSite cookies in production', async () => {
    const config = context.app.get(AppConfig, { strict: false });
    const spy = vi.spyOn(config, 'nodeEnv', 'get').mockReturnValue('production');

    const response = await request(server())
      .post('/api/v1/auth/logout')
      .set('Origin', ORIGIN)
      .expect(204);
    spy.mockRestore();

    const cookies = [response.headers['set-cookie']].flat();
    expect(cookies).toHaveLength(2);
    for (const cookie of cookies) {
      expect(cookie).toMatch(/HttpOnly/);
      expect(cookie).toMatch(/Secure/);
      expect(cookie).toMatch(/SameSite=Lax/);
    }
    expect(cookies.join()).toContain('Path=/api/v1/auth');
  });
});
