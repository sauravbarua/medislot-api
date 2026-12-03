import { describe, expect, it } from 'vitest';
import { redisConnectionOptions } from './redis-connection-options.js';

describe('redisConnectionOptions', () => {
  it('reads a local URL', () => {
    expect(redisConnectionOptions('redis://localhost:6379')).toMatchObject({
      host: 'localhost',
      port: 6379,
      db: 0,
      password: undefined,
      tls: undefined,
    });
  });

  it('reads credentials, database and TLS', () => {
    expect(redisConnectionOptions('rediss://user:p%40ss@cache:6380/2')).toMatchObject({
      username: 'user',
      password: 'p@ss',
      port: 6380,
      db: 2,
      tls: {},
    });
  });
});
