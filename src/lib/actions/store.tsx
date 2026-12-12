'use server'

import { and, eq, ne } from 'drizzle-orm'
import { auth, currentUser } from '@/lib/session'
import { updateTag } from 'next/cache'
import { redirect } from 'next/navigation'

import { db } from '@/lib/db'
import { users, stores, products } from '@/lib/schema'
import {
  ensureCanCreateStore,
  PlanLimitError,
  ownedStore,
  ensureCanCreateProducts,
} from '@/lib/limits'
import { retrieveMapboxFeature } from '@/lib/mapbox'
import { starterSchema } from '@/lib/starter'

import { storeSchema, updateStoreSchema } from '../validations/store'

function optionalFormString(value: FormDataEntryValue | null) {
  return typeof value === 'string' && value.length > 0 ? value : undefined
}

async function requireStoreOwner(storeId: string) {
  const { userId } = await auth()

  if (!userId) {
    throw new Error('No autorizado. Por favor, inicia sesión.')
  }

  const store = await db.query.stores.findFirst({
    where: ownedStore(userId, storeId),
  })

  if (!store) {
    throw new Error(
      'Tienda no encontrada o no tienes permiso para modificarla.',
    )
  }

  return store
}

export async function deleteStore(storeId: string, form: FormData) {
  const store = await requireStoreOwner(storeId)

  if (form.get('confirm') !== 'delete') {
    throw new Error('Confirmá la eliminación del local.')
  }
  // Related menu data is removed atomically by the Store foreign keys.
  await db.delete(stores).where(ownedStore(store.userId, storeId))
  updateTag(`store-${storeId}`)

  // Invalidate cache for the city's store list
  updateTag(`stores-city-${store.citySlug}`)

  redirect('/dashboard/stores')
}

export async function updateStore(storeId: string, fd: FormData) {
  const existingStore = await requireStoreOwner(storeId)
  const oldCitySlug = existingStore.citySlug

  const input = updateStoreSchema.parse({
    name: optionalFormString(fd.get('name')),
    description: fd.get('description') ?? undefined,
    phone: fd.get('phone') ?? undefined,
    theme: fd.get('theme') ?? undefined,
    mapboxId: optionalFormString(fd.get('mapboxId')),
    sessionToken: optionalFormString(fd.get('sessionToken')),
  })

  if (input.name) {
    const storeWithSameName = await db.query.stores.findFirst({
      where: and(eq(stores.name, input.name), ne(stores.id, storeId)),
    })

    if (storeWithSameName) {
      throw new Error('Ya existe una tienda con ese nombre.')
    }
  }

  const location =
    input.mapboxId && input.sessionToken
      ? await retrieveMapboxFeature(input.mapboxId, input.sessionToken)
      : null

  const [updatedStore] = await db
    .update(stores)
    .set({
      ...(input.name ? { name: input.name } : {}),
      description: input.description,
      theme: input.theme,
      phone: input.phone,
      ...(location
        ? {
            address: location.address,
            cityName: location.cityName,
            citySlug: location.citySlug,
            province: location.province,
            latitude: location.latitude,
            longitude: location.longitude,
          }
        : {}),
    })
    .where(ownedStore(existingStore.userId, storeId))
    .returning()

  // Invalidate cache for this store and city listings
  updateTag(`store-${storeId}`)
  updateTag(`stores-city-${oldCitySlug}`)
  if (updatedStore.citySlug !== oldCitySlug) {
    updateTag(`stores-city-${updatedStore.citySlug}`)
  }

  redirect('/dashboard/stores')
}

export async function updateStoreStatus(storeId: string, fd: FormData) {
  const store = await requireStoreOwner(storeId)

  const status = fd.get('status')
  if (status !== store.status) {
    throw new Error('La visibilidad cambió. Actualizá la página.')
  }

  const changed = await db
    .update(stores)
    .set({ status: status === 'ACTIVE' ? 'INACTIVE' : 'ACTIVE' })
    .where(and(ownedStore(store.userId, storeId), eq(stores.status, status)))
  if (!changed.rowCount)
    throw Error('La visibilidad cambió. Actualizá la página.')

  // Invalidate cache for this store and city listing (status affects visibility)
  updateTag(`store-${storeId}`)
  updateTag(`stores-city-${store.citySlug}`)

  redirect('/dashboard/stores')
}

