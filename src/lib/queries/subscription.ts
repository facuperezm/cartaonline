import 'server-only'

import { and, eq, ne, or, isNull, lte } from 'drizzle-orm'
import { PreApproval } from 'mercadopago'

import { db } from '@/lib/db'
import { mapMercadoPagoStatus, mercadopago } from '@/lib/mercadopago'
import { subscriptions } from '@/lib/schema'
import { auth } from '@/lib/session'

// A delayed event for an old agreement must never replace a newer agreement.
export async function syncPreapprovalById(id: string, periodStart?: Date) {
  // Checkout may still be committing. Ask for redelivery until the agreement exists.
  const current = await db.query.subscriptions.findFirst({
    where: eq(subscriptions.mpPreapprovalId, id),
    columns: { mpLastModified: true, status: true },
  })
  if (!current) return false
  if (current.status === 'CANCELLED') return true
  const remote = await new PreApproval(mercadopago).get({ id })
  if (remote.id !== id) throw new Error('Unexpected agreement')
  const modified = remote.last_modified
    ? new Date(remote.last_modified)
    : undefined
  if (current.mpLastModified && !modified)
    throw new Error('Missing agreement version')
  const status = mapMercadoPagoStatus(remote.status)
  const next = remote.next_payment_date
    ? new Date(remote.next_payment_date)
    : undefined
  await db
    .update(subscriptions)
    .set({
      status,
      mpLastModified: modified,
      nextPaymentDate: next,
      currentPeriodEnd: status === 'ACTIVE' ? next : undefined,
      currentPeriodStart: periodStart,
      checkoutUrl: status === 'PENDING' ? remote.init_point : null,
    })
    .where(
      and(
        eq(subscriptions.mpPreapprovalId, id),
        // Compare in SQL because parallel requests can finish in reverse order.
        or(
          isNull(subscriptions.mpLastModified),
          modified ? lte(subscriptions.mpLastModified, modified) : undefined,
        ),
        !modified && next && status === 'ACTIVE'
          ? or(
              isNull(subscriptions.currentPeriodEnd),
              lte(subscriptions.currentPeriodEnd, next),
            )
          : undefined,
        status === 'CANCELLED'
          ? undefined
          : ne(subscriptions.status, 'CANCELLED'),
        periodStart
          ? or(
              isNull(subscriptions.currentPeriodStart),
              lte(subscriptions.currentPeriodStart, periodStart),
            )
          : undefined,
      ),
    )
  return true
}

export async function refreshSubscriptionFromPreapproval(
  preapprovalId: string,
) {
  const { userId } = await auth()
  if (!userId) return
  const [owned] = await db
    .select({ id: subscriptions.id })
    .from(subscriptions)
    .where(
      and(
        eq(subscriptions.userId, userId),
        eq(subscriptions.mpPreapprovalId, preapprovalId),
      ),
    )
  if (!owned) return
  try {
    await syncPreapprovalById(preapprovalId)
  } catch {
    console.error('[REFRESH_SUBSCRIPTION_ERROR]')
  }
}
