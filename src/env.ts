import { z } from 'zod'

/**
 * Environment variable validation schema.
 * Validates at build time and runtime to catch missing/invalid env vars early.
 */

const serverEnvSchema = z.object({
  // Database
  DATABASE_URL: z.string().min(1, 'DATABASE_URL is required'),

  BETTER_AUTH_SECRET: z.string().min(32),
  SMTP_URL: z.url({ protocol: /^smtps?$/ }),
  SMTP_FROM: z.string().trim().min(1),

  // OpenAI (optional - only needed for AI menu import)
  OPENAI_API_KEY: z.string().optional(),

  // Mapbox (server-side retrieve for selected search results)
  MAPBOX_SECRET_TOKEN: z.string().optional(),

  // MercadoPago
  MP_ACCESS_TOKEN: z.string().optional(),
  // MercadoPago webhook signing secret (set after configuring webhook in MP panel)
  MP_WEBHOOK_SECRET: z.string().optional(),

  // Node environment
  NODE_ENV: z
    .enum(['development', 'production', 'test'])
    .default('development'),
})

const clientEnvSchema = z.object({
  // App URL - required for metadata, OG images, etc.
  NEXT_PUBLIC_APP_URL: z
    .string()
    .url('NEXT_PUBLIC_APP_URL must be a valid URL'),

  // Mapbox (client-side Search Box suggestions)
  NEXT_PUBLIC_MAPBOX_TOKEN: z.string().optional(),
})

// Validate server environment variables
const serverEnvResult = serverEnvSchema.safeParse(process.env)

if (!serverEnvResult.success) {
  console.error(
    'Invalid server environment variables:',
    serverEnvResult.error.flatten().fieldErrors,
  )
  throw new Error('Invalid server environment variables')
}

// Validate client environment variables
const clientEnvResult = clientEnvSchema.safeParse({
  NEXT_PUBLIC_APP_URL: process.env.NEXT_PUBLIC_APP_URL,
  NEXT_PUBLIC_MAPBOX_TOKEN: process.env.NEXT_PUBLIC_MAPBOX_TOKEN,
})

if (!clientEnvResult.success) {
  console.error(
    'Invalid client environment variables:',
    clientEnvResult.error.flatten().fieldErrors,
  )
  throw new Error('Invalid client environment variables')
}

export const serverEnv = serverEnvResult.data
export const clientEnv = clientEnvResult.data
