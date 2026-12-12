import 'server-only'

import { and, eq, isNull } from 'drizzle-orm'
import { stores, users, products, subscriptions } from './schema'
import { db } from '@/lib/db'
import { getActivePlan } from '@/lib/subscription'

type Connection = Pick<typeof db, 'select' | '$count'>
export class PlanLimitError extends Error {
  code = 'PLAN_LIMIT' as const

  constructor(message: string) {
    super(message)
    this.name = 'PlanLimitError'
  }
}

export async function getOwnerPlan(userId: string, tx: Connection = db) {
  const [owner] = await tx
    .select({ subscription: subscriptions, trialUntil: users.trialUntil })
    .from(users)
    .leftJoin(subscriptions, eq(subscriptions.userId, users.userId))
    .where(eq(users.userId, userId))
  return getActivePlan(owner?.subscription, owner?.trialUntil)
}

export async function ensureCanCreateStore(
  userId: string,
  tx: Connection,
): Promise<void> {
  const [storeCount, plan] = await Promise.all([
    tx.$count(stores, and(eq(stores.userId, userId), isNull(stores.deletedAt))),
    getOwnerPlan(userId, tx),
  ])

  if (storeCount >= plan.storeLimit) {
    const word = plan.storeLimit === 1 ? 'local' : 'locales'
    throw new PlanLimitError(
      `Llegaste al límite del plan ${plan.name} (${plan.storeLimit} ${word}). Revisá las opciones en Pagos.`,
    )
  }
}

export async function ensureCanCreateProducts(
  userId: string,
  storeId: string,
  count = 1,
  tx: Connection = db,
): Promise<void> {
  const [productCount, plan] = await Promise.all([
    tx.$count(
      products,
      and(eq(products.storeId, storeId), isNull(products.deletedAt)),
    ),
    getOwnerPlan(userId, tx),
  ])

  if (plan.productLimit === null) {
    return
  }

  if (productCount + count > plan.productLimit) {
    const remaining = Math.max(0, plan.productLimit - productCount)
    throw new PlanLimitError(
      `Llegaste al límite del plan ${plan.name} (${plan.productLimit} productos). Te quedan ${remaining} cupos. Suscribite a Pro para tener productos ilimitados.`,
    )
  }
}

// Serialize concurrent adds and imports for the same menu before counting its slots.
export function addProducts(
  userId: string,
  storeId: string,
  rows: Omit<typeof products.$inferInsert, 'storeId'>[],
) {
  return db.transaction(async (tx) => {
    const owned = await tx
      .select({ id: stores.id })
      .from(stores)
      .where(ownedStore(userId, storeId))
      .for('update')
    if (!owned.length) {
      throw new Error('Local no encontrado.')
    }
    await ensureCanCreateProducts(userId, storeId, rows.length, tx)
    await tx.insert(products).values(rows.map((row) => ({ ...row, storeId })))
  })
}

export function ownedStore(userId: string, storeId: string) {
  return and(
    eq(stores.id, storeId),
    eq(stores.userId, userId),
    isNull(stores.deletedAt),
  )
}
