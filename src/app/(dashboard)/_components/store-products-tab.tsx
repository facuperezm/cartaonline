'use client'

import type { Product } from '@/lib/schema'
import { useState } from 'react'
import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogTitle,
  DialogTrigger,
} from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { useMenuChange } from '@/hooks/use-products'
import {
  type PriceChange,
  previewPrices,
  reversePrices,
} from '@/lib/menu-prices'
import { formatArs } from '@/lib/money'
import { EditorOnly } from './menu-access'
import { columns } from './tables/columns'
import { DataTable } from './tables/data-table'

type StoreProductsTabProps = {
  storeId: string
  products: Product[]
  editorOnly?: boolean
}

export function StoreProductsTab({
  storeId,
  products,
  editorOnly = false,
}: StoreProductsTabProps) {
  const categories = Array.from(new Set(products.map((p) => p.category)))
  return (
    <>
      <datalist id="categories">
        {categories.map((category) => (
          <option key={category} value={category}>
            {category}
          </option>
        ))}
      </datalist>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="font-display text-3xl">Tu carta</h2>
          <p className="text-muted-foreground text-sm">
            {products.length === 0
              ? editorOnly
                ? 'Agregá tu primer producto.'
                : 'Importá tu carta o agregá tu primer producto.'
              : `${products.filter((p) => p.available).length} de ${products.length} disponibles · Tocá un precio para editarlo.`}
          </p>
        </div>
        {products.length > 0 ? (
          <AdjustPrices
            categories={categories}
            products={products}
            storeId={storeId}
          />
        ) : null}
      </div>
      <EditorOnly value={editorOnly}>
        <DataTable columns={columns} data={products} storeId={storeId} />
      </EditorOnly>
    </>
  )
}

function AdjustPrices({
  storeId,
  products,
  categories,
}: StoreProductsTabProps & { categories: string[] }) {
  const [category, setCategory] = useState('')
  const [rate, setRate] = useState('')
  const [step, setStep] = useState(100)
  const [open, setOpen] = useState(false)
  const [undo, setUndo] = useState<PriceChange[]>([])
  const { pending, save } = useMenuChange(storeId)
  const changes = previewPrices(products, category, Number(rate), step)
  return (
    <div className="flex flex-wrap gap-2">
      {undo.length > 0 ? (
        <Button
          disabled={pending}
          onClick={() =>
            save({ kind: 'prices', changes: undo }, () => setUndo([]))
          }
          variant="ghost"
        >
          Deshacer último ajuste
        </Button>
      ) : null}
      <Dialog
        onOpenChange={(next) => {
          if (!pending) {
            setOpen(next)
            setRate('')
            setCategory('')
          }
        }}
        open={open}
      >
        <DialogTrigger asChild>
          <Button disabled={pending} variant="outline">
            Ajustar precios · Pro
          </Button>
        </DialogTrigger>
        <DialogContent className="max-h-[90dvh] grid-cols-1 overflow-auto">
          <DialogTitle className="font-display text-2xl">
            Ajustar precios
          </DialogTitle>
          <DialogDescription>
            Elegí una categoría o toda la carta. Incluye los productos agotados
            y los que no aparecen en la búsqueda.
          </DialogDescription>
          <label className="grid gap-1 text-sm">
            Aplicar a
            <select
              className="h-10 w-full rounded-md border bg-background px-3"
              onChange={(e) => setCategory(e.target.value)}
              value={category}
            >
              <option value="">Toda la carta</option>
              {categories.map((name) => (
                <option key={name} value={name}>
                  {name}
                </option>
              ))}
            </select>
          </label>
          <div className="grid grid-cols-2 gap-3 text-sm">
            <label htmlFor="percentage">
              Ajuste (%)
              <Input
                id="percentage"
                max={999}
                min={-99}
                onChange={(e) => setRate(e.target.value)}
                placeholder="Ej. 12 o -5"
                type="number"
                value={rate}
              />
            </label>
            <label>
              Redondeo
              <select
                className="h-10 w-full rounded-md border bg-background px-2"
                onChange={(e) => setStep(Number(e.target.value))}
                value={step}
              >
                {[1, 10, 50, 100, 500].map((n) => (
                  <option key={n} value={n}>
                    {formatArs(n)}
                  </option>
                ))}
              </select>
            </label>
          </div>
          <output className="text-muted-foreground text-sm">
            {changes
              ? `${changes.length} cambios · Redondeo al múltiplo más cercano`
              : 'Usá un porcentaje entero de -99 a 999 y evitá precios de cero o fuera de rango.'}
          </output>
          <ul className="max-h-60 divide-y overflow-auto text-sm tabular-nums">
            {changes?.map(({ id, name, before, after }) => (
              <li
                className="flex flex-wrap items-center justify-between gap-2 py-2"
                key={id}
              >
                <span className="min-w-0 break-words">{name}</span>
                <span>
                  <del>{formatArs(before)}</del> →{' '}
                  <strong>{formatArs(after)}</strong>
                </span>
              </li>
            ))}
          </ul>
          <Button
            disabled={pending || !changes?.length}
            onClick={() => {
              if (changes?.length) {
                save({ kind: 'prices', changes }, () => {
                  setUndo(reversePrices(changes))
                  setOpen(false)
                })
              }
            }}
          >
            {pending ? 'Guardando…' : 'Publicar precios'}
          </Button>
        </DialogContent>
      </Dialog>
    </div>
  )
}
