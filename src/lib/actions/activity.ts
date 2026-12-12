'use server'

import { sql } from 'drizzle-orm'
import { cookies } from 'next/headers'
import { db } from '@/lib/db'
import { menuClock } from '@/lib/menu-time'

// Count menu loads and outgoing clicks, never order confirmations or personal data.
export async function recordMenuActivity(
  storeId: string,
  event: 'views' | 'orders',
) {
  if (
    typeof storeId !== 'string' ||
    storeId.length > 120 ||
    (event !== 'views' && event !== 'orders')
  ) {
    return
  }
  // Skip signed-in previews without fetching an auth session on a QR scan.
  const jar = await cookies()
  if (
    jar.has('better-auth.session_token') ||
    jar.has('__Secure-better-auth.session_token')
  )
    return
  const { day } = menuClock(new Date())
  const counter = sql.identifier(event)
  await db.execute(sql`
    INSERT INTO "MenuDay" ("storeId","day",${counter})
    SELECT id, ${day.toISOString().slice(0, 10)}::date, 1 FROM "Store"
    WHERE id=${storeId} AND "deletedAt" IS NULL AND status='ACTIVE'
    ON CONFLICT ("storeId","day") DO UPDATE SET ${counter}="MenuDay".${counter}+1
  `)
}
