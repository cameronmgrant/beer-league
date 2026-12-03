import 'dotenv/config'
import { runMigrations } from '../db/migrate.js'

// Runs once before the whole test run: brings the test database up to date.
export async function setup(): Promise<void> {
  const url = process.env.TEST_DATABASE_URL
  if (!url)
    throw new Error('TEST_DATABASE_URL is not set (see backend/.env.example)')

  await runMigrations(url)
}
