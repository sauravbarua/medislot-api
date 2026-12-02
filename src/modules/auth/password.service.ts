import { randomUUID } from 'node:crypto';
import { Injectable, type OnModuleInit } from '@nestjs/common';
import bcrypt from 'bcrypt';
import { AppConfig } from '../../config/app.config.js';

const MAX_BYTES = 72;

@Injectable()
export class PasswordService implements OnModuleInit {
  private dummyHash = '';

  constructor(private readonly config: AppConfig) {}

  async onModuleInit(): Promise<void> {
    this.dummyHash = await this.hash(randomUUID());
  }

  hash(password: string): Promise<string> {
    // bcrypt silently ignores everything after 72 bytes.
    if (Buffer.byteLength(password) > MAX_BYTES) {
      return Promise.reject(new Error('Password is longer than 72 bytes'));
    }
    return bcrypt.hash(password, this.config.bcryptCost);
  }

  /** Always runs one comparison, so timing does not reveal unknown accounts. */
  async verify(password: string, hash: string | null | undefined): Promise<boolean> {
    const matches = await bcrypt.compare(password, hash ?? this.dummyHash);
    return Boolean(hash) && matches && Buffer.byteLength(password) <= MAX_BYTES;
  }
}
