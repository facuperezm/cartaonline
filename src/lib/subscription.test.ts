import { proTerms } from '@/config/plans'
import assert from 'node:assert/strict'
import { test } from 'vitest'
import { getActivePlan } from './subscription'

const before = new Date(0)
const after = new Date('2100-01-01')
test('new owners can publish more than fifteen items for fourteen days without a charge', () => {
  assert.equal(getActivePlan(null, after).productLimit, null)
  assert.equal(getActivePlan(null, before).productLimit, 15)
  assert.equal(getActivePlan(null).productLimit, 15)
})
test('trial expiry does not shorten a paid term or extend cancellation grace', () => {
  const plan = {
    planType: 'PRO',
    status: 'CANCELLED',
    currentPeriodEnd: after,
    locationLimit: 3,
  } as const
  assert.equal(getActivePlan(plan, before).storeLimit, 3)
  assert.equal(
    getActivePlan({ ...plan, currentPeriodEnd: before }, before).storeLimit,
    1,
  )
  assert.equal(
    getActivePlan({ ...plan, status: 'ACTIVE' }, before).storeLimit,
    3,
  )
  assert.equal(
    getActivePlan({ ...plan, status: 'PENDING' }, before).storeLimit,
    1,
  )
})

test('new Pro covers one location and grants two months free when billed annually', () => {
  const plan = getActivePlan({
    planType: 'PRO',
    status: 'ACTIVE',
    currentPeriodEnd: after,
    locationLimit: 1,
  })
  assert.equal(plan.storeLimit, 1)
  assert.equal(plan.priceArs, 29_900)
  assert.equal(proTerms(false).transaction_amount, plan.priceArs)
  assert.equal(proTerms(true).transaction_amount, 299_000)
  assert.equal(proTerms(true).frequency, 12)
  assert.equal(getActivePlan(null, after).storeLimit, 1)
})
