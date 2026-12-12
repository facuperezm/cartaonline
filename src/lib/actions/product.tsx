'use server'
import { and, eq, isNull } from 'drizzle-orm'
import { products, stores } from '../schema'
import { editableStore, staffRole } from '../staff'
import { auth } from '@/lib/session'
import { revalidatePath, updateTag } from 'next/cache'
import { z } from 'zod'
import { db } from '@/lib/db'
import {
  ensureCanCreateProducts,
  getOwnerPlan,
  PlanLimitError,
} from '@/lib/limits'
import { priceSchema, productSchema } from '@/lib/validations/product'

const changeSchema = z.object({
  id: z.string().min(1),
  before: priceSchema,
  after: priceSchema,
})
const operation = z.discriminatedUnion('kind', [
  z.object({
    kind: z.literal('prices'),
    changes: z.array(changeSchema).min(1),
  }),
  z.object({
    kind: z.literal('availability'),
    id: z.string(),
    available: z.boolean(),
  }),
  z.object({ kind: z.literal('remove'), id: z.string() }),
  z.object({
    kind: z.literal('save'),
    id: z.string().optional(),
    updatedAt: z.date().optional(),
    data: productSchema,
  }),
])
export async function mutateMenu(
  storeId: string,
  input: z.infer<typeof operation>,
) {
  const { userId } = await auth()
  if (!userId || typeof storeId !== 'string') {
    return 'No tenés permiso para modificar esta carta.'
  }
  const parsed = operation.safeParse(input)
  if (!parsed.success) {
    return 'Revisá los datos del producto.'
  }
  const op = parsed.data
  try {
    const message = await db.transaction(async (tx) => {
      const [store] = await tx
        .select({ userId: stores.userId })
        .from(stores)
        .where(editableStore(userId, storeId))
        .for('update')
      // A revocation can commit while the editor is waiting for the store lock.
      if (!store) return 'No tenés permiso para modificar esta carta.'
      if (store.userId !== userId) {
        const role = await staffRole(userId, storeId, tx)
        if (!role) return 'No tenés permiso para modificar esta carta.'
        if (role !== 'manager' && op.kind !== 'availability')
          return 'Tu permiso solo permite cambiar la disponibilidad.'
      }
      const match = (id: string) =>
        and(
          eq(products.id, id),
          eq(products.storeId, storeId),
          isNull(products.deletedAt),
        )
      function check(result: { rowCount: number | null }) {
        if (result.rowCount !== 1)
          throw Error('Producto modificado o eliminado')
      }
      switch (op.kind) {
        case 'save':
          if (op.id) {
            check(
              await tx
                .update(products)
                .set(op.data)
                .where(
                  and(
                    match(op.id),
                    op.updatedAt
                      ? eq(products.updatedAt, op.updatedAt)
                      : undefined,
                  ),
                ),
            )
          } else {
            await ensureCanCreateProducts(store.userId, storeId, 1, tx)
            await tx.insert(products).values({ ...op.data, storeId })
          }
          break
        case 'remove':
          check(await tx.delete(products).where(match(op.id)))
          break
        case 'availability':
          check(
            await tx
              .update(products)
              .set({ available: op.available })
              .where(match(op.id)),
          )
          break
        case 'prices':
          if (
            op.changes.length > 1 &&
            (await getOwnerPlan(store.userId, tx)).planType === 'BASIC'
          )
            return 'Suscribite a Pro para ajustar varios precios a la vez.'
          // A stale price must roll back every row, including on undo.
          for (const { id, before, after } of op.changes) {
            check(
              await tx
                .update(products)
                .set({ price: after })
                .where(and(match(id), eq(products.price, before))),
            )
          }
      }
    })
    if (message) return message
  } catch (error) {
    return error instanceof PlanLimitError
      ? error.message
      : 'No se guardó el cambio. Actualizá la página y volvé a intentar.'
  }
  updateTag(`store-${storeId}`)
  revalidatePath(`/dashboard/stores/${storeId}`)
  return null
}
