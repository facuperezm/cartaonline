import { drizzle } from 'drizzle-orm/node-postgres'
import { Pool } from 'pg'
import * as schema from './schema'

const local = globalThis as typeof globalThis & { cartaPool?: Pool }
export const pool =
  local.cartaPool ??
  new Pool({
    connectionString: process.env.DATABASE_URL,
    max: 5,
    connectionTimeoutMillis: 5000,
    options: '-c timezone=UTC',
  })
if (process.env.NODE_ENV !== 'production') local.cartaPool = pool
export const db = drizzle(pool, { schema })
