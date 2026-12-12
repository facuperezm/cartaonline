import { drizzle } from 'drizzle-orm/node-postgres'
import { Client } from 'pg'
import { expect, test, vi } from 'vitest'
import * as schema from '@/lib/schema'
import { migrateMedia } from './migrate-media'

test('media cutover preserves failed, unknown and concurrently edited rows, and skips verified copies on retry', async () => {
  const url = new URL(process.env.DATABASE_URL ?? '')
  expect(['127.0.0.1', 'localhost', '[::1]']).toContain(url.hostname)
  const client = new Client({ connectionString: url.href })
  await client.connect()
  try {
    await client.query(`
      CREATE TEMP TABLE "Logo" (id text, "storeId" text, url text, key text, "updatedAt" timestamp);
      CREATE TEMP TABLE "Banner" (LIKE "Logo");
      CREATE TEMP TABLE "Product" (id text, "storeId" text, "photoUrl" text, "updatedAt" timestamp);
      INSERT INTO "Logo" VALUES ('logo', 'local', 'https://utfs.io/f/logo', 'old');
      INSERT INTO "Banner" VALUES ('banner', 'local', 'https://utfs.io/f/failure', 'old');
      INSERT INTO "Product" VALUES
        ('edited', 'local', 'https://utfs.io/f/edited'),
        ('legacy', 'local', 'https://unknown.example/file'),
        ('product', 'local', 'https://utfs.io/f/product');
    `)
    const db = drizzle(client, { schema })
    const origin = 'https://images.example.org'
    const hash = 'a'.repeat(64)
    const copyLegacy = vi.fn(async (source: string, kind: string) => {
      if (kind === 'banner') throw new Error('Verification failed')
      if (source.endsWith('/edited')) {
        await client.query(
          `UPDATE "Product" SET "photoUrl" = 'https://utfs.io/f/new' WHERE id = 'edited'`,
        )
      }
      const key =
        kind === 'logo'
          ? `menus/local/logo/${hash}.webp`
          : `menus/local/product/v1/${hash}/640.webp`
      return { key, url: origin + '/' + key }
    })

    expect(await migrateMedia(db, null)).toMatchObject([
      { eligible: 1, updated: 0 },
      { eligible: 1, updated: 0 },
      { eligible: 2, unsupported: 1, updated: 0 },
    ])
    expect(await migrateMedia(db, { copyLegacy }, origin)).toMatchObject([
      { updated: 1 },
      { failed: 1 },
      { updated: 1, changed: 1, unsupported: 1 },
    ])
    expect(copyLegacy).toHaveBeenCalledTimes(4)
    expect((await client.query('SELECT url, key FROM "Banner"')).rows).toEqual([
      { url: 'https://utfs.io/f/failure', key: 'old' },
    ])
    expect((await client.query('SELECT key FROM "Logo"')).rows[0].key).toBe(
      `menus/local/logo/${hash}.webp`,
    )
    expect(
      (await client.query('SELECT "photoUrl" FROM "Product" ORDER BY id')).rows,
    ).toEqual([
      { photoUrl: 'https://utfs.io/f/new' },
      { photoUrl: 'https://unknown.example/file' },
      { photoUrl: `${origin}/menus/local/product/v1/${hash}/640.webp` },
    ])
    expect(await migrateMedia(db, null, origin)).toMatchObject([
      { migrated: 1, eligible: 0 },
      { eligible: 1 },
      { migrated: 1, eligible: 1, unsupported: 1 },
    ])
  } finally {
    await client.end()
  }
})
