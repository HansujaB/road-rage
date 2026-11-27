import { existsSync } from 'node:fs'
import { readFile } from 'node:fs/promises'
import { neon } from '@neondatabase/serverless'

if (existsSync('.env.local')) process.loadEnvFile('.env.local')
if (!process.env.DATABASE_URL) {
  if (process.argv.includes('--if-configured')) {
    console.log('DATABASE_URL is unset. Building with the live scoreboard unavailable.')
  } else {
    console.error('Set DATABASE_URL in .env.local or the current environment.')
    process.exitCode = 1
  }
} else {
  const ddl = await readFile(new URL('../server/schema.sql', import.meta.url), 'utf8')
  try {
    await neon(process.env.DATABASE_URL).query(ddl, [])
    console.log('Mission 1 experiment table is ready.')
  } catch {
    console.error('Experiment migration failed. Check Neon connectivity and CREATE TABLE permission.')
    process.exitCode = 1
  }
}
