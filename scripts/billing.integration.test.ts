import { createHmac } from 'node:crypto'
import { Client } from 'pg'
import { expect, test, vi } from 'vitest'
import { payments, subscriptions, users, stores } from '@/lib/schema'
import { migrate } from './migrations'

const owner = { id: 'owner', email: 'demo@example.test', name: 'Demo' }
const checkout = 'https://example.test/checkout'
const create = vi.fn(async () => ({ id: 'annual', init_point: checkout }))
const agreement = {
  id: 'annual',
  status: 'authorized',
  next_payment_date: '2100-01-01T00:00:00Z',
  last_modified: '2099-01-01T00:00:00Z',
}
const get = vi.fn(async () => agreement)
vi.mock('next/cache', () => ({ revalidatePath: vi.fn() }))
vi.mock('server-only', () => ({}))
vi.mock('@/env', () => ({
  serverEnv: { MP_ACCESS_TOKEN: 'fixture', MP_WEBHOOK_SECRET: 'fixture' },
  clientEnv: { NEXT_PUBLIC_APP_URL: 'https://example.test' },
}))
vi.mock('@/lib/session', () => ({ currentUser: async () => owner }))
vi.mock('mercadopago', () => ({
  MercadoPagoConfig: class {},
  PreApproval: class {
    create = create
    get = get
  },
}))

function notification(type: string, id: string) {
  const signature = createHmac('sha256', 'fixture')
    .update(`id:${id};request-id:demo;ts:123;`)
    .digest('hex')
  return new Request('https://example.test/api/mercadopago?data.id=' + id, {
    method: 'POST',
    headers: {
      'x-signature': 'ts=123,v1=' + signature,
      'x-request-id': 'demo',
    },
    body: JSON.stringify({ type, data: { id } }),
  })
}

