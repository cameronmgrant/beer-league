import 'dotenv/config'
import pg from 'pg'
import { afterEach, describe, expect, it } from 'vitest'
import { createPool } from './pool.js'

const url = process.env.TEST_DATABASE_URL
if (!url)
  throw new Error('TEST_DATABASE_URL is not set (see backend/.env.example)')

const pools: pg.Pool[] = []
const track = (pool: pg.Pool) => {
  pools.push(pool)
  return pool
}

afterEach(async () => {
  await Promise.all(pools.splice(0).map((pool) => pool.end()))
})

async function waitFor(condition: () => boolean, ms = 3000) {
  const deadline = Date.now() + ms
  while (!condition()) {
    if (Date.now() > deadline) throw new Error('Timed out waiting')
    await new Promise((resolve) => setTimeout(resolve, 25))
  }
}

describe('createPool', () => {
  it('uses settings suited to a database that can go away', () => {
    const pool = track(createPool(url))

    expect(pool.options).toMatchObject({
      max: 5,
      idleTimeoutMillis: 10_000,
      connectionTimeoutMillis: 10_000,
    })
  })

  it('accepts overrides', () => {
    const pool = track(
      createPool(url, {
        max: 2,
        idleTimeoutMillis: 500,
        connectionTimeoutMillis: 700,
      }),
    )

    expect(pool.options).toMatchObject({
      max: 2,
      idleTimeoutMillis: 500,
      connectionTimeoutMillis: 700,
    })
  })

  it('survives the server closing an idle connection, reports it, and keeps working', async () => {
    const errors: Error[] = []
    const applicationName = `pool-test-${process.pid}`
    const pool = track(
      createPool(url, {
        applicationName,
        onError: (error) => errors.push(error),
      }),
    )
    await pool.query('SELECT 1') // leaves one idle connection in the pool

    const admin = track(new pg.Pool({ connectionString: url, max: 1 }))
    const killed = await admin.query(
      'SELECT pg_terminate_backend(pid) FROM pg_stat_activity WHERE application_name = $1',
      [applicationName],
    )
    expect(killed.rowCount).toBeGreaterThan(0)

    await waitFor(() => errors.length > 0)
    const result = await pool.query('SELECT 1 AS ok')
    expect(result.rows[0].ok).toBe(1)
  })

  it('gives up with an error, instead of waiting forever, when the database is unreachable', async () => {
    const unreachable = new URL(url)
    unreachable.port = '1'
    const pool = track(
      createPool(unreachable.toString(), { connectionTimeoutMillis: 500 }),
    )

    await expect(pool.query('SELECT 1')).rejects.toThrow()
  })
})
