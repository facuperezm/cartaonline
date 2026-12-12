'use client'

import { useState } from 'react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { authClient } from '@/lib/auth-client'

export function UserProfile() {
  const { data, isPending, error } = authClient.useSession()
  const [message, setMessage] = useState('')
  const [saving, setSaving] = useState(false)
  if (isPending) return <p role="status">Cargando tu cuenta…</p>
  if (error || !data)
    return (
      <p role="alert">No pudimos cargar tu cuenta. Volvé a iniciar sesión.</p>
    )
  return (
    <form
      className="grid max-w-md gap-4"
      onSubmit={async (e) => {
        e.preventDefault()
        const value = new FormData(e.currentTarget).get('name')
        const name = typeof value === 'string' ? value.trim() : ''
        if (!name) return setMessage('Ingresá tu nombre.')
        setSaving(true)
        try {
          const result = await authClient.updateUser({ name })
          setMessage(
            result.error
              ? 'No pudimos guardar el cambio.'
              : 'Nombre actualizado.',
          )
        } catch {
          setMessage('Revisá tu conexión e intentá de nuevo.')
        } finally {
          setSaving(false)
        }
      }}
    >
      <p className="break-all">{data.user.email}</p>
      <label htmlFor="name">Nombre</label>
      <Input
        id="name"
        name="name"
        maxLength={100}
        defaultValue={data.user.name}
        required
        autoComplete="name"
      />
      <Button disabled={saving} type="submit">
        {saving ? 'Guardando…' : 'Guardar cambios'}
      </Button>
      <p role="status">{message}</p>
    </form>
  )
}
