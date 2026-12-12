'use client'

import type { Product } from '@/lib/schema'
import type { ColumnDef } from '@tanstack/react-table'
import Image from 'next/image'
import { productImage } from '@/lib/menu-image'
import { useState } from 'react'
import EditProduct from '@/app/(dashboard)/(routes)/dashboard/stores/[id]/_components/edit-product'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { useMenuChange } from '@/hooks/use-products'
import { formatArs } from '@/lib/money'
import { DataTableColumnHeader } from './data-table-column-header'

function ProductRow({ product: p }: { product: Product }) {
  const [editing, setEditing] = useState(false)
  const { pending, save } = useMenuChange(p.storeId)
  return (
    <div className="flex flex-wrap items-center gap-2">
      <div className="min-w-0 basis-full break-words sm:flex-1">
        {p.photoUrl && (
          <Image
            alt=""
            className="float-left mr-3 size-12 rounded-md object-cover"
            height={48}
            src={productImage(p.photoUrl, 96)}
            unoptimized
            width={48}
          />
        )}
        <p className="text-muted-foreground text-xs">{p.category}</p>
        <strong className="text-base">{p.name}</strong>
        <p className="line-clamp-2 text-muted-foreground text-sm">
          {p.description}
        </p>
      </div>
      {editing ? (
        <form
          className="flex flex-wrap items-center gap-1"
          onSubmit={(e) => {
            e.preventDefault()
            const after = Number(new FormData(e.currentTarget).get('price'))
            save(
              {
                kind: 'prices',
                changes: [{ id: p.id, before: p.price, after }],
              },
              () => setEditing(false),
            )
          }}
        >
          <Input
            aria-label={`Precio de ${p.name} en pesos`}
            className="w-28"
            defaultValue={p.price}
            max={2_147_483_647}
            min={0}
            name="price"
            required
            type="number"
          />
          <Button disabled={pending} type="submit">
            Guardar
          </Button>
          <Button
            disabled={pending}
            onClick={() => setEditing(false)}
            type="button"
            variant="ghost"
          >
            Cancelar
          </Button>
        </form>
      ) : (
        <Button
          aria-label={`Cambiar precio de ${p.name}, ${formatArs(p.price)}`}
          className="font-semibold tabular-nums"
          onClick={() => setEditing(true)}
          variant="outline"
        >
          {formatArs(p.price)}
        </Button>
      )}
      <Button
        aria-label={`Disponible · ${p.name}`}
        aria-pressed={p.available}
        disabled={pending}
        onClick={() =>
          save({ kind: 'availability', id: p.id, available: !p.available })
        }
        variant={p.available ? 'secondary' : 'outline'}
      >
        {p.available ? 'Disponible' : 'Agotado'}
      </Button>
      <EditProduct product={p} />
    </div>
  )
}

export const columns: ColumnDef<Product>[] = [
  {
    accessorKey: 'name',
    header: ({ column }) => (
      <DataTableColumnHeader column={column} title="Producto" />
    ),
    cell: ({ row }) => (
      <ProductRow key={row.original.id} product={row.original} />
    ),
  },
  {
    accessorKey: 'category',
    filterFn: (row, id, value) => value.includes(row.getValue(id)),
  },
]
