'use server'
import { auth } from '@/lib/session'
import { revalidatePath, updateTag } from 'next/cache'
import { z } from 'zod'
import { db } from '@/lib/db'
import { and, eq, isNull } from 'drizzle-orm'
import { menuSchedules, products } from '../schema'
import { getOwnerPlan, ownedStore } from '@/lib/limits'

const minute = z.number().int().min(0).max(1439)
const schedule = z
  .object({
    days: z.array(z.number().int().min(0).max(6)).min(1).max(7),
    start: minute,
    end: minute,
  })
  .refine((s) => s.start !== s.end)

export async function changeSchedule(
  storeId: string,
  category: string,
  hours: z.infer<typeof schedule> | null,
) {
  const { userId } = await auth()
  if (
    !userId ||
    typeof storeId !== 'string' ||
    typeof category !== 'string' ||
    !(await db.query.stores.findFirst({
      where: ownedStore(userId, storeId),
      columns: { id: true },
    }))
  ) {
    return 'No tenés permiso para editar esta carta.'
  }
  if (hours === null) {
    await db
      .delete(menuSchedules)
      .where(
        and(
          eq(menuSchedules.storeId, storeId),
          eq(menuSchedules.category, category),
        ),
      )
  } else {
    const parsed = schedule.safeParse(hours)
    if (!parsed.success) {
      return 'Elegí al menos un día y dos horarios distintos.'
    }
    if ((await getOwnerPlan(userId)).planType === 'BASIC') {
      return 'Necesitás Pro para programar categorías.'
    }
    if (
      !(await db.query.products.findFirst({
        where: and(
          eq(products.storeId, storeId),
          eq(products.category, category),
          isNull(products.deletedAt),
        ),
        columns: { id: true },
      }))
    ) {
      return 'La categoría no tiene productos.'
    }
    await db
      .insert(menuSchedules)
      .values({ storeId, category, ...parsed.data })
      .onConflictDoUpdate({
        target: [menuSchedules.storeId, menuSchedules.category],
        set: parsed.data,
      })
  }
  updateTag(`store-${storeId}`)
  revalidatePath(`/dashboard/stores/${storeId}`)
  return null
}
