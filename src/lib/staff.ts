import 'server-only'
import { and, eq, inArray, isNull, or } from 'drizzle-orm'
import { user } from './auth-schema'
import { db } from './db'
import { stores } from './schema'
import { editors } from './staff-schema'

export async function staffRole(
  userId: string,
  storeId: string,
  tx: Pick<typeof db, 'select'> = db,
) {
  const [member] = await tx
    .select({ role: editors.role })
    .from(editors)
    .innerJoin(user, eq(user.email, editors.email))
    .where(
      and(
        eq(user.id, userId),
        eq(user.emailVerified, true),
        eq(editors.storeId, storeId),
      ),
    )
  return member?.role
}

// Only a verified account can exercise an invitation. Check it on every write
// so revoking access takes effect even while the editor has the menu open.
export function editableStore(userId: string, storeId?: string) {
  const assignments = db
    .select({ id: editors.storeId })
    .from(editors)
    .innerJoin(user, eq(user.email, editors.email))
    .where(and(eq(user.id, userId), eq(user.emailVerified, true)))
  return and(
    storeId === undefined ? undefined : eq(stores.id, storeId),
    isNull(stores.deletedAt),
    or(eq(stores.userId, userId), inArray(stores.id, assignments)),
  )
}
