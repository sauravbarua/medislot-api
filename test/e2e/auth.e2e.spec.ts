import { createHash, randomUUID } from 'node:crypto';
import { JwtService } from '@nestjs/jwt';
import { eq } from 'drizzle-orm';
import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { refreshTokens, users } from '../../src/database/schema/index.js';
import { PasswordService } from '../../src/modules/auth/password.service.js';
import { RefreshTokenService } from '../../src/modules/auth/refresh-token.service.js';
import { insertDoctor, insertUser } from '../factories/data.factory.js';
import { createAuthHelpers } from '../helpers/auth.js';
import { startTestApp } from '../helpers/test-app.js';

const ORIGIN = 'http://localhost:3000';
const PASSWORD = 'correct horse battery';

describe('authentication', () => {
  let context: Awaited<ReturnType<typeof startTestApp>>;
  let auth: ReturnType<typeof createAuthHelpers>;
  let passwordHash: string;

  beforeAll(async () => {
    context = await startTestApp();
    auth = createAuthHelpers(context.app);
    passwordHash = await context.app
      .get(PasswordService, { strict: false })
      .hash(PASSWORD);
  });
  afterAll(() => context?.stop());

  const http = () => request(context.app.getHttpServer());

  const account = async (options: Parameters<typeof insertUser>[1] = {}) => {
    const email = `${randomUUID()}@example.test`;
    const id = await insertUser(context.db, { ...options, email, passwordHash });
    return { id, email };
  };

  const login = (email: string, password = PASSWORD, origin = ORIGIN) =>
    http().post('/api/v1/auth/login').set('Origin', origin).send({ email, password });

  const post = (path: 'refresh' | 'logout', token: string) =>
    http()
      .post(`/api/v1/auth/${path}`)
      .set('Origin', ORIGIN)
      .set('Cookie', `refresh_token=${token}`);

  const newRefreshToken = async () => {
    const { id } = await account();
    return context.app.get(RefreshTokenService, { strict: false }).issue(id);
  };

  const cookieValue = (cookies: string[] | undefined, name: string) =>
    cookies
      ?.find((cookie) => cookie.startsWith(`${name}=`))
      ?.split(';')[0]
      .slice(name.length + 1) ?? '';

  it('logs in with httpOnly cookies and no token in the body', async () => {
    const { email } = await account();

    const response = await login(email.toUpperCase()).expect(200);

    expect(response.body).toMatchObject({ user: { email, role: 'PATIENT' } });
    expect(JSON.stringify(response.body)).not.toMatch(/token|password/i);
    const cookies = response.get('Set-Cookie') ?? [];
    expect(cookies.join('\n')).toMatch(/access_token=.+HttpOnly.*SameSite=Lax/);
    expect(cookies.join('\n')).toMatch(/refresh_token=.+Path=\/api\/v1\/auth;/);

    // The cookie alone authenticates.
    await http()
      .get('/api/v1/me')
      .set('Cookie', `access_token=${cookieValue(cookies, 'access_token')}`)
      .expect(200);
  });

  it('returns the doctor profile id and the full profile', async () => {
    const doctor = await account({ role: 'DOCTOR' });
    const profileId = await insertDoctor(context.db, { userId: doctor.id });

    const response = await login(doctor.email).expect(200);
    expect(response.body).toMatchObject({ user: { doctorProfileId: profileId } });

    const profile = await http()
      .get('/api/v1/me')
      .set(await auth.authHeaders({ id: doctor.id, role: 'DOCTOR' }))
      .expect(200);
    expect(profile.body).toMatchObject({ doctorProfile: { id: profileId } });
    expect(profile.body).not.toHaveProperty('passwordHash');
  });

  it('answers the same for a wrong password and an unknown email', async () => {
    const { email } = await account();

    for (const attempt of [login(email, 'wrong'), login('nobody@example.test')]) {
      const response = await attempt.expect(401);
      expect(response.body).toMatchObject({ code: 'INVALID_CREDENTIALS' });
    }
  });

  it('refuses unverified, banned and too long passwords', async () => {
    const unverified = await account({ emailVerified: false });
    const banned = await account({ banned: true });

    expect((await login(unverified.email).expect(403)).body).toMatchObject({
      code: 'EMAIL_NOT_VERIFIED',
    });
    expect((await login(banned.email).expect(401)).body).toMatchObject({
      code: 'ACCOUNT_DISABLED',
    });
    await login(unverified.email, 'a'.repeat(73)).expect(400);
  });

  it('rejects a missing or wrong Origin on login', async () => {
    await http().post('/api/v1/auth/login').send({}).expect(403);
    await login('nobody@example.test', PASSWORD, 'http://evil.example').expect(403);
  });

  it('checks Origin for cookie requests to refresh and logout', async () => {
    const token = await newRefreshToken();

    for (const path of ['refresh', 'logout']) {
      await http()
        .post(`/api/v1/auth/${path}`)
        .set('Cookie', `refresh_token=${token}`)
        .expect(403);
    }
  });

  it('does not require Origin with a Bearer token', async () => {
    const user = await auth.createTestUser('PATIENT');

    // No such route: reaching 404 shows that no guard refused the request.
    await http()
      .post('/api/v1/unknown')
      .set(await auth.authHeaders(user))
      .expect(404);
  });

  it('requires a valid access token', async () => {
    const user = await auth.createTestUser('PATIENT');
    const expired = await context.app
      .get(JwtService, { strict: false })
      .signAsync({ sub: user.id, role: user.role }, { expiresIn: -10 });

    await http().get('/api/v1/me').expect(401);
    await http().get('/api/v1/me').set('Authorization', 'Bearer nonsense').expect(401);
    const response = await http()
      .get('/api/v1/me')
      .set('Authorization', `Bearer ${expired}`)
      .expect(401);
    expect(response.body).toMatchObject({ code: 'TOKEN_EXPIRED' });
  });

  it('applies a ban and a role change immediately', async () => {
    const user = await auth.createTestUser('PATIENT');
    const headers = await auth.authHeaders(user);
    const set = (values: { role?: 'ADMIN'; bannedAt?: Date }) =>
      context.db.update(users).set(values).where(eq(users.id, user.id));

    await set({ role: 'ADMIN' });
    const changed = await http().get('/api/v1/me').set(headers).expect(200);
    expect(changed.body).toMatchObject({ role: 'ADMIN' });

    await set({ bannedAt: new Date() });
    const banned = await http().get('/api/v1/me').set(headers).expect(401);
    expect(banned.body).toMatchObject({ code: 'ACCOUNT_DISABLED' });
  });

  it('keeps health and slots public', async () => {
    const doctor = await insertDoctor(context.db);
    const today = new Date().toISOString().slice(0, 10);

    await http().get('/api/v1/health').expect(200);
    await http()
      .get(`/api/v1/doctors/${doctor}/slots?from=${today}&to=${today}`)
      .expect(200);
  });

  it('rotates once when two tabs refresh together', async () => {
    const token = await newRefreshToken();

    const results = await Promise.all([post('refresh', token), post('refresh', token)]);

    expect(results.map((result) => result.status).sort()).toEqual([204, 401]);
    const loser = results.find((result) => result.status === 401);
    expect(loser?.body).toMatchObject({ code: 'TOKEN_ROTATED' });
    const winner = results.find((result) => result.status === 204);
    const next = cookieValue(winner?.get('Set-Cookie'), 'refresh_token');
    await post('refresh', next).expect(204);
  });

  it('revokes the family when an old token is reused', async () => {
    const first = await newRefreshToken();
    const response = await post('refresh', first).expect(204);
    const second = cookieValue(response.get('Set-Cookie'), 'refresh_token');
    // Pretend the rotation happened 11 seconds ago.
    await context.db
      .update(refreshTokens)
      .set({ revokedAt: new Date(Date.now() - 11_000) })
      .where(
        eq(refreshTokens.tokenHash, createHash('sha256').update(first).digest('hex')),
      );

    await post('refresh', first).expect(401);
    await post('refresh', second).expect(401);
  });

  it('revokes the family on logout', async () => {
    const token = await newRefreshToken();

    await post('logout', token).expect(204);

    const response = await post('refresh', token).expect(401);
    expect(response.body).toMatchObject({ code: 'UNAUTHENTICATED' });
  });

  it('throttles login', async () => {
    let status = 0;
    for (let attempt = 0; attempt < 11; attempt += 1) {
      status = (await login('invalid')).status;
    }

    expect(status).toBe(429);
  });
});
