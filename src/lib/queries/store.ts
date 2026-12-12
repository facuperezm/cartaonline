import 'server-only'
import { editableStore } from '../staff'

import { and, eq, isNull, ne, gte } from 'drizzle-orm'
import { stores as locations, products, menuDays } from '../schema'
import { auth } from '@/lib/session'
import { cacheLife, cacheTag } from 'next/cache'
import { cache } from 'react'
import { db } from '../db'
import { isOnMenu, menuClock } from '../menu-time'
import { getActivePlan } from '../subscription'

export const getStoresByCity = async (city: string) => {
  'use cache'
  cacheTag(`stores-city-${city}`)
  cacheLife({ stale: 300, revalidate: 3600, expire: 86_400 })

  const stores = await db.query.stores.findMany({
    where: and(
      eq(locations.citySlug, city),
      ne(locations.cityName, ''),
      isNull(locations.deletedAt),
      eq(locations.status, 'ACTIVE'),
    ),
    with: {
      banner: true,
      logo: true,
    },
  })

  return stores
}

const menuProducts = {
  where: isNull(products.deletedAt),
  orderBy: [
    products.category,
    products.position,
    products.createdAt,
    products.id,
  ],
}

export const getOwnerStore = cache(async (id: string) => {
  const { userId } = await auth()
  if (!userId) {
    return null
  }
  const { day } = menuClock(new Date())
  day.setUTCDate(day.getUTCDate() - 6)
  const store = await db.query.stores.findFirst({
    where: editableStore(userId, id),
    with: {
      banner: true,
      logo: true,
      products: menuProducts,
      schedules: true,
      days: { where: gte(menuDays.day, day) },
    },
  })
  return store ? { ...store, editorOnly: store.userId !== userId } : null
})

async function readPublicMenu(id: string) {
  'use cache'
  cacheTag(`store-${id}`)
  cacheLife({ stale: 0, revalidate: 300, expire: 3600 })
  const menu = await db.query.stores.findFirst({
    where: and(
      eq(locations.id, id),
      eq(locations.status, 'ACTIVE'),
      isNull(locations.deletedAt),
    ),
    columns: {
      id: true,
      citySlug: true,
      name: true,
      theme: true,
      description: true,
      phone: true,
      address: true,
      cityName: true,
    },
    with: {
      banner: { columns: { url: true } },
      logo: { columns: { url: true } },
      user: {
        columns: {
          trialUntil: true,
        },
        with: {
          subscription: {
            columns: {
              status: true,
              planType: true,
              currentPeriodEnd: true,
              locationLimit: true,
            },
          },
        },
      },
      schedules: true,
      products: {
        ...menuProducts,
        columns: {
          id: true,
          name: true,
          description: true,
          category: true,
          price: true,
          available: true,
          photoUrl: true,
          dietary: true,
        },
      },
    },
  })
  return menu
}

export const getStoreById = cache(async (id: string) => {
  if (id.length > 120) {
    return null
  }
  const result = await readPublicMenu(id)
  if (!result) {
    // A paused menu has an existing printed QR. Never send the hidden restaurant data.
    const paused = await db.query.stores.findFirst({
      where: and(
        eq(locations.id, id),
        eq(locations.status, 'INACTIVE'),
        isNull(locations.deletedAt),
      ),
      columns: { id: true },
    })
    return paused ? { paused: true as const } : null
  }
  const { schedules, user, ...store } = result
  const now = menuClock(new Date())
  const hidden = new Set(
    schedules.filter((s) => !isOnMenu(s, now)).map((s) => s.category),
  )
  return {
    ...store,
    paused: false as const,
    showAttribution:
      getActivePlan(user.subscription, user.trialUntil).planType === 'BASIC',
    products: store.products.filter((p) => !hidden.has(p.category)),
  }
})

export const getStoreByUserId = async (userId: string) => {
  const store = await db.query.stores.findMany({
    where: editableStore(userId),
  })
  return store
}
