import { createHash } from 'node:crypto'
import { readdirSync, readFileSync } from 'node:fs'
import type { Client } from 'pg'
import { z } from 'zod'

const legacy = readdirSync('prisma/migrations')
  .filter((name) => /^\d+_/.test(name))
  .sort()
const changes = readdirSync('drizzle')
  .filter((name) => /^\d+_.*\.sql$/.test(name))
  .sort()

// Historical emails are cached contact data. Require a current verified identity
// match before letting a passwordless sign-in recover an existing business.
async function verifyOwners(client: Client, source?: string) {
  await client.query('LOCK TABLE "User" IN SHARE MODE')
  const { rows } = await client.query<{ userId: string; email: string }>(
    'SELECT "userId", email FROM "User" WHERE "deletedAt" IS NULL',
  )
  if (!rows.length) return
  if (!source) throw Error('LEGACY_OWNERS_FILE required for existing owners')
  const records = z
    .array(
      z.object({
        userId: z.string().min(1),
        email: z.email(),
        verified: z.literal(true),
      }),
    )
    .safeParse(JSON.parse(readFileSync(source, 'utf8')))
  if (!records.success)
    throw Error('Invalid or unverified legacy identity list')
  const verified = new Map(
    records.data.map((r) => [r.userId, r.email.toLowerCase()]),
  )
  if (
    verified.size !== records.data.length ||
    new Set(verified.values()).size !== verified.size
  )
    throw Error('Duplicate legacy identity')
  if (
    rows.some(
      (row) => verified.get(row.userId) !== row.email.trim().toLowerCase(),
    )
  )
    throw Error(
      'Reconcile missing or mismatched owner email addresses before cutover',
    )
}

export async function migrate(client: Client, ownersFile?: string) {
  await client.query('BEGIN')
  try {
    await client.query(
      "SELECT pg_advisory_xact_lock(hashtext('cartaonline:migrate'))",
    )
    await client.query(
      'CREATE TABLE IF NOT EXISTS carta_migrations (name text PRIMARY KEY, checksum text NOT NULL, applied_at timestamptz DEFAULT now())',
    )
    const applied = new Map(
      (
        await client.query('SELECT name, checksum FROM carta_migrations')
      ).rows.map((row) => [row.name, row.checksum]),
    )
    const history = (
      await client.query("SELECT to_regclass('_prisma_migrations') AS previous")
    ).rows[0].previous
    if (history) {
      for (const row of (
        await client.query(
          'SELECT * FROM _prisma_migrations WHERE rolled_back_at IS NULL',
        )
      ).rows) {
        if (!row.finished_at || !legacy.includes(row.migration_name))
          throw Error(
            'Resolve unknown or incomplete Prisma migration: ' +
              row.migration_name,
          )
        applied.set(row.migration_name, row.checksum)
      }
      if (!applied.has('20260502123432_latest_mig_city'))
        throw Error(
          'Upgrade the legacy database through May 2026 before switching to Drizzle.',
        )
    }
    for (const name of [...legacy, ...changes]) {
      const path = legacy.includes(name)
        ? 'prisma/migrations/' + name + '/migration.sql'
        : 'drizzle/' + name
      const sql = readFileSync(path, 'utf8')
      const checksum = createHash('sha256').update(sql).digest('hex')
      if (applied.has(name)) {
        if (applied.get(name) !== checksum)
          throw Error('Migration checksum mismatch: ' + name)
        continue
      }
      if (name === '001_auth.sql') await verifyOwners(client, ownersFile)
      // The last Prisma file has its own transaction wrapper. Keep the full cutover atomic.
      await client.query(
        sql.replace(/^BEGIN;\s*/i, '').replace(/COMMIT;\s*$/i, ''),
      )
      await client.query(
        'INSERT INTO carta_migrations (name,checksum) VALUES ($1,$2)',
        [name, checksum],
      )
    }
    await client.query('COMMIT')
  } catch (error) {
    await client.query('ROLLBACK')
    throw error
  }
}
