const STACK_FRAME = /^\s+at .+:\d+:\d+\)?$/;

function stringField(value: unknown, name: string): string | undefined {
  if (typeof value !== 'object' || value === null) return undefined;
  const field: unknown = Reflect.get(value, name);
  return typeof field === 'string' ? field : undefined;
}

/**
 * What may be logged about an unexpected error. Messages are left out: a failed
 * query's message contains its parameters (emails, hashes, patient notes).
 */
export function describeError(error: unknown) {
  if (!(error instanceof Error)) return { type: typeof error };

  const cause: unknown = error.cause;
  return {
    type: error.constructor.name,
    code: stringField(error, 'code') ?? stringField(cause, 'code'),
    constraint: stringField(cause, 'constraint'),
    stack: error.stack?.split('\n').filter((line) => STACK_FRAME.test(line)),
  };
}
