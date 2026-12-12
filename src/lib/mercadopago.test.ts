import { createHmac } from 'node:crypto'
import { expect, test, vi } from 'vitest'
import { verifyMercadoPagoSignature } from './mercadopago'

vi.mock('server-only', () => ({}))
vi.mock('@/lib/queries/subscription', () => ({ syncPreapprovalById: vi.fn() }))
vi.mock('@/env', () => ({ serverEnv: { MP_WEBHOOK_SECRET: 'fixture' } }))

test('a webhook must be signed and a payment outage must not acknowledge an unprocessed event', async () => {
  const signature = createHmac('sha256', 'fixture')
    .update('id:abc12;request-id:demo;ts:123;')
    .digest('hex')
  const request = (id: string) =>
    new Request('https://example.test/?data.id=' + id, {
      headers: {
        'x-signature': 'ts=123, v1=' + signature,
        'x-request-id': 'demo',
      },
    })
  const { POST } = await import('@/app/api/mercadopago/route')
  expect((await POST(request('ABC12'))).status).toBe(503)
  expect(verifyMercadoPagoSignature(request('ABC12'), 'fixture').valid).toBe(
    true,
  )
  expect(verifyMercadoPagoSignature(request('ABC12'), undefined).valid).toBe(
    false,
  )
  expect(verifyMercadoPagoSignature(request('abc13'), 'fixture').valid).toBe(
    false,
  )
})
