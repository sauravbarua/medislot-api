import { randomUUID } from 'node:crypto';
import { eq } from 'drizzle-orm';
import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { users } from '../../src/database/schema/index.js';
import { EmailQueue } from '../../src/infrastructure/queues/email.queue.js';
import { AccountService } from '../../src/modules/auth/account.service.js';
import { AuthService } from '../../src/modules/auth/auth.service.js';
import { GoogleAuthService } from '../../src/modules/auth/google-auth.service.js';
import { GoogleIdentityClient } from '../../src/modules/auth/google-identity.client.js';
import { OtpService } from '../../src/modules/auth/otp.service.js';
import { insertUser } from '../factories/data.factory.js';
import { createAuthHelpers } from '../helpers/auth.js';
import { startTestApp } from '../helpers/test-app.js';

const ORIGIN = 'http://localhost:3000';
const PASSWORD = 'correct horse battery';
const newEmail = () => `${randomUUID()}@example.test`;

describe('account flows', () => {
  let context: Awaited<ReturnType<typeof startTestApp>>;
  let accounts: AccountService;
  let auth: AuthService;
  let google: GoogleAuthService;
  const sent = vi.fn();

  beforeAll(async () => {
    context = await startTestApp();
    const get = <T>(type: new (...args: never[]) => T) =>
      context.app.get<T>(type, { strict: false });
    accounts = get(AccountService);
    auth = get(AuthService);
    google = get(GoogleAuthService);
    vi.spyOn(get(EmailQueue), 'add').mockImplementation((job) => {
      sent(job);
      return Promise.resolve();
    });
  });
  afterAll(() => context?.stop());

  const lastCode = (email: string): string => {
    const jobs = sent.mock.calls
      .map(([job]) => job as { to: string; code: string })
      .filter((job) => job.to === email);
    return jobs.at(-1)?.code ?? '';
  };

  const userByEmail = async (email: string) => {
    const [user] = await context.db.select().from(users).where(eq(users.email, email));
    return user;
  };

  const signUp = (email: string, password = PASSWORD) =>
    accounts.signUp({ email, password, firstName: 'Alice', lastName: 'Test' });

  it('signs up, verifies and logs in over HTTP', async () => {
    const email = newEmail();
    const post = (path: string, body: object) =>
      request(context.app.getHttpServer())
        .post(`/api/v1/auth/${path}`)
        .set('Origin', ORIGIN)
        .send(body);
    const details = { email, password: PASSWORD, firstName: 'A', lastName: 'B' };

    await post('sign-up', { ...details, confirmsAdult: false }).expect(400);
    await post('sign-up', { ...details, confirmsAdult: true }).expect(202);
    await post('login', details).expect(403);
    await post('verify-email', { email, code: lastCode(email) }).expect(204);
    await post('login', details).expect(200);
  });

  it('consumes a code once, even in parallel', async () => {
    const email = newEmail();
    await signUp(email);
    const code = lastCode(email);

    const results = await Promise.allSettled([
      accounts.verifyEmail(email, code),
      accounts.verifyEmail(email, code),
    ]);

    expect(results.map((result) => result.status).sort()).toEqual([
      'fulfilled',
      'rejected',
    ]);
  });

  it('destroys a code after five wrong attempts', async () => {
    const otp = context.app.get(OtpService, { strict: false });
    const email = newEmail();
    const code = (await otp.issue('verification', email)) ?? '';
    const wrong = code === '000000' ? '111111' : '000000';

    for (let attempt = 0; attempt < 5; attempt += 1) {
      await expect(otp.verify('verification', email, wrong)).rejects.toMatchObject({
        code: 'OTP_INVALID',
      });
    }
    await expect(otp.verify('verification', email, code)).rejects.toMatchObject({
      code: 'OTP_EXPIRED',
    });
  });

  it('applies a cooldown, and queues unknown addresses as skipped', async () => {
    const email = newEmail();
    sent.mockClear();

    await accounts.forgotPassword(email);
    await accounts.forgotPassword(email);

    expect(sent).toHaveBeenCalledTimes(1);
    expect(sent).toHaveBeenCalledWith(expect.objectContaining({ skip: true }));
    await expect(userByEmail(email)).resolves.toBeUndefined();
  });

  it('does not change a verified account on a second sign-up', async () => {
    const email = newEmail();
    await insertUser(context.db, { email, passwordHash: 'original' });

    await signUp(email, 'another password');

    await expect(userByEmail(email)).resolves.toMatchObject({
      passwordHash: 'original',
    });
  });

  it('resets the password and revokes every session', async () => {
    const email = newEmail();
    const id = await insertUser(context.db, { email });
    const session = await auth.startSession(id);

    await accounts.forgotPassword(email);
    await accounts.resetPassword(email, lastCode(email), 'a brand new password');

    await expect(auth.refresh(session.refreshToken)).rejects.toMatchObject({
      code: 'UNAUTHENTICATED',
    });
    await expect(auth.login(email, 'a brand new password')).resolves.toMatchObject({
      user: { id },
    });
  });

  describe('Google', () => {
    const signIn = async (email: string, confirmsAdult = true, googleId = email) => {
      vi.spyOn(
        context.app.get(GoogleIdentityClient, { strict: false }),
        'exchange',
      ).mockResolvedValue({
        googleId,
        email,
        emailVerified: true,
        firstName: 'G',
        lastName: 'User',
      });
      const { state } = await google.start(confirmsAdult);
      return google.complete('code', state, state);
    };

    it('creates a patient only with the adult confirmation', async () => {
      const email = newEmail();

      await expect(signIn(email, false)).rejects.toMatchObject({
        code: 'VALIDATION_ERROR',
      });
      const created = await signIn(email);
      const again = await signIn(email, false);

      expect(again.user.id).toBe(created.user.id);
      await expect(userByEmail(email)).resolves.toMatchObject({ passwordHash: null });
    });

    it.each(['DOCTOR', 'ADMIN'] as const)('refuses a %s account', async (role) => {
      const email = newEmail();
      await insertUser(context.db, { email, role });

      await expect(signIn(email)).rejects.toMatchObject({ code: 'GOOGLE_NOT_ALLOWED' });
    });

    it('refuses a banned patient', async () => {
      const email = newEmail();
      await insertUser(context.db, { email, banned: true });

      await expect(signIn(email)).rejects.toMatchObject({ code: 'ACCOUNT_DISABLED' });
    });

    it('links a verified account and keeps its password', async () => {
      const email = newEmail();
      await insertUser(context.db, { email, passwordHash: 'kept' });

      await signIn(email);

      await expect(userByEmail(email)).resolves.toMatchObject({
        googleId: email,
        passwordHash: 'kept',
      });
    });

    it('drops the password of an unverified account', async () => {
      const email = newEmail();
      await signUp(email);

      await signIn(email);

      const user = await userByEmail(email);
      expect(user.passwordHash).toBeNull();
      expect(user.emailVerifiedAt).not.toBeNull();
    });

    it('rejects a wrong or reused state', async () => {
      const { state } = await google.start(true);
      const invalid = { code: 'OAUTH_STATE_INVALID' };

      await expect(google.complete('code', state, 'other')).rejects.toMatchObject(
        invalid,
      );
      await signIn(newEmail());
      await expect(google.complete('code', 'unknown', 'unknown')).rejects.toMatchObject(
        invalid,
      );
    });

    it('returns a URL with state and PKCE', async () => {
      const { url, state } = await google.start(true);

      expect(url).toContain(`state=${state}`);
      expect(url).toContain('code_challenge_method=S256');
    });
  });

  it('updates only the allowed profile fields', async () => {
    const helpers = createAuthHelpers(context.app);
    const headers = await helpers.authHeaders(await helpers.createTestUser('PATIENT'));
    const patch = (body: object) =>
      request(context.app.getHttpServer()).patch('/api/v1/me').set(headers).send(body);

    const response = await patch({ city: 'Lyon' }).expect(200);
    expect(response.body).toMatchObject({ city: 'Lyon' });
    await patch({ role: 'ADMIN' }).expect(400);
    await patch({}).expect(400);
  });
});
