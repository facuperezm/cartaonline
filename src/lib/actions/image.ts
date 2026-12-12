'use server'

import { metric } from '@vercel/functions'
import { and, eq, isNull } from 'drizzle-orm'
import { updateTag } from 'next/cache'
import { z } from 'zod'
import { db } from '@/lib/db'
import { imageTypes, maxBytes } from '@/lib/menu-image'
import { storage } from '@/lib/r2'
import { banners, logos, stores } from '@/lib/schema'
import { auth } from '@/lib/session'

const image = z.object({
  storeId: z.string().regex(/^[a-zA-Z0-9_-]{1,120}$/),
  kind: z.enum(['logo', 'banner', 'product']),
  size: z.number().int().min(1).max(maxBytes),
  type: z.enum(imageTypes),
  id: z.uuid().optional(),
})

type Result = { error: string } | { url: string; id: string } | { url: string }

export async function uploadImage(input: unknown): Promise<Result> {
  const parsed = image.safeParse(input)
  if (!parsed.success)
    return { error: 'Elegí una imagen JPG, PNG o WebP de hasta 4 MB.' }
  const { storeId, kind, type, size, id } = parsed.data
  const { userId } = await auth()
  const store =
    userId &&
    (await db.query.stores.findFirst({
      columns: { citySlug: true },
      where: and(
        eq(stores.id, storeId),
        eq(stores.userId, userId),
        isNull(stores.deletedAt),
      ),
    }))
  if (!store) return { error: 'No tenés permiso para cambiar esta imagen.' }
  const r2 = storage()
  if (!r2) return { error: 'La carga de imágenes no está configurada.' }
  const token = id ?? crypto.randomUUID()
  const path = `${storeId}/${kind}/${token}`
  if (!id) return { url: await r2.sign(path, type, size), id: token }

  const started = performance.now()
  let outcome = 'failed'
  try {
    const file = await r2.publish(path, kind, storeId)
    if (!file) {
      outcome = 'invalid'
      return {
        error:
          'No pudimos leer la imagen. Probá con una foto de menor resolución.',
      }
    }
    if (kind !== 'product') {
      const table = kind === 'logo' ? logos : banners
      const values = {
        storeId,
        name: kind,
        ...file,
        status: 'SUCCESS' as const,
      }
      await db
        .insert(table)
        .values(values)
        .onConflictDoUpdate({ target: table.storeId, set: values })
      updateTag(`store-${storeId}`)
      updateTag(`stores-city-${store.citySlug}`)
    }
    outcome = 'success'
    return { url: file.url }
  } finally {
    metric('images.published', 1, { outcome, kind })
    metric('images.duration_ms', performance.now() - started, { outcome, kind })
  }
}
