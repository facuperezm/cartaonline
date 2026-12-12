'use client'

import { useState, useTransition } from 'react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import type { StaffRole } from '@/lib/staff-schema'
import { useMenuChange } from '@/hooks/use-products'
import { changeEditor } from '@/lib/actions/staff'

export function StoreTeam({
  storeId,
  team,
}: {
  storeId: string
  team: { email: string; role: StaffRole }[]
}) {
  const [role, setRole] = useState<StaffRole>('employee')
  const [pending, start] = useTransition()
  const [message, setMessage] = useState('')
  const [address, setAddress] = useState('')

  function change(email: string, grant: boolean) {
    setMessage('')
    start(async () => {
      try {
        const error = await changeEditor({ storeId, email, grant, role })
        if (!error && grant) setAddress('')
        setMessage(
          error ??
            (grant
              ? 'Acceso habilitado. Avisale que ingrese con ese correo.'
              : 'Acceso revocado.'),
        )
      } catch {
        setMessage('No pudimos confirmar el cambio. Actualizá la página.')
      }
    })
  }
  return (
    <section className="max-w-2xl space-y-5">
      <div className="space-y-2">
        <h2 className="font-display text-3xl">Equipo del local</h2>
        <p className="text-muted-foreground text-sm">
          El personal puede marcar productos como disponibles o agotados. Los
          encargados también pueden editar la carta y ver las estadísticas. Solo
          vos administrás el equipo, los pagos y la configuración.
        </p>
      </div>
      <form
        className="space-y-2"
        onSubmit={(event) => {
          event.preventDefault()
          change(address, true)
        }}
      >
        <label htmlFor="editor-email" className="font-medium text-sm">
          Correo del integrante
        </label>
        <div className="flex flex-col gap-2 sm:flex-row">
          <Input
            type="email"
            id="editor-email"
            maxLength={254}
            required
            value={address}
            readOnly={pending}
            onChange={(event) => setAddress(event.target.value)}
          />
          <select
            aria-label="Rol en el local"
            className="min-h-10 rounded-md border bg-card px-3 text-sm"
            value={role}
            disabled={pending}
            onChange={(event) =>
              setRole(event.target.value === 'manager' ? 'manager' : 'employee')
            }
          >
            <option value="employee">Personal</option>
            <option value="manager">Encargado</option>
          </select>
          <Button disabled={pending} type="submit">
            Dar acceso
          </Button>
        </div>
        <p className="text-sm text-muted-foreground">
          Avisale por tu cuenta. Al iniciar sesión y verificar su correo, verá
          el local en su panel.
        </p>
      </form>
      <p role="status" className="text-sm">
        {pending ? 'Guardando…' : message}
      </p>
      <ul className="divide-y">
        {team.map(({ email, role: memberRole }) => (
          <li
            className="flex flex-wrap items-center justify-between gap-2 py-3"
            key={email}
          >
            <span className="break-all">
              {email} · {memberRole === 'manager' ? 'Encargado' : 'Personal'}
            </span>
            <Button
              variant="outline"
              size="sm"
              disabled={pending}
              aria-label={'Quitar acceso a ' + email}
              onClick={() => change(email, false)}
            >
              Quitar acceso
            </Button>
          </li>
        ))}
      </ul>
    </section>
  )
}

export function AvailabilityList({
  storeId,
  items,
}: {
  storeId: string
  items: { id: string; name: string; category: string; available: boolean }[]
}) {
  const { save, pending } = useMenuChange(storeId)
  if (!items.length) return <p>Este local todavía no tiene productos.</p>
  return (
    <ul className="max-w-2xl divide-y">
      {items.map(({ id, name, category, available }) => (
        <li
          key={id}
          className="flex flex-wrap items-center justify-between gap-3 py-3"
        >
          <div className="min-w-0 break-words">
            <p className="text-sm text-muted-foreground">{category}</p>
            <strong>{name}</strong>
          </div>
          <Button
            className="min-h-11"
            variant={available ? 'secondary' : 'outline'}
            aria-pressed={available}
            aria-label={'Disponible · ' + name}
            disabled={pending}
            onClick={() =>
              save({ kind: 'availability', id, available: !available })
            }
          >
            {available ? 'Disponible' : 'Agotado'}
          </Button>
        </li>
      ))}
    </ul>
  )
}