test('checkout and signed payment retries preserve one charge and the newest agreement', async () => {
  const url = new URL(process.env.DATABASE_URL ?? '')
  expect(['127.0.0.1', 'localhost', '[::1]']).toContain(url.hostname)
  const schema = 'billing_test_' + crypto.randomUUID().replaceAll('-', '')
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
    const { POST } = await import('@/app/api/checkout/route')
    const { POST: webhook } = await import('@/app/api/mercadopago/route')
    vi.stubGlobal('fetch', async () =>
      Response.json({
        id: 42,
        preapproval_id: 'annual',
        payment: { status: 'approved' },
        transaction_amount: 299000,
        payment_date: '2099-01-01T00:00:00Z',
      }),
    )
    const payment = () =>
      webhook(notification('subscription_authorized_payment', '42'))
    const renewal = () =>
      webhook(notification('subscription_preapproval', 'annual'))
    const { syncPreapprovalById } = await import('@/lib/queries/subscription')
    const request = (payload: object = { annual: true }) =>
      POST(
        new Request('https://example.test/api/checkout', {
          method: 'POST',
          headers: { 'content-type': 'application/json' },
          body: JSON.stringify({ planType: 'PRO', ...payload }),
        }),
      )
    expect((await request({ price: 1 })).status).toBe(400)
    // No checkout may provision an owner without their first-store trial.
    expect((await request()).status).toBe(409)
    expect(await db.$count(users)).toBe(0)
    expect(create).not.toHaveBeenCalled()
    await db.insert(users).values({
      userId: owner.id,
      email: owner.email,
      name: owner.name,
      imageUrl: '',
    })
    expect((await request()).status).toBe(409)
    await db.insert(stores).values({
      userId: owner.id,
      name: 'Café',
      address: '',
      description: '',
      citySlug: 'carta',
      cityName: '',
      province: '',
      latitude: 0,
      longitude: 0,
      phone: '',
    })
    // A notification that beats the database commit must not be acknowledged.
    expect((await payment()).status).toBe(503)
    expect((await renewal()).status).toBe(503)
    expect(await db.$count(payments)).toBe(0)
    const responses = await Promise.all([request(), request(), request()])
    for (const response of responses)
      expect(await response.json()).toEqual({ initPoint: checkout })
    expect(create).toHaveBeenCalledExactlyOnceWith({
      body: expect.objectContaining({
        payer_email: owner.email,
        external_reference: owner.id,
        auto_recurring: {
          frequency: 12,
          frequency_type: 'months',
          transaction_amount: 299000,
          currency_id: 'ARS',
        },
      }),
    })
    expect((await request({ annual: false })).status).toBe(409)
    await syncPreapprovalById('old')
    expect(await db.query.subscriptions.findFirst()).toMatchObject({
      mpPreapprovalId: 'annual',
      status: 'PENDING',
      locationLimit: 1,
    })
    expect(
      (await webhook(notification('subscription_authorized_payment', '43')))
        .status,
    ).toBe(503)
    const duplicates = await Promise.all([payment(), payment()])
    expect(duplicates.map((result) => result.status)).toEqual([200, 200])
    expect(await db.$count(payments)).toBe(1)
    expect(await db.query.payments.findFirst()).toMatchObject({
      paymentId: '42',
      userId: owner.id,
      status: 'approved',
      amount: 299000,
    })
    // An old agreement snapshot can arrive after the payment was reconciled.
    get.mockResolvedValueOnce({
      ...agreement,
      status: 'paused',
      last_modified: '2098-01-01T00:00:00Z',
      next_payment_date: '2099-01-01T00:00:00Z',
    })
    expect((await renewal()).status).toBe(200)
    expect(await db.query.subscriptions.findFirst()).toMatchObject({
      status: 'ACTIVE',
      currentPeriodEnd: new Date(agreement.next_payment_date),
      mpLastModified: new Date(agreement.last_modified),
    })
    expect((await request()).status).toBe(409)
    await db
      .update(subscriptions)
      .set({ status: 'CANCELLED', locationLimit: 3 })
    await syncPreapprovalById('annual')
    expect((await request()).status).toBe(409)
    expect(await db.query.subscriptions.findFirst()).toMatchObject({
      status: 'CANCELLED',
      locationLimit: 3,
    })
    expect(create).toHaveBeenCalledTimes(1)
    // A new monthly agreement after expiry must not inherit the annual version
    // or the legacy three-location allowance.
    await db.update(subscriptions).set({ currentPeriodEnd: new Date(0) })
    create.mockResolvedValueOnce({ id: 'monthly', init_point: checkout })
    expect((await request({ annual: false })).status).toBe(200)
    expect(create).toHaveBeenLastCalledWith({
      body: expect.objectContaining({
        auto_recurring: {
          frequency: 1,
          frequency_type: 'months',
          transaction_amount: 29900,
          currency_id: 'ARS',
        },
      }),
    })
    expect(await db.query.subscriptions.findFirst()).toMatchObject({
      status: 'PENDING',
      annual: false,
      mpPreapprovalId: 'monthly',
      mpLastModified: null,
      currentPeriodEnd: null,
      locationLimit: 1,
    })
    expect((await renewal()).status).toBe(503)
    get.mockResolvedValueOnce({ ...agreement, id: 'monthly' })
    expect(
      (await webhook(notification('subscription_preapproval', 'monthly')))
        .status,
    ).toBe(200)
    vi.stubGlobal('fetch', async () =>
      Response.json({
        id: 44,
        preapproval_id: 'monthly',
        payment: { status: 'rejected' },
        transaction_amount: 29900,
      }),
    )
    get.mockResolvedValueOnce({
      ...agreement,
      id: 'monthly',
      status: 'paused',
      last_modified: '2099-02-01T00:00:00Z',
    })
    expect(
      (await webhook(notification('subscription_authorized_payment', '44')))
        .status,
    ).toBe(200)
    expect(await db.query.subscriptions.findFirst()).toMatchObject({
      status: 'INACTIVE',
      currentPeriodStart: null,
      mpPreapprovalId: 'monthly',
    })
    expect((await request({ annual: false })).status).toBe(409)
    expect(create).toHaveBeenCalledTimes(2)
  } finally {
    vi.unstubAllGlobals()
    await pool.end()
    await client.query('DROP SCHEMA IF EXISTS ' + schema + ' CASCADE')
    await client.end()
    vi.unstubAllEnvs()
  }
})
