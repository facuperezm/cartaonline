import { createHash } from 'node:crypto'
import { and, eq, or, gte, sql } from 'drizzle-orm'
import {
  boolean,
  integer,
  jsonb,
  pgTable,
  text,
  timestamp,
  uuid,
} from 'drizzle-orm/pg-core'
import type { z } from 'zod'
import { db } from './db'
import { PlanLimitError } from './limits'
import { menuClock } from './menu-time'
import { subscriptions, users } from './schema'
import { getActivePlan } from './subscription'
import type { aiMenuExtractionSchema } from './validations/product'

type Draft = z.infer<typeof aiMenuExtractionSchema>
const imports = pgTable('MenuImport', {
  id: uuid().primaryKey().defaultRandom(),
  userId: text()
    .notNull()
    .references(() => users.userId),
  month: text().notNull(),
  trial: boolean().notNull(),
  digest: text().notNull(),
  createdAt: timestamp({ withTimezone: true }).notNull().defaultNow(),
  status: text().notNull(),
  inputTokens: integer(),
  outputTokens: integer(),
  costMicros: integer().notNull(),
  draft: jsonb().$type<Draft>(),
})

// Direct GPT-4o mini USD per million tokens. Reserve a full context plus
// the output ceiling before sending anything. No retries or tool calls.
export const importModel = 'gpt-4o-mini'
export const maxOutputTokens = 12000
export function estimateMicros(inputTokens: number, outputTokens: number) {
  return Math.ceil((inputTokens * 15 + outputTokens * 60) / 100)
}
const worstCase = estimateMicros(128000, maxOutputTokens)
export function checkQuota(
  trial: boolean,
  rows: Pick<typeof imports.$inferSelect, 'month' | 'trial' | 'costMicros'>[],
  month: string,
  budgetCents = Number(process.env.AI_MONTHLY_BUDGET_USD_CENTS ?? '12'),
) {
  const current = rows.filter((row) => row.month === month)
  if (trial && rows.some((row) => row.trial))
    throw new PlanLimitError(
      'Ya usaste la lectura de prueba. Con Pro tenés tres lecturas al mes.',
    )
  if (!trial && current.filter((row) => !row.trial).length >= 3)
    throw new PlanLimitError('Ya usaste las tres lecturas de Pro este mes.')
  const reserved = current.reduce((sum, row) => sum + row.costMicros, 0)
  if (
    !Number.isSafeInteger(budgetCents) ||
    reserved + worstCase > budgetCents * 10000
  )
    throw new PlanLimitError(
      'Alcanzaste el límite mensual de IA. Podés cargar la carta a mano.',
    )
}

// Share a Córdoba calendar day across all accounts, including on UTC hosts.
const today = sql`date_trunc('day', now() AT TIME ZONE 'America/Argentina/Cordoba') AT TIME ZONE 'America/Argentina/Cordoba'`
const total = sql`coalesce(sum(${imports.costMicros}),0)`.mapWith(Number)
function dailyBudget() {
  const cents = Number(process.env.AI_DAILY_BUDGET_USD_CENTS ?? '100')
  const micros = cents * 10000
  return Number.isSafeInteger(cents) &&
    Number.isSafeInteger(micros) &&
    cents > 0
    ? micros
    : 0
}

export async function importSummary() {
  const month = menuClock(new Date()).day.toISOString().slice(0, 7)
  const [result] = await db
    .select({
      attempts: sql`count(*)`.mapWith(Number),
      accounts: sql`count(distinct ${imports.userId})`.mapWith(Number),
      successful:
        sql`count(*) filter (where ${imports.status}='done' and jsonb_array_length(${imports.draft}->'products')>0)`.mapWith(
          Number,
        ),
      total,
      daily:
        sql`coalesce(sum(${imports.costMicros}) filter (where ${imports.createdAt} >= ${today}),0)`.mapWith(
          Number,
        ),
    })
    .from(imports)
    .where(eq(imports.month, month))
  return { ...result, month, dailyBudget: dailyBudget() }
}

export async function reserveImport(userId: string, bytes: Uint8Array) {
  const digest = createHash('sha256').update(bytes).digest('hex')
  return db.transaction(async (tx) => {
    // Every store owned by the same account shares the same lock.
    const [account] = await tx
      .select({ trialUntil: users.trialUntil })
      .from(users)
      .where(eq(users.userId, userId))
      .for('update')
    const [subscription] = await tx
      .select()
      .from(subscriptions)
      .where(eq(subscriptions.userId, userId))
    if (
      !account ||
      getActivePlan(subscription, account.trialUntil).planType !== 'PRO'
    )
      throw new PlanLimitError(
        'Para leer una carta con IA necesitás Pro o una prueba vigente.',
      )
    const trial = getActivePlan(subscription).planType !== 'PRO'
    const month = menuClock(new Date()).day.toISOString().slice(0, 7)
    const rows = await tx
      .select()
      .from(imports)
      .where(
        and(
          eq(imports.userId, userId),
          or(eq(imports.month, month), eq(imports.trial, true)),
        ),
      )
    for (const row of rows) {
      if (row.month !== month || row.digest !== digest) continue
      if (row.draft) return { cached: row.draft } as const
      if (
        row.status === 'pending' &&
        Date.now() - row.createdAt.getTime() < 120000
      )
        throw new PlanLimitError(
          'Ya estamos leyendo este archivo. Esperá un momento.',
        )
    }
    checkQuota(trial, rows, month)
    // Serialize only the short budget reservation, never the model call.
    await tx.execute(
      sql`SELECT pg_advisory_xact_lock(hashtext('cartaonline:daily-imports'))`,
    )
    const [spent] = await tx
      .select({ total })
      .from(imports)
      .where(gte(imports.createdAt, today))
    if (spent.total + worstCase > dailyBudget())
      throw new PlanLimitError(
        'Alcanzamos el límite diario de IA. Probá mañana o cargá la carta a mano.',
      )
    const [row] = await tx
      .insert(imports)
      .values({
        userId,
        trial,
        month,
        digest,
        status: 'pending',
        costMicros: worstCase,
      })
      .returning({ id: imports.id })
    return { id: row.id } as const
  })
}

export async function finishImport(
  id: string,
  result?: {
    output: Draft
    usage: { inputTokens?: number; outputTokens?: number }
  },
) {
  const { inputTokens, outputTokens } = result?.usage ?? {}
  const costMicros =
    inputTokens === undefined || outputTokens === undefined
      ? worstCase
      : estimateMicros(inputTokens, outputTokens)
  await db
    .update(imports)
    .set({
      status: result ? 'done' : 'failed',
      draft: result?.output,
      inputTokens,
      outputTokens,
      costMicros,
    })
    .where(and(eq(imports.id, id), eq(imports.status, 'pending')))
  return costMicros
}
