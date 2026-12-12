import { existsSync } from 'node:fs'
import { user } from '../src/lib/auth-schema'
import { users, stores, products } from '../src/lib/schema'
async function run() {
  if (existsSync('.env')) process.loadEnvFile()
  const url = new URL(process.env.DATABASE_URL ?? '')
  if (
    !['localhost', '127.0.0.1', '[::1]'].includes(url.hostname) ||
    url.searchParams.has('host') ||
    process.env.NODE_ENV === 'production'
  )
    throw Error('Local development only')
  const { db, pool } = await import('../src/lib/db')
  try {
    await db.transaction(async (tx) => {
      const owner = { name: 'Cocina', email: 'owner@example.test' }
      const userId = 'demo-owner'
      await tx
        .insert(user)
        .values({ id: userId, ...owner })
        .onConflictDoNothing({ target: user.id })
      await tx
        .insert(users)
        .values({ userId, ...owner, imageUrl: '' })
        .onConflictDoNothing({ target: users.userId })
      const [store] = await tx
        .insert(stores)
        .values({
          id: 'casa',
          name: 'Casa Córdoba',
          userId,
          citySlug: 'cordoba',
          cityName: 'Córdoba',
          latitude: 0,
          longitude: 0,
          province: 'Córdoba',
          description: 'Cocina de estación',
          address: '',
          phone: '',
        })
        .onConflictDoNothing({ target: stores.id })
        .returning()
      if (store)
        await tx.insert(products).values({
          storeId: store.id,
          name: 'Empanadas',
          category: 'Entradas',
          description: 'De carne cortada a cuchillo',
          price: 2400,
        })
    })
  } finally {
    await pool.end()
  }
}
void run()
