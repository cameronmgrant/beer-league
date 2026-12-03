import { drizzle } from 'drizzle-orm/node-postgres'
import { createPool, type PoolOptions } from './pool.js'
import * as schema from './schema.js'

export function createDb(connectionString: string, options?: PoolOptions) {
  const pool = createPool(connectionString, options)
  const db = drizzle({ client: pool, schema })
  return { db, pool }
}

export type Db = ReturnType<typeof createDb>['db']
