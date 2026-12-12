import { relations } from 'drizzle-orm'
import {
  pgTable,
  pgEnum,
  primaryKey,
  boolean,
  integer,
  text,
  jsonb,
  doublePrecision,
  timestamp,
  date,
} from 'drizzle-orm/pg-core'

const status = pgEnum('Status', ['ACTIVE', 'INACTIVE'])
const uploadStatus = pgEnum('UploadStatus', [
  'PENDING',
  'PROCESSING',
  'FAILED',
  'SUCCESS',
])
const planType = pgEnum('PlanType', ['BASIC', 'PRO', 'ENTERPRISE'])
const subscriptionStatus = pgEnum('SubscriptionStatus', [
  'ACTIVE',
  'INACTIVE',
  'CANCELLED',
  'EXPIRED',
  'PENDING',
])

const time = () => timestamp({ precision: 3 })
const base = () => ({
  id: text()
    .primaryKey()
    .$defaultFn(() => crypto.randomUUID()),
  createdAt: time().notNull().defaultNow(),
  updatedAt: time()
    .notNull()
    .$onUpdate(() => new Date()),
})

export const users = pgTable('User', {
  ...base(),
  userId: text().notNull().unique(),
  name: text().notNull(),
  imageUrl: text().notNull(),
  email: text().notNull().unique(),
  deletedAt: time(),
  trialUntil: time(),
})
const owner = () =>
  text()
    .notNull()
    .references(() => users.userId, { onUpdate: 'cascade' })
export const stores = pgTable('Store', {
  ...base(),
  userId: owner(),
  name: text().notNull().unique(),
  description: text().notNull(),
  address: text().notNull(),
  citySlug: text().notNull(),
  cityName: text().notNull(),
  province: text().notNull(),
  latitude: doublePrecision().notNull(),
  longitude: doublePrecision().notNull(),
  phone: text().notNull(),
  slug: text().unique(),
  deletedAt: time(),
  theme: text().notNull().default('editorial'),
  status: status().notNull().default('ACTIVE'),
})
const storeRef = () =>
  text().references(() => stores.id, {
    onDelete: 'cascade',
    onUpdate: 'cascade',
  })
const image = () => ({
  ...base(),
  name: text().notNull(),
  key: text().notNull().unique(),
  url: text().notNull(),
  status: uploadStatus().notNull().default('PENDING'),
  storeId: storeRef().unique(),
})
export const logos = pgTable('Logo', image())
export const banners = pgTable('Banner', image())
export const products = pgTable('Product', {
  ...base(),
  storeId: storeRef().notNull(),
  name: text().notNull(),
  price: integer().notNull(),
  description: text().notNull(),
  category: text().notNull().default('Comida'),
  available: boolean().notNull().default(true),
  photoUrl: text(),
  dietary: text(),
  position: integer().notNull().default(0),
  deletedAt: time(),
})
export const menuSchedules = pgTable(
  'MenuSchedule',
  {
    storeId: storeRef().notNull(),
    category: text().notNull(),
    days: integer().array().notNull(),
    start: integer().notNull(),
    end: integer().notNull(),
  },
  (t) => [primaryKey({ columns: [t.storeId, t.category] })],
)
export const menuDays = pgTable(
  'MenuDay',
  {
    storeId: storeRef().notNull(),
    day: date({ mode: 'date' }).notNull(),
    views: integer().notNull().default(0),
    orders: integer().notNull().default(0),
  },
  (t) => [primaryKey({ columns: [t.storeId, t.day] })],
)
export const subscriptions = pgTable('Subscription', {
  ...base(),
  userId: owner().unique(),
  planType: planType().notNull(),
  status: subscriptionStatus().notNull().default('PENDING'),
  mpPreapprovalId: text().unique(),
  mpLastModified: time(),
  currentPeriodStart: time(),
  currentPeriodEnd: time(),
  nextPaymentDate: time(),
  locationLimit: integer().notNull().default(1),
  annual: boolean().notNull().default(false),
  checkoutUrl: text(),
})
export const payments = pgTable('Payment', {
  ...base(),
  paymentId: text().unique(),
  provider: text().notNull(),
  userId: owner(),
  subscriptionId: text().references(() => subscriptions.id, {
    onDelete: 'set null',
    onUpdate: 'cascade',
  }),
  status: text().notNull(),
  merchantOrderId: text(),
  amount: doublePrecision().notNull(),
  currency: text(),
  paymentMethod: text(),
  metadata: jsonb(),
  rawPayload: jsonb(),
})

export const userRelations = relations(users, ({ one }) => ({
  subscription: one(subscriptions, {
    fields: [users.userId],
    references: [subscriptions.userId],
  }),
}))
export const storeRelations = relations(stores, ({ one, many }) => ({
  user: one(users, { fields: [stores.userId], references: [users.userId] }),
  banner: one(banners),
  logo: one(logos),
  products: many(products),
  schedules: many(menuSchedules),
  days: many(menuDays),
}))
export const logoRelations = relations(logos, ({ one }) => ({
  store: one(stores, { fields: [logos.storeId], references: [stores.id] }),
}))
export const bannerRelations = relations(banners, ({ one }) => ({
  store: one(stores, { fields: [banners.storeId], references: [stores.id] }),
}))
export const productRelations = relations(products, ({ one }) => ({
  store: one(stores, { fields: [products.storeId], references: [stores.id] }),
}))
export const scheduleRelations = relations(menuSchedules, ({ one }) => ({
  store: one(stores, {
    fields: [menuSchedules.storeId],
    references: [stores.id],
  }),
}))
export const dayRelations = relations(menuDays, ({ one }) => ({
  store: one(stores, { fields: [menuDays.storeId], references: [stores.id] }),
}))

export type User = typeof users.$inferSelect
export type Store = typeof stores.$inferSelect
export type Product = typeof products.$inferSelect
export type MenuSchedule = typeof menuSchedules.$inferSelect
export type MenuDay = typeof menuDays.$inferSelect
export type Logo = typeof logos.$inferSelect
export type Banner = typeof banners.$inferSelect
export type Subscription = typeof subscriptions.$inferSelect
export type Payment = typeof payments.$inferSelect
export type PlanType = Subscription['planType']
export type SubscriptionStatus = Subscription['status']
