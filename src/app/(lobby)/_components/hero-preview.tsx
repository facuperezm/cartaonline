'use client'

import { RotateCcw, TrendingUp } from 'lucide-react'
import { useState } from 'react'
import { formatArs } from '@/lib/money'
import styles from './preview.module.css'

const coffees = [
  { name: 'Espresso', price: 2500 },
  { name: 'Cortado', price: 3100 },
  { name: 'Café con leche', price: 3500 },
  { name: 'Flat white', price: 4200 },
]

function Espresso() {
  return (
    <svg
      aria-hidden="true"
      className="mx-auto w-24"
      fill="none"
      stroke="currentColor"
      strokeLinecap="round"
      strokeLinejoin="round"
      strokeWidth="2.5"
      viewBox="0 0 110 83"
    >
      <path d="M49 19C60 12 40 11 52 2M37 21c6-6-4-7 0-12m23 12c8-7-3-8 1-14" />
      <path d="M21 55C-17 59 8 77 48 77C95 78 114 60 84 56M24 65q23 9 53-1M80 34C108 19 107 57 77 57M81 40C100 29 97 50 79 51" />
      <path d="M18 33c0 48 63 48 63 0M25 42q4 14 13 17M19 32C23 23 78 23 81 32S15 43 19 32Z" />
      <ellipse cx="50" cy="35" fill="currentColor" rx="26" ry="3" />
    </svg>
  )
}

export function HeroPreview() {
  const [adjusted, setAdjusted] = useState(false)
  const Icon = adjusted ? RotateCcw : TrendingUp

  return (
    <section aria-label="Demostración de precios" className={styles.tablecloth}>
      <div className="mx-auto max-w-sm rotate-2 border-4 border-background bg-background p-1 text-olive shadow-xl">
        <div className="border border-olive/50 px-3 py-5 sm:px-8 sm:py-8">
          <Espresso />
          <h2 className="text-center font-display text-4xl tracking-tighter sm:text-5xl">
            Casa Oliva
          </h2>
          <p className="mt-2 mb-5 text-center font-semibold text-xs uppercase tracking-widest">
            Café de barrio · Güemes
          </p>
          <ul className="space-y-3 border-olive/40 border-y border-double py-5 tabular-nums">
            {coffees.map(({ name, price }) => (
              <li className="flex items-baseline gap-2" key={name}>
                {name}
                <span className="grow border-olive/50 border-b border-dotted" />
                <strong className={adjusted ? 'text-primary' : ''}>
                  {formatArs(price * (adjusted ? 1.1 : 1))}
                </strong>
              </li>
            ))}
          </ul>
          <output className="mt-4 block text-center text-sm">
            {adjusted
              ? 'Precios actualizados (+10 %)'
              : 'Probá cambiar los precios'}
          </output>
        </div>
      </div>
      <button
        className="-mt-1 hover:-translate-y-1 relative mx-auto flex min-h-12 items-center justify-center gap-2 rounded-md bg-olive px-5 py-3 font-semibold text-background shadow-lg transition-transform focus-visible:outline focus-visible:outline-4 focus-visible:outline-primary motion-reduce:transition-none"
        onClick={() => setAdjusted(!adjusted)}
        type="button"
      >
        <Icon aria-hidden size={18} />
        {adjusted ? 'Deshacer el ajuste' : 'Subir un 10 %'}
      </button>
    </section>
  )
}
