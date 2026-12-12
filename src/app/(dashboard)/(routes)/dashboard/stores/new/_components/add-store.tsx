'use client'

import { ArrowRight } from 'lucide-react'
import { useActionState, useEffect, useState } from 'react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { createStore } from '@/lib/actions/store'
import { formatArs } from '@/lib/money'
import { type Starter, starterKey, starterSchema } from '@/lib/starter'

export function AddStoreForm() {
  const [name, setName] = useState('')
  const [draft, setDraft] = useState<Starter | null>(null)
  useEffect(() => {
    try {
      const saved = sessionStorage.getItem(starterKey)
      if (saved) {
        const next = starterSchema.parse(JSON.parse(saved))
        // oxlint-disable-next-line react/set-state-in-effect -- Restore a tab-local draft only after hydration.
        setDraft(next)
        setName(next.name)
      }
    } catch {
      // A disabled session store must not prevent manual setup.
    }
  }, [])
  const [state, action, isPending] = useActionState(createStore, {
    success: false,
    error: '',
    message: '',
  })

  const submitLabel = draft ? 'Publicar mi carta' : 'Crear local y cargar menú'
  const actionLabel = isPending ? 'Creando tu carta…' : submitLabel
  useEffect(() => {
    if (state.success && state.storeId) {
      try {
        sessionStorage.removeItem(starterKey)
      } finally {
        window.location.replace(`/dashboard/stores/${state.storeId}`)
      }
    }
  }, [state])
  return (
    <form action={action} className="grid gap-5">
      <div className="space-y-2">
        <Label htmlFor="name">Nombre del local</Label>
        <Input
          autoComplete="organization"
          className="h-12 text-base"
          id="name"
          maxLength={50}
          minLength={3}
          name="name"
          onChange={(event) => setName(event.target.value)}
          placeholder="Casa Oliva"
          required
          value={name}
        />
      </div>
      {draft ? (
        <div className="space-y-3">
          <input name="starter" type="hidden" value={JSON.stringify(draft)} />
          <p>Revisá tu borrador antes de publicarlo.</p>
          <ul className="max-h-64 divide-y overflow-auto">
            {draft.products.map((row, i) => (
              <li className="flex flex-wrap justify-between gap-2 py-2" key={i}>
                <span>
                  {row.category} · {row.name}
                </span>
                <strong>{formatArs(row.price)}</strong>
              </li>
            ))}
          </ul>
          <Button
            onClick={() => {
              sessionStorage.removeItem(starterKey)
              setDraft(null)
            }}
            type="button"
            variant="outline"
          >
            Descartar borrador
          </Button>
        </div>
      ) : null}
      {Boolean(state.error) && (
        <p className="text-destructive text-sm" role="alert">
          {state.error}
        </p>
      )}
      <Button
        className="min-h-12 gap-2"
        disabled={isPending || state.success}
        type="submit"
      >
        {actionLabel}
        <ArrowRight aria-hidden size={16} />
      </Button>
    </form>
  )
}
