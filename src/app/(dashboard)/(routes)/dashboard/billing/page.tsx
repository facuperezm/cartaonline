import { and, eq, isNull, inArray } from 'drizzle-orm'
import { users, stores, products } from '@/lib/schema'
import { auth } from '@/lib/session'
import type { Metadata } from 'next'
import {
  PageHeader,
  PageHeaderDescription,
  PageHeaderHeading,
} from '@/components/page-header'
import { Shell } from '@/components/shell'
import { db } from '@/lib/db'
import { refreshSubscriptionFromPreapproval } from '@/lib/queries/subscription'
import { getActivePlan, getSubscriptionUiState } from '@/lib/subscription'

import { Billing } from './_components/billing'

export const metadata: Metadata = {
  title: 'Pagos',
  description: 'Administrá tu suscripción y plan',
}

type BillingPageProps = {
  searchParams: Promise<{ preapproval_id?: string | string[] }>
}

export default async function BillingPage({ searchParams }: BillingPageProps) {
  const { userId, redirectToSignIn } = await auth()

  if (!userId) {
    return redirectToSignIn()
  }

  const params = await searchParams
  const preapprovalParam = Array.isArray(params.preapproval_id)
    ? params.preapproval_id[0]
    : params.preapproval_id

  const justReturnedFromMp = Boolean(preapprovalParam)

  if (preapprovalParam) {
    await refreshSubscriptionFromPreapproval(preapprovalParam)
  }

  const owned = and(eq(stores.userId, userId), isNull(stores.deletedAt))
  const [storeCount, productCount, owner] = await Promise.all([
    db.$count(stores, owned),
    db.$count(
      products,
      and(
        isNull(products.deletedAt),
        inArray(
          products.storeId,
          db.select({ id: stores.id }).from(stores).where(owned),
        ),
      ),
    ),
    db.query.users.findFirst({
      where: eq(users.userId, userId),
      columns: { trialUntil: true },
      with: { subscription: true },
    }),
  ])

  const subscription = owner?.subscription
  const activePlan = getActivePlan(subscription, owner?.trialUntil)
  const trial =
    activePlan.planType === 'PRO' &&
    getActivePlan(subscription).planType === 'BASIC' &&
    owner?.trialUntil
  const uiState = getSubscriptionUiState(subscription)

  return (
    <Shell className="overflow-hidden" variant="sidebar">
      <PageHeader>
        <PageHeaderHeading>Pagos</PageHeaderHeading>
        <PageHeaderDescription>Administrá tu suscripción</PageHeaderDescription>
      </PageHeader>
      {trial ? (
        <p className="rounded-lg bg-muted p-4">
          Probá Pro hasta el{' '}
          {trial.toLocaleDateString('es-AR', {
            timeZone: 'America/Argentina/Cordoba',
          })}
          . Sin cobro automático. Después seguís en Gratis y tu carta permanece
          publicada.
        </p>
      ) : null}
      <Billing
        activePlan={activePlan}
        trial={Boolean(trial)}
        annual={subscription?.annual ?? false}
        legacy={subscription?.locationLimit === 3}
        justReturnedFromMp={justReturnedFromMp}
        productCount={productCount}
        storeCount={storeCount}
        uiState={uiState}
      />
    </Shell>
  )
}
