import type { Options } from 'pino-http';
import type { Env } from './env.schema.js';

interface SerializedRequest {
  url?: string;
  query?: unknown;
  params?: unknown;
}

// Query strings can carry what a visitor searched for.
function withoutQuery(request: SerializedRequest) {
  return {
    ...request,
    url: request.url?.split('?')[0],
    query: undefined,
    params: undefined,
  };
}

export function loggerOptions(nodeEnv: Env['NODE_ENV']): Options {
  return {
    level: nodeEnv === 'test' ? 'silent' : 'info',
    transport: nodeEnv === 'development' ? { target: 'pino-pretty' } : undefined,
    serializers: { req: withoutQuery },
    redact: {
      paths: [
        'req.headers.cookie',
        'req.headers.authorization',
        'req.headers.referer',
        'req.body',
        'res.headers["set-cookie"]',
        '*.password',
        '*.newPassword',
        '*.otp',
        '*.token',
      ],
      censor: '[REDACTED]',
    },
  };
}
