import 'dotenv/config'
import { loadConfig } from '../config.js'
import { runMigrations } from '../db/migrate.js'

const config = loadConfig(process.env)
await runMigrations(config.databaseUrl)
console.log('Migrations are up to date')
