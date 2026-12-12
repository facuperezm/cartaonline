import { metric } from '@vercel/functions'
import { z } from 'zod'
import { PAYABLE_PLAN_TYPES } from '@/config/plans'
import { serverEnv } from '@/env'
import { currentUser } from '@/lib/session'
import { CheckoutConflict, startCheckout } from '@/lib/checkout'

const checkoutSchema = z.strictObject({
  planType: z.enum(PAYABLE_PLAN_TYPES),
  annual: z.boolean().default(false),
})

export async function POST(request: Request) {
  const user = await currentUser()
  if (!user) return Response.json({ error: 'No autorizado' }, { status: 401 })
  if (!request.headers.get('content-type')?.startsWith('application/json')) {
    return Response.json({ error: 'Se requiere JSON' }, { status: 415 })
  }
  const parsed = checkoutSchema.safeParse(
    await request.json().catch(() => null),
  )
  if (!parsed.success)
    return Response.json({ error: 'Datos inválidos' }, { status: 400 })
  if (!serverEnv.MP_ACCESS_TOKEN || !serverEnv.MP_WEBHOOK_SECRET) {
    return Response.json(
      { error: 'Mercado Pago no está disponible.' },
      { status: 503 },
    )
  }
  const started = performance.now()
  try {
    const initPoint = await startCheckout(user, parsed.data.annual)
    metric('checkout.requests', 1, { outcome: 'ready' })
    return Response.json({ initPoint })
  } catch (error) {
    if (error instanceof CheckoutConflict) {
      metric('checkout.requests', 1, { outcome: 'conflict' })
      return Response.json({ error: error.message }, { status: 409 })
    }
    metric('checkout.requests', 1, { outcome: 'error' })
    console.error('[MP_CHECKOUT_ERROR]')
    return Response.json(
      { error: 'Error al crear la suscripción' },
      { status: 502 },
    )
  } finally {
    metric('checkout.duration_ms', performance.now() - started)
  }
}
