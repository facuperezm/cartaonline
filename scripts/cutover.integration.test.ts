import { createLegacyFixture } from './fixtures/legacy'
import { Client } from 'pg'
import { test, vi, expect } from 'vitest'
import { migrate } from './migrations'
import { stores, users, products } from '@/lib/schema'

vi.mock('server-only', () => ({}))
vi.mock('next/headers', () => ({ cookies: () => new Map() }))
vi.mock('next/cache', () => ({
  cacheLife: vi.fn(),
  cacheTag: vi.fn(),
  revalidatePath: vi.fn(),
  updateTag: vi.fn(),
}))
vi.mock('@/lib/session', () => ({ auth: () => ({ userId: 'original' }) }))

test('cutover preserves the original owner, QR, subscription and product limits under concurrent edits', async () => {
  const url = new URL(process.env.DATABASE_URL ?? '')
  expect(['127.0.0.1', 'localhost', '[::1]']).toContain(url.hostname)
  const schema = 'cutover_' + crypto.randomUUID().replaceAll('-', '')
  url.searchParams.set(
    'options',
    '-c search_path=' + schema + ' -c timezone=UTC',
  )
  vi.stubEnv('DATABASE_URL', url.href)
  const client = new Client({ connectionString: url.href })
  await client.connect()
  const { db, pool } = await import('@/lib/db')
  try {
    await client.query('CREATE SCHEMA ' + schema)
    expect(
      (await pool.query('SELECT current_schema()')).rows[0].current_schema,
    ).toBe(schema)
    await createLegacyFixture(client)
    await expect(migrate(client)).rejects.toThrow('LEGACY_OWNERS_FILE')
    expect(
      (await client.query('SELECT to_regclass(\'"AuthUser"\') AS auth')).rows[0]
        .auth,
    ).toBeNull()
    await client.query('UPDATE "User" SET email=\'changed@example.test\'')
    await expect(
      migrate(client, 'scripts/fixtures/owners.json'),
    ).rejects.toThrow(/mismatched/)
    await client.query('UPDATE "User" SET email=\'Old@example.test\'')
    await migrate(client, 'scripts/fixtures/owners.json')
    await migrate(client)
    expect(
      (await client.query('SELECT id,email FROM "AuthUser"')).rows,
    ).toEqual([{ id: 'original', email: 'old@example.test' }])
    expect(await db.query.subscriptions.findFirst()).toMatchObject({
      mpPreapprovalId: 'legacy',
      locationLimit: 3,
      status: 'ACTIVE',
    })
    const { addProducts, getOwnerPlan } = await import('@/lib/limits')
    const { reserveImport, finishImport, importSummary } =
      await import('@/lib/import-usage')
    const { recordMenuActivity } = await import('@/lib/actions/activity')
    expect((await getOwnerPlan('original')).storeLimit).toBe(3)
    expect(await db.query.products.findFirst()).toMatchObject({
      storeId: 'printed',
      category: 'Comida',
      price: 2500,
    })
    vi.stubEnv('AI_DAILY_BUDGET_USD_CENTS', '100')
    const { getStoreById } = await import('@/lib/queries/store')
    const publicMenu = await getStoreById('printed')
    expect(publicMenu).toMatchObject({ name: 'Casa', showAttribution: false })
    expect(publicMenu).not.toHaveProperty('user')
    expect(publicMenu).not.toHaveProperty('userId')
    const bytes = new Uint8Array([1, 2])
    const attempts = await Promise.allSettled([
      reserveImport('original', bytes),
      reserveImport('original', bytes),
    ])
    const successful = attempts.filter((a) => a.status === 'fulfilled')
    expect(successful).toHaveLength(1)
    const draft = {
      products: [
        { name: 'Sopa', category: 'Comida', price: 2500, description: '' },
      ],
    }
    await finishImport(successful[0].value.id!, {
      output: draft,
      usage: { inputTokens: 12, outputTokens: 15 },
    })
    expect(await importSummary()).toMatchObject({
      attempts: 1,
      accounts: 1,
      successful: 1,
      total: 11,
      daily: 11,
    })
    vi.stubEnv('AI_DAILY_BUDGET_USD_CENTS', '0')
    // A cache hit remains available even when new paid requests have stopped.
    expect(await reserveImport('original', bytes)).toEqual({ cached: draft })
    await expect(
      reserveImport('original', new Uint8Array([2, 1])),
    ).rejects.toThrow(/diario/)
    expect((await importSummary()).attempts).toBe(1)
    await Promise.all(
      Array.from({ length: 8 }, () => recordMenuActivity('printed', 'views')),
    )
    await db.update(stores).set({ status: 'INACTIVE' })
    await recordMenuActivity('printed', 'views')
    expect(await getStoreById('printed')).toEqual({ paused: true })
    expect(await db.query.menuDays.findFirst()).toMatchObject({ views: 8 })
    await db.insert(users).values({
      userId: 'free',
      imageUrl: '',
      email: 'free@example.test',
      name: 'Free',
    })
    await db.update(stores).set({ userId: 'free' })
    const dish = { name: 'Milanesa', price: 5000, description: '' }
    await addProducts('free', 'printed', Array(13).fill(dish))
    const adds = await Promise.allSettled([
      addProducts('free', 'printed', [dish]),
      addProducts('free', 'printed', [dish]),
    ])
    expect(adds.filter((a) => a.status === 'fulfilled')).toHaveLength(1)
    expect(await db.$count(products)).toBe(15)
  } finally {
    await pool.end()
    await client.query('DROP SCHEMA IF EXISTS ' + schema + ' CASCADE')
    await client.end()
    vi.unstubAllEnvs()
  }
})
