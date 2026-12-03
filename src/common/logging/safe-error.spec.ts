import { describe, expect, it } from 'vitest';
import { describeError } from './safe-error.js';

describe('describeError', () => {
  it('keeps the database code and stack, never the message', () => {
    const cause = Object.assign(new Error('duplicate key secret@example.test'), {
      code: '23505',
      constraint: 'users_email_unique',
      detail: 'Key (email)=(secret@example.test) already exists.',
    });
    const error = new Error('Failed query\nparams: secret@example.test', { cause });

    const described = describeError(error);

    expect(described).toMatchObject({ code: '23505', constraint: 'users_email_unique' });
    expect(described.stack?.length).toBeGreaterThan(0);
    expect(JSON.stringify(described)).not.toContain('secret@example.test');
  });

  it('does not print thrown strings', () => {
    expect(describeError('secret')).toEqual({ type: 'string' });
  });
});
