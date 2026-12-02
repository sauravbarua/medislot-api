import { beforeAll, describe, expect, it } from 'vitest';
import type { AppConfig } from '../../config/app.config.js';
import { PasswordService } from './password.service.js';

describe('PasswordService', () => {
  const service = new PasswordService({ bcryptCost: 4 } as AppConfig);
  beforeAll(() => service.onModuleInit());

  it('verifies the right password only', async () => {
    const hash = await service.hash('correct horse');

    await expect(service.verify('correct horse', hash)).resolves.toBe(true);
    await expect(service.verify('wrong horse', hash)).resolves.toBe(false);
    await expect(service.verify('correct horse', null)).resolves.toBe(false);
  });

  it('refuses more than 72 bytes instead of truncating', async () => {
    await expect(service.hash('é'.repeat(37))).rejects.toThrow('72 bytes');

    const hash = await service.hash('a'.repeat(72));
    await expect(service.verify('a'.repeat(73), hash)).resolves.toBe(false);
  });
});
