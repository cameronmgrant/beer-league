import 'dotenv/config'
import { afterEach, describe, expect, it } from 'vitest'
import type pg from 'pg'
import { createDb } from './client.js'

const url = process.env.TEST_DATABASE_URL
if (!url)
  throw new Error('TEST_DATABASE_URL is not set (see backend/.env.example)')

const pools: pg.Pool[] = []

afterEach(async () => {
  await Promise.all(pools.splice(0).map((pool) => pool.end()))
})

describe('createDb', () => {
  it('builds its pool with the hardened settings, so a dropped idle connection cannot crash the app', () => {
    const { pool } = createDb(url)
    pools.push(pool)

    expect(pool.options).toMatchObject({
      max: 5,
      idleTimeoutMillis: 10_000,
      connectionTimeoutMillis: 10_000,
    })
    expect(pool.listenerCount('error')).toBeGreaterThan(0)
  })
})
