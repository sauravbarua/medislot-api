import { createServer } from 'node:http';
import { pinoHttp } from 'pino-http';
import request from 'supertest';
import { describe, expect, it, vi } from 'vitest';
import { loggerOptions } from './logger-options.js';

describe('request logging', () => {
  it('leaves out credentials, cookies and query strings', async () => {
    const lines: string[] = [];
    const logger = pinoHttp(loggerOptions('production'), {
      write: (line: string) => void lines.push(line),
    });
    const server = createServer((req, res) => {
      logger(req, res);
      res.setHeader('set-cookie', 'access_token=secret-set-cookie');
      res.end('ok');
    });

    await request(server)
      .get('/search?q=secret-query')
      .set('Cookie', 'refresh_token=secret-cookie')
      .set('Authorization', 'Bearer secret-bearer')
      .set('Referer', 'http://localhost:3000/?q=secret-referer');

    await vi.waitFor(() => expect(lines).toHaveLength(1));
    expect(lines[0]).toContain('/search');
    expect(lines[0]).not.toContain('secret-');
  });
});
