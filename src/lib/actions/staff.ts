'use server'

import { and, eq } from 'drizzle-orm'
import { revalidatePath } from 'next/cache'
import { z } from 'zod'
import { db } from '@/lib/db'
import { ownedStore } from '@/lib/limits'
import { currentUser } from '@/lib/session'
import { stores } from '@/lib/schema'
import { editors } from '@/lib/staff-schema'

const access = z.object({
  storeId: z.string().min(1).max(120),
  email: z.string().trim().toLowerCase().max(254).pipe(z.email()),
  grant: z.boolean(),
  role: z.enum(['manager', 'employee']).optional(),
})

export async function changeEditor(input: z.infer<typeof access>) {
  const account = await currentUser()
  const parsed = access.safeParse(input)
  if (!account || !parsed.success) return 'Revisá el correo y volvé a intentar.'
  const { storeId, email, grant, role } = parsed.data
  if (grant && email === account.email.toLowerCase())
    return 'Ya tenés acceso como titular.'

  const result = await db.transaction(async (tx) => {
    const [store] = await tx
      .select({ id: stores.id })
      .from(stores)
      .where(ownedStore(account.id, storeId))
      .for('update')
    if (!store) return 'Solo el titular puede administrar permisos.'
    if (grant) {
      const added = await tx
        .insert(editors)
        .values({ storeId, email, role: role ?? 'employee' })
        .onConflictDoNothing()
        .returning()
      if (!added.length)
        return 'Este correo ya tiene acceso. Para cambiar el rol, quitalo y volvé a agregarlo.'
    } else {
      await tx
        .delete(editors)
        .where(and(eq(editors.storeId, storeId), eq(editors.email, email)))
    }
    return null
  })
  if (!result) revalidatePath('/dashboard/stores/' + storeId)
  return result
}
