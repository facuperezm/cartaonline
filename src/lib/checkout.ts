import 'server-only'

import { and, eq, isNull } from 'drizzle-orm'
import { PreApproval } from 'mercadopago'

import { proTerms } from '@/config/plans'
import { clientEnv } from '@/env'
import { db } from '@/lib/db'
import { mercadopago } from '@/lib/mercadopago'
import { stores, subscriptions, users } from '@/lib/schema'
import { getSubscriptionUiState } from '@/lib/subscription'

export class CheckoutConflict extends Error {}

export function startCheckout(
  user: { id: string; name: string; email: string; image?: string | null },
  annual: boolean,
) {
  const userId = user.id
  return db.transaction(async (tx) => {
    // Serialize retries, including double clicks before the first agreement exists.
    const [owner] = await tx
      .select({ id: users.id })
      .from(users)
      .where(and(eq(users.userId, userId), isNull(users.deletedAt)))
      .for('update')
    if (!owner)
      throw new CheckoutConflict('Creá tu local antes de suscribirte.')
    const [existing] = await tx
      .select()
      .from(subscriptions)
      .where(eq(subscriptions.userId, userId))
      .for('update')
    if (existing?.status === 'PENDING' && existing.mpPreapprovalId) {
      if (annual !== existing.annual)
        throw new CheckoutConflict(
          'Ya hay un pago pendiente con otra frecuencia.',
        )
      const url =
        existing.checkoutUrl ??
        (
          await new PreApproval(mercadopago).get({
            id: existing.mpPreapprovalId,
          })
        ).init_point
      if (url) return url
      throw new CheckoutConflict('Tu pago está pendiente de confirmación.')
    }
    const state = getSubscriptionUiState(existing)
    if (state.kind !== 'free' && state.kind !== 'cancelled-expired') {
      throw new CheckoutConflict('Ya tenés una suscripción.')
    }
    if (existing?.status === 'INACTIVE' && existing.mpPreapprovalId) {
      throw new CheckoutConflict(
        'Revisá tu suscripción pausada en Mercado Pago.',
      )
    }
    const count = await tx.$count(
      stores,
      and(eq(stores.userId, userId), isNull(stores.deletedAt)),
    )
    if (!count)
      throw new CheckoutConflict('Creá tu local antes de suscribirte.')
    if (count > 1)
      throw new CheckoutConflict(
        'Para varios locales, consultanos por el plan Negocios.',
      )

    const remote = await new PreApproval(mercadopago).create({
      body: {
        back_url: new URL('/dashboard/billing', clientEnv.NEXT_PUBLIC_APP_URL)
          .href,
        reason: annual ? 'Carta Online Pro anual' : 'Carta Online Pro mensual',
        auto_recurring: proTerms(annual),
        payer_email: user.email,
        status: 'pending',
        external_reference: userId,
      },
    })
    if (!remote.id || !remote.init_point)
      throw new Error('Missing checkout URL')
    const agreement = {
      planType: 'PRO',
      status: 'PENDING',
      annual,
      locationLimit: 1,
      mpPreapprovalId: remote.id,
      mpLastModified: null,
      checkoutUrl: remote.init_point,
      currentPeriodStart: null,
      currentPeriodEnd: null,
      nextPaymentDate: null,
    } as const
    await tx
      .insert(subscriptions)
      .values({ userId, ...agreement })
      .onConflictDoUpdate({
        target: subscriptions.userId,
        set: agreement,
      })
    return remote.init_point
  })
}
