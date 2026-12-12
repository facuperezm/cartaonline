import { pgTable, text, primaryKey, index } from 'drizzle-orm/pg-core'
import { stores } from './schema'

export const editors = pgTable(
  'MenuEditor',
  {
    storeId: text()
      .notNull()
      .references(() => stores.id, { onDelete: 'cascade' }),
    email: text().notNull(),
    role: text({ enum: ['manager', 'employee'] })
      .notNull()
      .default('employee'),
  },
  (t) => [primaryKey({ columns: [t.storeId, t.email] }), index().on(t.email)],
)

export type StaffRole = (typeof editors.$inferSelect)['role']
