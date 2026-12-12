import { strict as assert } from 'node:assert'
import { Client } from 'pg'
import { createLegacyFixture } from './legacy'

async function check() {
  const url = new URL(process.env.DATABASE_URL ?? '')
  assert.equal(url.hostname, '127.0.0.1')
  assert.equal(url.search, '')
  const setup = process.argv[2] === 'setup'
  assert.equal(url.pathname, setup ? '/carta_fixture' : '/carta_restored')
  const client = new Client({ connectionString: url.href })
  await client.connect()
  try {
    if (setup) await createLegacyFixture(client)
    // A rollback must work with the old deployment and the printed QR.
    const result = await client.query(`
      SELECT u."userId", u.email, s."citySlug", s.id, p.price, b."mpPreapprovalId",
        to_regclass('"AuthUser"') AS auth, to_regclass('carta_migrations') AS history
      FROM "User" u JOIN "Store" s ON s."userId" = u."userId"
      JOIN "Product" p ON p."storeId" = s.id
      JOIN "Subscription" b ON b."userId" = u."userId"
    `)
    assert.deepEqual(result.rows, [
      {
        userId: 'original',
        email: 'Old@example.test',
        citySlug: 'cordoba',
        id: 'printed',
        price: 2500,
        mpPreapprovalId: 'legacy',
        auth: null,
        history: null,
      },
    ])
    console.log(setup ? 'Legacy database ready' : 'Restore verified')
  } finally {
    await client.end()
  }
}
void check()
