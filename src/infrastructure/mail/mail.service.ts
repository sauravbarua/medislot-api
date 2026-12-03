import { Injectable, type OnApplicationShutdown } from '@nestjs/common';
import { createTransport } from 'nodemailer';
import { AppConfig } from '../../config/app.config.js';
import type { EmailJob } from '../queues/email-job.js';
import { renderEmail } from './email-templates.js';

@Injectable()
export class MailService implements OnApplicationShutdown {
  private readonly transport: ReturnType<typeof createTransport>;

  constructor(private readonly config: AppConfig) {
    const { host, port, secure, user, pass } = config.smtp;
    this.transport = createTransport({
      host,
      port,
      secure,
      auth: user ? { user, pass } : undefined,
    });
  }

  async send(job: EmailJob): Promise<void> {
    if (job.skip) return;
    await this.transport.sendMail({
      from: this.config.mailFrom,
      to: job.to,
      ...renderEmail(job, this.config.timeZone),
    });
  }

  onApplicationShutdown(): void {
    this.transport.close();
  }
}
