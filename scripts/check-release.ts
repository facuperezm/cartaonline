import { z } from 'zod'

// Read only the injected deployment environment. Do not contact providers,
// print values, or implicitly fall back to a developer's local .env file.
const required = z.string().trim().min(1)
const remote = (protocol: RegExp) =>
  z.url({ protocol }).refine((value) => {
    if (!URL.canParse(value)) return false
    const { hostname } = new URL(value)
    return (
      !!hostname &&
      !['localhost', '127.0.0.1', '[::1]', '0.0.0.0'].includes(hostname)
    )
  })
const origin = remote(/^https$/).refine(
  (value) => URL.canParse(value) && value === new URL(value).origin,
)
const result = z
  .object({
    DATABASE_URL: remote(/^postgres(ql)?$/),
    NEXT_PUBLIC_APP_URL: origin,
    BETTER_AUTH_SECRET: required.min(32),
    SMTP_URL: remote(/^smtps?$/),
    SMTP_FROM: required,
    MP_ACCESS_TOKEN: required.refine((value) => !value.startsWith('TEST-')),
    MP_WEBHOOK_SECRET: required,
    R2_ACCOUNT_ID: required,
    R2_ACCESS_KEY_ID: required,
    R2_SECRET_ACCESS_KEY: required,
    R2_BUCKET: required,
    R2_STAGING_BUCKET: required,
    R2_PUBLIC_URL: origin,
    AI_MONTHLY_BUDGET_USD_CENTS: z.string().regex(/^\d+$/).optional(),
    AI_DAILY_BUDGET_USD_CENTS: z.string().regex(/^\d+$/).optional(),
  })
  .safeParse(process.env)
const problems = new Set(
  result.success
    ? []
    : result.error.issues.map((issue) => issue.path.join('.')),
)
const env = process.env
if (env.R2_BUCKET && env.R2_BUCKET === env.R2_STAGING_BUCKET)
  problems.add('R2_STAGING_BUCKET')
if (!!env.GOOGLE_CLIENT_ID !== !!env.GOOGLE_CLIENT_SECRET)
  problems.add('GOOGLE_CLIENT_ID + GOOGLE_CLIENT_SECRET')
if (!!env.NEXT_PUBLIC_MAPBOX_TOKEN !== !!env.MAPBOX_SECRET_TOKEN)
  problems.add('NEXT_PUBLIC_MAPBOX_TOKEN + MAPBOX_SECRET_TOKEN')
if (env.USAGE_ADMIN_ID === 'demo-owner') problems.add('USAGE_ADMIN_ID')
if (env.LEGACY_OWNERS_FILE) problems.add('LEGACY_OWNERS_FILE (migration only)')
if (!env.OPENAI_API_KEY) console.warn('AI import disabled')
if (problems.size) {
  console.error(
    'Missing or invalid production settings',
    [...problems].join(', '),
  )
  process.exitCode = 1
} else {
  console.log(
    'Release configuration shape verified. Provider access still needs live checks.',
  )
}
