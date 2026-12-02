import type { NodePgDatabase } from 'drizzle-orm/node-postgres';

/** Either the database or an open transaction. */
export type Executor = Pick<NodePgDatabase, 'select'>;
