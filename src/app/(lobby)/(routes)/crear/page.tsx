'use client'

import Link from 'next/link'
import { useState } from 'react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Textarea } from '@/components/ui/textarea'
import { formatArs } from '@/lib/money'
import { parseMenuText, starterKey, starterSchema } from '@/lib/starter'
import '../../_components/menu.css'

export default function StarterPage() {
  const [name, setName] = useState('')
  const [theme, setTheme] = useState('editorial')
  const [text, setText] = useState('')
  const [error, setError] = useState('')
  const draft = parseMenuText(text)
  const products = draft.products ?? []
  return (
    <main className="mx-auto max-w-6xl px-5 py-8 md:py-14">
      <Link
        className="font-bold font-display text-2xl tracking-tighter"
        href="/"
      >
        carta<span className="text-primary">online.</span>
      </Link>
      <div className="mt-10 grid gap-8 md:grid-cols-2 md:gap-16">
        <form
          className="grid content-start gap-5"
          onSubmit={(event) => {
            event.preventDefault()
            const parsed = starterSchema.safeParse({ name, theme, products })
            if (!parsed.success) {
              setError(
                draft.error ??
                  'Ingresá un nombre de 3 a 50 caracteres y entre 1 y 30 productos. Revisá la extensión de las secciones y los precios.',
              )
              return
            }
            try {
              sessionStorage.setItem(starterKey, JSON.stringify(parsed.data))
              window.location.assign('/sign-up')
            } catch {
              setError(
                'No pudimos guardar el borrador. Permití el almacenamiento en esta pestaña o ingresá para cargarlo a mano.',
              )
            }
          }}
        >
          <h1 className="font-display text-5xl tracking-tighter">
            Probá con tu carta.
          </h1>
          <p>
            Armá una vista previa sin registrarte. Guardamos el borrador en esta
            pestaña al continuar. Nada se publica hasta que lo confirmes.
          </p>
          <label className="grid gap-2" htmlFor="name">
            Nombre del local
            <Input
              id="name"
              maxLength={50}
              minLength={3}
              onChange={(e) => setName(e.target.value)}
              placeholder="Casa Oliva"
              required
              value={name}
            />
          </label>
          <label className="grid gap-2" htmlFor="lines">
            Pegá hasta 30 filas de tu planilla
            <span className="text-muted-foreground text-sm">
              Sección, nombre y precio. Separá las columnas con tabulaciones o
              punto y coma.
            </span>
            <Textarea
              id="lines"
              onChange={(e) => {
                setText(e.target.value)
                setError('')
              }}
              placeholder={
                'Cafetería; Cortado; 3100\nPanadería; Medialuna; 1800'
              }
              required
              rows={6}
              value={text}
            />
          </label>
          <label className="grid gap-2">
            Estilo
            <select
              className="h-11 rounded-md border bg-card px-3"
              onChange={(e) => setTheme(e.target.value)}
              value={theme}
            >
              <option value="editorial">Editorial</option>
              <option value="minimal">Minimal</option>
              <option value="cantina">Cantina</option>
              <option value="nocturno">Nocturno</option>
              <option value="clasico">Clásico</option>
            </select>
          </label>
          <p className="text-destructive text-sm" role="alert">
            {error}
          </p>
          <Button className="min-h-12" type="submit">
            Guardar borrador y crear cuenta
          </Button>
          <Link className="text-center underline" href="/sign-up">
            Prefiero importar una foto o PDF al ingresar
          </Link>
        </form>
        <section
          className="min-w-0 self-start rounded-lg border p-6 font-menu md:sticky md:top-8 md:p-10"
          data-theme={theme}
          id="menu"
        >
          <p className="text-center text-sm uppercase tracking-widest">
            Vista previa
          </p>
          <h2 className="my-6 break-words text-center font-display text-4xl">
            {name || 'Tu local'}
          </h2>
          {!products.length && (
            <p className="border-current border-t py-5">
              {draft.error ?? 'Tus platos y precios van a aparecer acá.'}
            </p>
          )}
          {Array.from(new Set(products.map((p) => p.category)), (category) => (
            <div className="mb-8 break-words" key={category}>
              <h3 className="mb-3 border-current border-b-4 border-double pb-3 font-display text-2xl">
                {category}
              </h3>
              {products
                .filter((p) => p.category === category)
                .map((p, i) => (
                  <p
                    className="flex flex-wrap justify-between gap-2 py-2"
                    key={i}
                  >
                    <span className="min-w-0">{p.name}</span>
                    <strong className="tabular-nums">
                      {formatArs(p.price)}
                    </strong>
                  </p>
                ))}
            </div>
          ))}
        </section>
      </div>
    </main>
  )
}
