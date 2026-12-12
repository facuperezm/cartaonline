import 'server-only'
import { headers } from 'next/headers'
import { redirect } from 'next/navigation'
import { cache } from 'react'
import { identity } from './auth'

export const currentUser = cache(async () => {
  const session = await identity.api.getSession({ headers: await headers() })
  return session?.user.emailVerified ? session.user : null
})

export async function auth() {
  const user = await currentUser()
  return {
    userId: user?.id ?? null,
    redirectToSignIn: () => redirect('/sign-in'),
  }
}
