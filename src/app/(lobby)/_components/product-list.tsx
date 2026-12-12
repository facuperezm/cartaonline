'use client'

import { Minus, Plus, Search } from 'lucide-react'
import Image from 'next/image'
import Link from 'next/link'
import { useState } from 'react'
import { productImage } from '@/lib/menu-image'
import { formatArs } from '@/lib/money'
import { ReserveButton } from './reserve-button'
import { StoreHeader } from './store-header'
import './menu.css'

export type Dish = {
  id: string
  name: string
  category: string
  description: string
  price: number
  available: boolean
  dietary: string | null
  photoUrl: string | null
}

export type MenuStore = {
  name: string
  showAttribution?: boolean
  theme: string
  address: string
  cityName: string
  description: string
  logo: { url: string } | null
  banner: { url: string } | null
  phone: string
  products: Dish[]
}

const phonePattern = /^[1-9]\d{7,14}$/
function normalize(value: string) {
  return value
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim()
}

export function ProductList({
  store,
  demo = false,
}: {
  store: MenuStore
  demo?: boolean
}) {
  const [query, setQuery] = useState('')
  const [counts, setCounts] = useState<Record<string, number>>({})
  const [theme, setTheme] = useState(store.theme)
  const phone = store.phone.replace(/\D/g, '')
  const order = phonePattern.test(phone)
  const groups = new Map<string, Dish[]>()
  const term = normalize(query)
  for (const item of store.products) {
    const text = [
      item.name,
      item.description,
      item.dietary,
      item.category,
    ].join(' ')
    if (!normalize(text).includes(term)) {
      continue
    }
    const items = groups.get(item.category) ?? []
    items.push(item)
    groups.set(item.category, items)
  }
  return (
    <div
      className="min-h-screen font-menu [overflow-wrap:anywhere]"
      data-theme={theme}
      id="menu"
    >
      <div className="mx-auto max-w-4xl px-4 py-4 sm:px-10">
        {!!demo && (
          <div className="flex flex-wrap items-center justify-between gap-2 border-current border-b pb-3 print:hidden">
            <label>
              Ejemplo{' '}
              <select
                className="rounded border border-current bg-inherit p-2"
                onChange={(event) => setTheme(event.target.value)}
                value={theme}
              >
                {['Editorial', 'Minimal', 'Nocturno', 'Cantina', 'Clásico'].map(
                  (style) => (
                    <option key={style} value={normalize(style)}>
                      {style}
                    </option>
                  ),
                )}
              </select>
            </label>
            <Link className="font-semibold underline" href="/crear">
              Crear mi carta
            </Link>
          </div>
        )}
        <StoreHeader store={store} />
        <div className="sticky top-0 z-10 mt-4 border-current border-b bg-[var(--paper)] pt-2 print:hidden">
          <label className="flex items-center gap-2 rounded-md border border-current px-3">
            <Search size={18} />
            <input
              aria-label="Buscar en la carta"
              className="min-h-11 min-w-0 flex-1 bg-transparent placeholder:text-current"
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Buscar en la carta"
              type="search"
              value={query}
            />
          </label>
          <nav
            aria-label="Secciones de la carta"
            className="flex gap-6 overflow-x-auto font-semibold"
          >
            {[...groups.keys()].map((category, i) => (
              <a
                className="shrink-0 py-3 hover:underline focus-visible:outline-offset-[-3px]"
                href={`#grupo-${i}`}
                key={category}
              >
                {category}
              </a>
            ))}
          </nav>
        </div>
        {!groups.size && (
          <output className="block py-12 text-center">
            {store.products.length
              ? 'Sin resultados. Probá con otra búsqueda.'
              : 'Pronto vas a encontrar la carta acá.'}
          </output>
        )}
        {[...groups].map(([category, items], i) => (
          <section
            className="scroll-mt-32 pt-7"
            id={`grupo-${i}`}
            key={category}
          >
            <h2 className="mb-2 break-after-avoid border-current border-b-4 border-double pb-3 font-display text-3xl">
              {category}
            </h2>
            {items.map((item) => {
              const count = counts[item.id] ?? 0
              const photo = item.photoUrl && productImage(item.photoUrl, 320)
              return (
                <article
                  className="flex break-inside-avoid flex-wrap items-start gap-3 py-4"
                  key={item.id}
                >
                  {photo && (
                    <picture>
                      {photo !== item.photoUrl && (
                        <source
                          srcSet={`${productImage(item.photoUrl!, 96)} 1x, ${photo} 2x`}
                        />
                      )}
                      <Image
                        alt=""
                        className="size-14 rounded-md object-cover sm:size-20"
                        height={80}
                        src={photo}
                        unoptimized
                        width={80}
                      />
                    </picture>
                  )}
                  <div className="min-w-24 flex-1">
                    <h3 className="font-menu text-lg leading-tight">
                      {item.name}
                    </h3>
                    <p className="mt-1 opacity-80">{item.description}</p>
                    {!!item.dietary && (
                      <p className="font-semibold text-sm">{item.dietary}</p>
                    )}
                  </div>
                  <div className="ml-auto text-right font-semibold text-lg tabular-nums">
                    {formatArs(item.price)}
                    {!item.available && <p className="text-sm">Agotado</p>}
                    {!!order && !!item.available && (
                      <div className="flex items-center justify-end gap-2 print:hidden">
                        {count > 0 && (
                          <>
                            <button
                              aria-label={`Quitar ${item.name}`}
                              className="p-3"
                              onClick={() =>
                                setCounts({ ...counts, [item.id]: count - 1 })
                              }
                              type="button"
                            >
                              <Minus size={18} />
                            </button>
                            <span aria-live="polite">{count}</span>
                          </>
                        )}
                        <button
                          aria-label={`Agregar ${item.name}`}
                          className="p-3"
                          disabled={count >= 99}
                          onClick={() =>
                            setCounts({ ...counts, [item.id]: count + 1 })
                          }
                          type="button"
                        >
                          <Plus size={18} />
                        </button>
                      </div>
                    )}
                  </div>
                </article>
              )
            })}
          </section>
        ))}
        <footer className="mt-8 text-center text-sm">
          Precios en pesos argentinos
          {store.showAttribution === true && (
            <Link
              className="mx-auto mt-3 block w-fit underline underline-offset-4 print:hidden"
              prefetch={false}
              href="/"
            >
              Creá una carta como esta
            </Link>
          )}
        </footer>
        {!!order && (
          <ReserveButton
            counts={counts}
            phone={phone}
            products={store.products}
          />
        )}
      </div>
    </div>
  )
}
