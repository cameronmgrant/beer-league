import pg from 'pg'

export interface PoolOptions {
  max?: number
  idleTimeoutMillis?: number
  connectionTimeoutMillis?: number
  applicationName?: string
  onError?: (error: Error) => void
}

const logIdleError = (error: Error) => {
  console.error('Idle database connection error:', error.message)
}

// The one place the app's connection pool is created. Neon suspends an idle database and restarts
// it for maintenance, which closes connections, so the pool must report that instead of crashing.
export function createPool(
  connectionString: string,
  options: PoolOptions = {},
): pg.Pool {
  const pool = new pg.Pool({
    connectionString,
    max: options.max ?? 5,
    idleTimeoutMillis: options.idleTimeoutMillis ?? 10_000,
    connectionTimeoutMillis: options.connectionTimeoutMillis ?? 10_000,
    application_name: options.applicationName ?? 'beer-league',
  })
  // Without this listener, a closed idle connection is an unhandled error and Node exits.
  pool.on('error', options.onError ?? logIdleError)
  return pool
}
