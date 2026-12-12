'use client'
import type { MenuSchedule } from '@/lib/schema'
import { useState, useTransition } from 'react'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { changeSchedule } from '@/lib/actions/schedule'

function time(minutes: number) {
  return [Math.floor(minutes / 60), minutes % 60]
    .map((n) => String(n).padStart(2, '0'))
    .join(':')
}
function parseTime(value: FormDataEntryValue | null) {
  if(typeof value!=='string')return Number.NaN
  const [h, m] = value.split(':').map(Number)
  return h * 60 + m
}
const days = ['Dom', 'Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb']
export function MenuScheduleEditor({
  storeId,
  categories,
  schedules,
}: {
  storeId: string
  categories: string[]
  schedules: MenuSchedule[]
}) {
  const [selected, select] = useState('')
  const [pending, start] = useTransition()
  const options = Array.from(
    new Set([...categories, ...schedules.map((s) => s.category)]),
  )
  const category = options.includes(selected) ? selected : options[0]
  const row = schedules.find((s) => s.category === category)
  function submit(form: FormData | null) {
    start(async () => {
      try {
        const error = await changeSchedule(
          storeId,
          category,
          form
            ? {
                days: form.getAll('days').map(Number),
                start: parseTime(form.get('start')),
                end: parseTime(form.get('end')),
              }
            : null,
        )
        if (error) {
          toast.error(error)
          return
        }
        toast.success(
          form ? 'Horario guardado' : 'Categoría visible todo el día',
        )
      } catch {
        toast.error('No se pudo confirmar el cambio. Volvé a intentar.')
      }
    })
  }
  if (!options.length) {
    return null
  }
  return (
    <details className="rounded-md border bg-card p-4 text-sm">
      <summary className="cursor-pointer font-semibold">
        Horarios por categoría · Pro ({schedules.length})
      </summary>
      <p className="my-3 text-muted-foreground">
        La categoría se muestra solo en los días y horarios elegidos, en hora
        argentina. Si termina antes del inicio, continúa hasta el día siguiente.
      </p>
      <label className="grid gap-1">
        Categoría
        <select
          className="h-10 w-full min-w-0 rounded-md border bg-background px-2"
          disabled={pending}
          onChange={(e) => select(e.target.value)}
          value={category}
        >
          {options.map((name) => (
            <option key={name} value={name}>
              {name}
              {schedules.some((s) => s.category === name)
                ? ' · Programada'
                : ''}
            </option>
          ))}
        </select>
      </label>
      <form
        key={JSON.stringify([category, row])}
        onSubmit={(e) => {
          e.preventDefault()
          submit(new FormData(e.currentTarget))
        }}
      >
        <fieldset className="mt-3 flex flex-wrap gap-3" disabled={pending}>
          <legend>Días de inicio</legend>
          {days.map((day, i) => (
            <label className="flex h-10 items-center gap-1" key={day}>
              <input
                defaultChecked={row?.days.includes(i) ?? true}
                name="days"
                type="checkbox"
                value={i}
              />
              {day}
            </label>
          ))}
        </fieldset>
        <div className="flex flex-wrap items-end gap-3">
          {(['start', 'end'] as const).map((field) => (
            <label className="grid gap-1" key={field}>
              {field === 'start' ? 'Desde' : 'Hasta'}
              <input
                className="h-10 rounded-md border bg-background px-2"
                defaultValue={time(
                  row?.[field] ?? (field === 'start' ? 480 : 720),
                )}
                name={field}
                required
                type="time"
              />
            </label>
          ))}
          <Button disabled={pending} type="submit">
            Guardar horario
          </Button>
          {row ? (
            <Button
              disabled={pending}
              onClick={() => submit(null)}
              type="button"
              variant="outline"
            >
              Quitar horario
            </Button>
          ) : null}
        </div>
      </form>
    </details>
  )
}
