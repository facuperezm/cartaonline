import { Client } from 'pg'
import { expect, test, vi } from 'vitest'
import { users, stores, products } from '@/lib/schema'
import { user } from '@/lib/auth-schema'
import { editors } from '@/lib/staff-schema'
import { migrate } from './migrations'

let id = 'owner'
vi.mock('server-only', () => ({}))
vi.mock('next/cache', () => ({ revalidatePath: vi.fn(), updateTag: vi.fn() }))
vi.mock('@/lib/session', () => ({
  auth: async () => ({ userId: id }),
  currentUser: async () => ({ id, email: id + '@example.test' }),
}))

test('editor access requires verification, is scoped to one menu and ends at revocation', async () => {
  const url = new URL(process.env.DATABASE_URL ?? '')
  expect(['127.0.0.1', 'localhost', '[::1]']).toContain(url.hostname)
  const schema = 'staff_test_' + crypto.randomUUID().replaceAll('-', '')
  url.searchParams.set(
    'options',
    '-c search_path=' + schema + ' -c timezone=UTC',
  )
  vi.stubEnv('DATABASE_URL', url.href)
  const client = new Client({ connectionString: url.href })
  await client.connect()
  const { pool, db } = await import('@/lib/db')
  try {
    await client.query('CREATE SCHEMA ' + schema)
    expect(
      (await client.query('select current_schema()')).rows[0].current_schema,
    ).toBe(schema)
    expect(
      (await pool.query('select current_schema()')).rows[0].current_schema,
    ).toBe(schema)
    await migrate(client)
    await migrate(client)

    const { changeEditor } = await import('@/lib/actions/staff')
    const { mutateMenu } = await import('@/lib/actions/product')
    const { getOwnerStore, getStoreByUserId } =
      await import('@/lib/queries/store')
    await db.insert(users).values({
      userId: id,
      name: id,
      email: id + '@example.test',
      imageUrl: '',
      // Allow bulk edits so the mixed-store test reaches the row checks.
      trialUntil: new Date(Date.now() + 86_400_000),
    })
    await db.insert(stores).values(
      ['A', 'B'].map((name) => ({
        id: name,
        name,
        userId: id,
        address: '',
        description: '',
        citySlug: '',
        cityName: '',
        province: '',
        latitude: 0,
        longitude: 0,
        phone: '',
      })),
    )
    expect(editors.role.default).toBe('employee')
    const defaultInvite = await client.query(
      `INSERT INTO "MenuEditor" ("storeId", email) VALUES ('A', 'staff@example.test') RETURNING role`,
    )
    expect(defaultInvite.rows).toEqual([{ role: 'employee' }])
    await db.insert(products).values([
      { id: 'meal', name: 'Pizza', price: 5000, storeId: 'A', description: '' },
      { id: 'other', name: 'Pan', price: 1000, storeId: 'B', description: '' },
    ])
    const invite = {
      storeId: 'A',
      email: 'Editor@example.test',
      grant: true,
      role: 'manager' as const,
    }
    expect(await changeEditor(invite)).toBeNull()
    id = 'editor'
    await db.insert(user).values({ id, name: id, email: 'editor@example.test' })
    expect(await getOwnerStore('A')).toBeNull()
    await db.update(user).set({ emailVerified: true })
    expect(await getOwnerStore('A')).toMatchObject({ editorOnly: true })
    expect((await getStoreByUserId(id)).map((s) => s.id)).toEqual(['A'])
    expect(
      await changeEditor({ ...invite, email: 'other@example.test' }),
    ).toMatch(/titular/)
    const op = { kind: 'availability', id: 'meal', available: false } as const
    const price = {
      kind: 'prices' as const,
      changes: [{ id: 'meal', before: 5000, after: 5500 }],
    }
    expect(await mutateMenu('A', price)).toBeNull()
    // A valid first update must roll back when the second product belongs to B.
    expect(
      await mutateMenu('A', {
        kind: 'prices',
        changes: [
          { id: 'meal', before: 5500, after: 6000 },
          { id: 'other', before: 1000, after: 2000 },
        ],
      }),
    ).toMatch(/No se guardó/)
    const menuState = () =>
      db
        .select({
          id: products.id,
          price: products.price,
          available: products.available,
        })
        .from(products)
        .orderBy(products.id)
    expect(await menuState()).toEqual([
      { id: 'meal', price: 5500, available: true },
      { id: 'other', price: 1000, available: true },
    ])
    id = 'owner'
    expect(await changeEditor({ ...invite, grant: false })).toBeNull()
    expect(await changeEditor({ ...invite, role: undefined })).toBeNull()
    id = 'editor'
    expect(
      await mutateMenu('A', {
        ...price,
        changes: [{ id: 'meal', before: 5500, after: 6000 }],
      }),
    ).toMatch(/disponibilidad/)
    expect(await mutateMenu('A', { kind: 'remove', id: 'meal' })).toMatch(
      /disponibilidad/,
    )
    expect(
      await mutateMenu('A', {
        kind: 'save',
        data: { name: 'Pan', category: 'Otros', description: '', price: 100 },
      }),
    ).toMatch(/disponibilidad/)
    expect(await mutateMenu('A', op)).toBeNull()
    expect(await mutateMenu('A', { ...op, id: 'other' })).toMatch(
      /No se guardó/,
    )
    expect(await mutateMenu('B', op)).toMatch(/permiso/)
    id = 'owner'
    expect(await changeEditor({ ...invite, grant: false })).toBeNull()
    id = 'editor'
    expect(await mutateMenu('A', { ...op, available: true })).toMatch(/permiso/)
    expect(await menuState()).toEqual([
      { id: 'meal', price: 5500, available: false },
      { id: 'other', price: 1000, available: true },
    ])
  } finally {
    await pool.end()
    await client.query('DROP SCHEMA IF EXISTS ' + schema + ' CASCADE')
    await client.end()
    vi.unstubAllEnvs()
  }
})
