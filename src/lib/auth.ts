import 'server-only'
import { drizzleAdapter } from '@better-auth/drizzle-adapter'
import { betterAuth } from 'better-auth'
import { emailOTP } from 'better-auth/plugins'
import { createTransport } from 'nodemailer'
import * as schema from './auth-schema'
import { db } from './db'

const { GOOGLE_CLIENT_ID: clientId, GOOGLE_CLIENT_SECRET: clientSecret } =
  process.env

export const identity = betterAuth({
  baseURL: process.env.NEXT_PUBLIC_APP_URL,
  database: drizzleAdapter(db, { provider: 'pg', schema, transaction: true }),
  rateLimit: { enabled: true, storage: 'database' },
  socialProviders:
    clientId && clientSecret ? { google: { clientId, clientSecret } } : {},
  plugins: [
    emailOTP({
      storeOTP: 'hashed',
      async sendVerificationOTP({ email, otp, type }) {
        const { SMTP_URL, SMTP_FROM } = process.env
        if (type !== 'sign-in' || !SMTP_URL || !SMTP_FROM) {
          throw new Error('El envío de códigos no está disponible.')
        }
        await createTransport(SMTP_URL).sendMail({
          from: SMTP_FROM,
          to: email,
          subject: 'Tu código de Carta Online',
          text: `Ingresá el código ${otp} en Carta Online. Vence en 5 minutos. Si no lo pediste, ignorá este correo.`,
        })
      },
    }),
  ],
})
