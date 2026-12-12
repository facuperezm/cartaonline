'use client'

import { useState } from 'react'
import { Button } from '@/components/ui/button'
import { authClient } from '@/lib/auth-client'

export function LogOutButtons() {
  const [error, setError] = useState(false)
  return (
    <>
      <Button onClick={() => window.history.back()} variant="secondary">
        Volver
      </Button>
      <Button
        onClick={async () => {
          try {
            const result = await authClient.signOut()
            if (!result.error) return window.location.assign('/')
          } catch {
            // Keep sign-out retryable during network failures.
          }
          setError(true)
        }}
      >
        Cerrar sesión
      </Button>
      {error && (
        <p role="alert">No pudimos cerrar la sesión. Intentá de nuevo.</p>
      )}
    </>
  )
}
