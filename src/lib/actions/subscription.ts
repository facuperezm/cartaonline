'use server'

import { auth } from '@/lib/session'
import { PreApproval } from 'mercadopago'
import { revalidatePath } from 'next/cache'

import { eq } from 'drizzle-orm'
import { subscriptions } from '@/lib/schema'
import { db } from '@/lib/db'
import { mercadopago } from '@/lib/mercadopago'

type ActionResult = { success: true } | { success: false; error: string }

export async function cancelSubscription(): Promise<ActionResult> {
  const { userId } = await auth()
  if (!userId) {
    return { success: false, error: 'No autorizado.' }
  }

  const subscription = await db.query.subscriptions.findFirst({
    where: eq(subscriptions.userId, userId),
  })

  if (!subscription?.mpPreapprovalId) {
    return { success: false, error: 'No se encontró una suscripción activa.' }
  }

  if (subscription.status !== 'ACTIVE') {
    return {
      success: false,
      error: 'Esta suscripción no se puede cancelar en su estado actual.',
    }
  }

  try {
    await new PreApproval(mercadopago).update({
      id: subscription.mpPreapprovalId,
      body: { status: 'cancelled' },
    })

    await db
      .update(subscriptions)
      .set({
        status: 'CANCELLED',
        currentPeriodEnd:
          subscription.currentPeriodEnd ?? subscription.nextPaymentDate,
        checkoutUrl: null,
      })
      .where(eq(subscriptions.mpPreapprovalId, subscription.mpPreapprovalId))

    revalidatePath('/dashboard/billing')
    return { success: true }
  } catch {
    console.error('[CANCEL_SUBSCRIPTION_ERROR]')
    return {
      success: false,
      error: 'No se pudo cancelar la suscripción. Intentalo de nuevo.',
    }
  }
}
