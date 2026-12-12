'use client'

import { useState } from 'react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { authClient } from '@/lib/auth-client'

export function SignInForm({ google }: { google: boolean }) {
  const [email, setEmail] = useState('')
  const [sent, setSent] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  async function submit(action: 'send' | 'verify' | 'google', otp = '') {
    setBusy(true)
    setError('')
    try {
      if (action === 'google') {
        const result = await authClient.signIn.social({
          provider: 'google',
          callbackURL: '/dashboard/stores',
        })
        if (result.error)
          setError('No pudimos abrir Google. Probá con tu correo.')
      } else if (action === 'send') {
        const result = await authClient.emailOtp.sendVerificationOtp({
          email: email.trim(),
          type: 'sign-in',
        })
        if (result.error)
          setError(
            'No pudimos enviar el código. Revisá tu correo y probá en unos minutos.',
          )
        else setSent(true)
      } else {
        const result = await authClient.signIn.emailOtp({
          email: email.trim(),
          otp,
        })
        if (result.error)
          setError('Código incorrecto o vencido. Revisalo o pedí otro.')
        else window.location.assign('/dashboard/stores')
      }
    } catch {
      setError('Revisá tu conexión e intentá de nuevo.')
    } finally {
      setBusy(false)
    }
  }

  return (
    <form
      className="grid gap-4"
      onSubmit={(e) => {
        e.preventDefault()
        const otp = new FormData(e.currentTarget).get('otp')
        void submit(
          sent ? 'verify' : 'send',
          typeof otp === 'string' ? otp : '',
        )
      }}
    >
      {sent ? (
        <>
          <p role="status" className="text-sm break-words">
            Enviamos un código a <strong>{email}</strong>. Vence en 5 minutos.
          </p>
          <label htmlFor="otp">Código de 6 dígitos</label>
          <Input
            className="min-h-12 border-foreground/40 bg-card"
            key="otp"
            id="otp"
            name="otp"
            inputMode="numeric"
            pattern="[0-9]{6}"
            autoComplete="one-time-code"
            required
          />
        </>
      ) : (
        <>
          <label htmlFor="email">Correo electrónico</label>
          <Input
            className="min-h-12 border-foreground/40 bg-card"
            key="email"
            id="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            type="email"
            autoComplete="email"
            readOnly={busy}
            required
          />
        </>
      )}
      {error && (
        <p role="alert" className="text-sm text-destructive">
          {error}
        </p>
      )}
      <Button disabled={busy} type="submit">
        {busy ? 'Un momento…' : sent ? 'Entrar a mi panel' : 'Recibir código'}
      </Button>
      {sent ? (
        <Button
          variant="ghost"
          type="button"
          disabled={busy}
          onClick={() => {
            setSent(false)
            setError('')
          }}
        >
          Cambiar correo o pedir otro código
        </Button>
      ) : (
        google && (
          <Button
            variant="outline"
            disabled={busy}
            type="button"
            onClick={() => submit('google')}
          >
            Continuar con Google
          </Button>
        )
      )}
    </form>
  )
}