type CreateStoreState = {
  storeId?: string
  success: boolean
  error: string
  message: string
  formData?: Record<string, FormDataEntryValue>
}

export async function createStore(
  _prevState: CreateStoreState,
  formData: FormData,
): Promise<CreateStoreState> {
  try {
    const draft = formData.get('starter')
    const starter =
      typeof draft === 'string' && draft
        ? starterSchema.parse(JSON.parse(draft))
        : null
    const validatedFields = storeSchema.parse({
      name: formData.get('name'),
    })

    const { userId } = await auth()

    if (!userId) {
      return {
        success: false,
        error: 'Usuario no autenticado. Por favor, inicia sesión nuevamente.',
        message: '',
        formData: Object.fromEntries(formData),
      }
    }

    const existingStore = await db.query.stores.findFirst({
      where: eq(stores.name, validatedFields.name),
    })
    if (existingStore) {
      return {
        success: false,
        error: 'Ya existe un local con ese nombre. Elegí otro.',
        message: '',
        formData: Object.fromEntries(formData),
      }
    }

    // Ensure User exists in database (upsert to handle first-time users)
    const profile = await currentUser()

    if (!profile) {
      return {
        success: false,
        error: 'No se pudo obtener información del usuario.',
        message: '',
        formData: Object.fromEntries(formData),
      }
    }

    const store = await db.transaction(async (tx) => {
      await tx
        .insert(users)
        .values({
          userId,
          trialUntil: new Date(Date.now() + 14 * 86_400_000),
          name: profile.name || 'Usuario',
          email: profile.email,
          imageUrl: profile.image ?? '',
        })
        .onConflictDoNothing({ target: users.userId })
      await tx
        .select({ id: users.id })
        .from(users)
        .where(eq(users.userId, userId))
        .for('update')
      await ensureCanCreateStore(userId, tx)
      const [created] = await tx
        .insert(stores)
        .values({
          userId,
          name: validatedFields.name,
          address: '',
          cityName: '',
          citySlug: 'carta',
          theme: starter?.theme,
          province: '',
          latitude: 0,
          longitude: 0,
          description: '',
          phone: '',
        })
        .returning()
      if (starter) {
        await ensureCanCreateProducts(
          userId,
          created.id,
          starter.products.length,
          tx,
        )
        await tx
          .insert(products)
          .values(
            starter.products.map((row) => ({ ...row, storeId: created.id })),
          )
      }
      return created
    })
    // Invalidate cache for the city's store list
    updateTag(`stores-city-${store.citySlug}`)

    return { success: true, error: '', message: '', storeId: store.id }
  } catch (error: unknown) {
    if (error instanceof PlanLimitError) {
      return {
        success: false,
        error: error.message,
        message: '',
        formData: Object.fromEntries(formData),
      }
    }

    console.error('Store Creation Error:', error)

    // Handle Zod validation errors
    if (error && typeof error === 'object' && 'issues' in error) {
      const zodError = error as {
        issues: Array<{ path: string[]; message: string }>
      }
      const fieldErrors = zodError.issues
        .map((issue) => `${issue.path.join('.')}: ${issue.message}`)
        .join(', ')
      return {
        success: false,
        error: `Error de validación: ${fieldErrors}`,
        message: '',
        formData: Object.fromEntries(formData),
      }
    }

    // Handle database errors
    if (error instanceof Error) {
      let errorMessage = 'Error al crear la tienda. '

      if ((error.cause as { code?: string })?.code === '23505') {
        errorMessage += 'Ya existe una tienda con este nombre.'
      } else {
        errorMessage += 'Volvé a intentarlo en unos minutos.'
      }

      return {
        success: false,
        error: errorMessage,
        message: '',
        formData: Object.fromEntries(formData),
      }
    }

    return {
      success: false,
      error:
        'Ocurrió un error inesperado al crear la tienda. Por favor, inténtalo de nuevo.',
      message: '',
      formData: Object.fromEntries(formData),
    }
  }
}
