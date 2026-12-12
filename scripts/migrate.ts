import { existsSync } from 'node:fs'
import { Client } from 'pg'
import { migrate } from './migrations'
async function run() {
  if (existsSync('.env')) process.loadEnvFile()
  if (!process.env.DATABASE_URL) throw Error('DATABASE_URL required')
  const client = new Client({
    connectionString: process.env.DATABASE_URL,
    options: '-c timezone=UTC',
  })
  await client.connect()
  try {
    await migrate(client, process.env.LEGACY_OWNERS_FILE)
    console.log('Database up to date')
  } finally {
    await client.end()
  }
}
void run()
