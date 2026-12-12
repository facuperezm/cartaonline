import { redirect } from 'next/navigation'
import { currentUser } from '@/lib/session'
import { SignInForm } from './auth-sign-in'

export async function Access({ signup = false }: { signup?: boolean }) {
  if (await currentUser()) redirect('/dashboard/stores')
  const google = Boolean(
    process.env.GOOGLE_CLIENT_ID && process.env.GOOGLE_CLIENT_SECRET,
  )
  return (
    <section className="mx-auto w-full max-w-md rounded-2xl border bg-background p-6 shadow-lg sm:p-10">
      <h1 className="font-display text-4xl tracking-tight font-semibold">
        {signup ? 'Creá tu cuenta' : 'Entrá a tu panel'}
      </h1>
      <p className="text-muted-foreground text-sm mt-2 mb-6">
        {signup
          ? 'Usá tu correo para crear tu cuenta o volver a tu carta.'
          : 'Ingresá con el correo de tu local. Ya no necesitás contraseña.'}
      </p>
      <SignInForm google={google} />
    </section>
  )
}
