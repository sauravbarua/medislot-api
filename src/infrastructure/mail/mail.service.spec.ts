import { describe, expect, it } from 'vitest';
import type { AppConfig } from '../../config/app.config.js';
import { MailService } from './mail.service.js';

describe('MailService', () => {
  it('sends nothing for a skipped job', async () => {
    // Port 1 is closed: any attempt to send would fail.
    const service = new MailService({
      smtp: { host: '127.0.0.1', port: 1, secure: false },
    } as AppConfig);

    await expect(
      service.send({
        template: 'verification-code',
        to: 'nobody@example.test',
        firstName: '',
        code: '000000',
        skip: true,
      }),
    ).resolves.toBeUndefined();
  });
});
