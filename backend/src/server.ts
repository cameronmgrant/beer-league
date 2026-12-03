import 'dotenv/config'
import { buildApp } from './app.js'
import { loadConfig } from './config.js'
import { createDb } from './db/client.js'
import { ensureWritableDir } from './photos/ensure-writable.js'
import { LocalDiskStorage } from './photos/local-storage.js'

const config = loadConfig(process.env)

// Stop at startup, with a clear message, if the disk can't be written to.
await ensureWritableDir(config.photoStorageDir)

const { db, pool } = createDb(config.databaseUrl)
const storage = new LocalDiskStorage(config.photoStorageDir)
const app = buildApp({
  db,
  storage,
  logLevel: config.logLevel,
  cookieSecure: config.nodeEnv === 'production',
  allowedOrigins: config.allowedOrigins,
  trustProxyHops: config.trustProxyHops,
  authRateLimit: config.authRateLimit,
  uploadRateLimit: config.uploadRateLimit,
  photoLimits: { maxPixels: config.photoMaxPixels },
})

let shuttingDown = false

async function shutdown(signal: string): Promise<void> {
  if (shuttingDown) return // a second signal must not start a second shutdown
  shuttingDown = true
  app.log.info({ signal }, 'shutting down')

  // Safety net: never hang forever if something refuses to close.
  const forceExit = setTimeout(() => {
    app.log.error('shutdown took too long, exiting anyway')
    process.exit(1)
  }, 10_000)
  forceExit.unref()

  try {
    await app.close()
    await pool.end()
    process.exit(0)
  } catch (error) {
    app.log.error({ err: error }, 'error during shutdown')
    process.exit(1)
  }
}

process.on('SIGINT', () => void shutdown('SIGINT'))
process.on('SIGTERM', () => void shutdown('SIGTERM'))

await app.listen({ port: config.port, host: config.host })
