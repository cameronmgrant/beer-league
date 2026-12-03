import 'dotenv/config'
import pg from 'pg'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { runMigrations } from './migrate.js'

const base = process.env.TEST_DATABASE_URL
if (!base)
  throw new Error('TEST_DATABASE_URL is not set (see backend/.env.example)')

const SCRATCH = 'beer_league_migration_scratch'
const scratchUrl = (() => {
  const url = new URL(base)
  url.pathname = `/${SCRATCH}`
  return url.toString()
})()

let admin: pg.Pool

beforeAll(async () => {
  admin = new pg.Pool({ connectionString: base })
  await admin.query(`DROP DATABASE IF EXISTS ${SCRATCH} WITH (FORCE)`)
  await admin.query(`CREATE DATABASE ${SCRATCH}`)
})

afterAll(async () => {
  await admin.query(`DROP DATABASE IF EXISTS ${SCRATCH} WITH (FORCE)`)
  await admin.end()
})

async function inScratch<T>(run: (pool: pg.Pool) => Promise<T>): Promise<T> {
  const pool = new pg.Pool({ connectionString: scratchUrl })
  try {
    return await run(pool)
  } finally {
    await pool.end()
  }
}

describe('runMigrations', () => {
  it('builds the whole schema in an empty database', async () => {
    await runMigrations(scratchUrl)

    const tables = await inScratch(async (pool) => {
      const result = await pool.query(
        "SELECT table_name FROM information_schema.tables WHERE table_schema = 'public' ORDER BY table_name",
      )
      return result.rows.map((row) => row.table_name)
    })
    expect(tables).toEqual([
      'beer_posts',
      'daily_counts',
      'invites',
      'sessions',
      'users',
    ])
  })

  it('can be run again, as every deploy does, without failing or repeating anything', async () => {
    await runMigrations(scratchUrl)
    const count = () =>
      inScratch(async (pool) => {
        const result = await pool.query(
          'SELECT count(*)::int AS n FROM drizzle.__drizzle_migrations',
        )
        return result.rows[0].n as number
      })
    const before = await count()

    await runMigrations(scratchUrl)

    expect(before).toBeGreaterThan(0)
    expect(await count()).toBe(before)
  })

  it('fails, instead of carrying on, when the database cannot be reached', async () => {
    const unreachable = new URL(scratchUrl)
    unreachable.port = '1'

    await expect(runMigrations(unreachable.toString())).rejects.toThrow()
  })
})
