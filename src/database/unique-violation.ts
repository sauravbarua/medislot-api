const UNIQUE_VIOLATION = '23505';

/** The violated constraint name, looking through Drizzle's error wrapper. */
export function violatedUniqueConstraint(error: unknown): string | undefined {
  let current = error;
  while (current instanceof Error) {
    const { code, constraint } = current as Error & {
      code?: string;
      constraint?: string;
    };
    if (code === UNIQUE_VIOLATION) return constraint;
    current = current.cause;
  }
  return undefined;
}
