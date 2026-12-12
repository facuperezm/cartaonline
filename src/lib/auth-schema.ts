import {
  bigint,
  boolean,
  integer,
  pgTable,
  text,
  timestamp,
} from 'drizzle-orm/pg-core'

const date = () => timestamp({ withTimezone: true })
const common = () => ({
  id: text().primaryKey(),
  createdAt: date().notNull().defaultNow(),
  updatedAt: date().notNull().defaultNow(),
})

export const user = pgTable('AuthUser', {
  ...common(),
  name: text().notNull(),
  email: text().notNull().unique(),
  emailVerified: boolean().notNull().default(false),
  image: text(),
})

const owner = () =>
  text()
    .notNull()
    .references(() => user.id, { onDelete: 'cascade' })
export const session = pgTable('AuthSession', {
  ...common(),
  userId: owner(),
  token: text().notNull().unique(),
  expiresAt: date().notNull(),
  ipAddress: text(),
  userAgent: text(),
})

export const account = pgTable('AuthAccount', {
  ...common(),
  userId: owner(),
  accountId: text().notNull(),
  providerId: text().notNull(),
  accessToken: text(),
  refreshToken: text(),
  idToken: text(),
  scope: text(),
  password: text(),
  accessTokenExpiresAt: date(),
  refreshTokenExpiresAt: date(),
})

export const verification = pgTable('AuthVerification', {
  ...common(),
  identifier: text().notNull(),
  value: text().notNull(),
  expiresAt: date().notNull(),
})

export const rateLimit = pgTable('AuthRateLimit', {
  id: text().primaryKey(),
  key: text().notNull().unique(),
  count: integer().notNull(),
  lastRequest: bigint({ mode: 'number' }).notNull(),
})
