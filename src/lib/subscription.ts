import type { Subscription } from '@/lib/schema'

import { LEGACY_PRO, PLANS, type Plan } from '@/config/plans'

type SubscriptionLike =
  | Pick<
      Subscription,
      'status' | 'planType' | 'currentPeriodEnd' | 'locationLimit'
    >
  | null
  | undefined

const BASIC_PLAN = PLANS.find((p) => p.planType === 'BASIC')

if (!BASIC_PLAN) {
  throw new Error('BASIC plan missing from PLANS config')
}

export function getPlan(planType: Subscription['planType']): Plan {
  return PLANS.find((p) => p.planType === planType) ?? (BASIC_PLAN as Plan)
}

/**
 * The plan a user is entitled to right now. Cancelled subscriptions
 * stay on their paid plan until currentPeriodEnd (grace period).
 */
export function getActivePlan(
  subscription: SubscriptionLike,
  trialUntil?: Date | null,
): Plan {
  const fallback =
    trialUntil && trialUntil > new Date()
      ? getPlan('PRO')
      : (BASIC_PLAN as Plan)
  if (!subscription) {
    return fallback
  }

  const inGracePeriod =
    subscription.status === 'CANCELLED' &&
    subscription.currentPeriodEnd !== null &&
    subscription.currentPeriodEnd > new Date()

  const entitled = subscription.status === 'ACTIVE' || inGracePeriod

  if (!entitled) return fallback
  if (subscription.planType === 'PRO' && subscription.locationLimit === 3) {
    return LEGACY_PRO
  }
  return getPlan(subscription.planType)
}

/**
 * Discriminated UI state for the billing page Pro card.
 */
export type SubscriptionUiState =
  | { kind: 'free' }
  | { kind: 'pending' }
  | { kind: 'active' }
  | { kind: 'cancelled-grace'; until: Date }
  | { kind: 'cancelled-expired' }

export function getSubscriptionUiState(
  subscription: SubscriptionLike,
): SubscriptionUiState {
  if (!subscription || subscription.status === 'INACTIVE') {
    return { kind: 'free' }
  }

  if (subscription.status === 'PENDING') {
    return { kind: 'pending' }
  }

  if (subscription.status === 'ACTIVE') {
    return { kind: 'active' }
  }

  if (subscription.status === 'CANCELLED' && subscription.currentPeriodEnd) {
    return subscription.currentPeriodEnd > new Date()
      ? { kind: 'cancelled-grace', until: subscription.currentPeriodEnd }
      : { kind: 'cancelled-expired' }
  }

  return { kind: 'free' }
}
