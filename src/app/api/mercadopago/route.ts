import { eq } from 'drizzle-orm'
import { payments, subscriptions } from '@/lib/schema'
import { syncPreapprovalById } from '@/lib/queries/subscription'
import { revalidatePath } from 'next/cache'

import { serverEnv } from '@/env'
import { db } from '@/lib/db'
import {
  fetchAuthorizedPayment,
  verifyMercadoPagoSignature,
} from '@/lib/mercadopago'

async function recordAuthorizedPayment(paymentId: string) {
  const payment = await fetchAuthorizedPayment(paymentId)
  const preapprovalId = payment.preapproval_id
  const status = payment.payment?.status ?? payment.status
  if (
    !payment.id ||
    String(payment.id) !== paymentId ||
    !preapprovalId ||
    !status
  ) {
    return false
  }

  const subscription = await db.query.subscriptions.findFirst({
    where: eq(subscriptions.mpPreapprovalId, preapprovalId),
  })
  if (!subscription) {
    return false
  }

  const paymentRecord = {
    status,
    amount: Number(payment.transaction_amount ?? 0),
    currency: payment.currency_id ?? 'ARS',
    paymentMethod: payment.payment_method_id ?? null,
    rawPayload: payment,
  }

  await db
    .insert(payments)
    .values({
      paymentId: String(payment.id),
      provider: 'mercadopago',
      userId: subscription.userId,
      subscriptionId: subscription.id,
      ...paymentRecord,
    })
    .onConflictDoUpdate({ target: payments.paymentId, set: paymentRecord })

  // A rejected debit can also coincide with a paused or expired agreement.
  const date =
    payment.payment_date ?? payment.debit_date ?? payment.date_created
  return syncPreapprovalById(
    preapprovalId,
    paymentRecord.status === 'approved' && date ? new Date(date) : undefined,
  )
}

export async function POST(request: Request) {
  const verification = verifyMercadoPagoSignature(
    request,
    serverEnv.MP_WEBHOOK_SECRET,
  )
  if (!verification.valid) {
    console.warn('[MP_WEBHOOK_INVALID_SIGNATURE]', verification.reason)
    return Response.json({ error: 'invalid-signature' }, { status: 401 })
  }

  if (!serverEnv.MP_ACCESS_TOKEN) {
    return Response.json(
      { error: 'payment-service-unavailable' },
      { status: 503 },
    )
  }

  const body = (await request.json().catch(() => null)) as {
    type?: string
    data?: { id?: string }
  } | null

  const type = body?.type
  const params = new URL(request.url).searchParams
  const dataId = params.get('data.id') ?? params.get('id')
  if (!dataId || String(body?.data?.id) !== dataId) {
    return Response.json({ error: 'invalid-id' }, { status: 400 })
  }

  try {
    if (
      type === 'subscription_preapproval' ||
      type === 'subscription_authorized_payment'
    ) {
      const recorded =
        type === 'subscription_preapproval'
          ? await syncPreapprovalById(dataId)
          : await recordAuthorizedPayment(dataId)
      if (!recorded) {
        return Response.json(
          { error: 'pending-reconciliation' },
          { status: 503 },
        )
      }
      revalidatePath('/dashboard/billing')
    }
    return Response.json({ ok: true })
  } catch {
    console.error('[MP_WEBHOOK_HANDLER_ERROR]')
    return Response.json({ error: 'internal' }, { status: 500 })
  }
}
