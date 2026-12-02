import { eq } from 'drizzle-orm';
import type { NodePgDatabase } from 'drizzle-orm/node-postgres';
import type { PasswordService } from '../../modules/auth/password.service.js';
import { users } from '../schema/index.js';

export async function seedAdmin(
  db: NodePgDatabase,
  passwords: PasswordService,
  email: string,
  password: string,
): Promise<void> {
  const address = email.toLowerCase();
  const [existing] = await db
    .select({ role: users.role })
    .from(users)
    .where(eq(users.email, address));
  if (existing) {
    // An existing account is never changed, including its password.
    if (existing.role !== 'ADMIN') {
      throw new Error('ADMIN_EMAIL already belongs to a non-admin account');
    }
    return;
  }

  await db.insert(users).values({
    email: address,
    passwordHash: await passwords.hash(password),
    role: 'ADMIN',
    firstName: 'Admin',
    lastName: 'Medislot',
    emailVerifiedAt: new Date(),
  });
}
