import { existsSync } from 'node:fs'
import { basename } from 'node:path'
import type { NodePgDatabase } from 'drizzle-orm/node-postgres'
import type * as schema from '../src/lib/schema'
import { and, eq, isNotNull } from 'drizzle-orm'
import { legacyImage, storage } from '../src/lib/r2'
import { logos, banners, products } from '../src/lib/schema'

async function run() {
  if (existsSync('.env')) process.loadEnvFile()
  if (!process.env.DATABASE_URL) throw new Error('DATABASE_URL required')
  const flags = process.argv.slice(2)
  if (flags.length && (flags.length !== 1 || flags[0] !== '--apply'))
    throw new Error('Only --apply is supported')
  const r2 = flags.length ? storage() : null
  if (flags.length && !r2) throw new Error('R2 configuration required')
  const { db, pool } = await import('../src/lib/db')
  try {
    console.log(r2 ? 'Applying verified media copies' : 'Dry run. No changes.')
    const results = await migrateMedia(db, r2, process.env.R2_PUBLIC_URL)
    for (const { kind, ...stats } of results) {
      console.log(kind, stats)
      if (r2 && (stats.failed || stats.changed || stats.unsupported))
        process.exitCode = 1
    }
  } finally {
    await pool.end()
  }
}

export async function migrateMedia(
  db: NodePgDatabase<typeof schema>,
  r2: Pick<NonNullable<ReturnType<typeof storage>>, 'copyLegacy'> | null,
  origin?: string,
) {
  const results = []
  const delivery =
    origin && URL.canParse(origin) ? new URL(origin).origin : null
  for (const [kind, table, url] of [
    ['logo', logos, logos.url],
    ['banner', banners, banners.url],
    ['product', products, products.photoUrl],
  ] as const) {
    const rows = await db
      .select({ id: table.id, storeId: table.storeId, url })
      .from(table)
      .where(and(isNotNull(table.storeId), isNotNull(url)))
    const stats = {
      kind,
      eligible: 0,
      updated: 0,
      changed: 0,
      failed: 0,
      migrated: 0,
      unsupported: 0,
    }
    for (const row of rows) {
      if (!row.storeId || !row.url) continue
      if (!legacyImage(row.url)) {
        const prefix =
          delivery && delivery + '/menus/' + row.storeId + '/' + kind + '/'
        const suffix =
          kind === 'product'
            ? /^v1\/[a-f0-9]{64}\/640\.webp$/
            : /^[a-f0-9]{64}\.webp$/
        if (
          prefix &&
          row.url.startsWith(prefix) &&
          suffix.test(row.url.slice(prefix.length))
        ) {
          stats.migrated++
        } else {
          stats.unsupported++
          console.warn('Unrecognized delivery URL', kind, row.id)
        }
        continue
      }
      stats.eligible++
      if (!r2) continue
      try {
        const file = await r2.copyLegacy(row.url, kind, row.storeId)
        const unchanged = and(
          eq(table.id, row.id),
          eq(table.storeId, row.storeId),
          eq(url, row.url),
        )
        const result =
          kind === 'product'
            ? await db
                .update(products)
                .set({ photoUrl: file.url })
                .where(unchanged)
            : await db
                .update(kind === 'logo' ? logos : banners)
                .set(file)
                .where(unchanged)
        if (result.rowCount === 1) stats.updated++
        else {
          stats.changed++
          console.warn('Changed during copy', kind, row.id)
        }
      } catch {
        stats.failed++
        console.error('Copy failed', kind, row.id)
      }
    }
    results.push(stats)
  }
  return results
}
if (basename(process.argv[1] ?? '') === 'migrate-media.ts') void run()
