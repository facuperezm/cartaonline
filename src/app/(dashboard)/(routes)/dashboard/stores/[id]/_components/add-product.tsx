'use client'
import type { Product } from '@/lib/schema'
import UploadDropzone from '@/app/(dashboard)/_components/upload-dropzone'
import { EditorOnly } from '@/app/(dashboard)/_components/menu-access'
import { useContext, useId, useState } from 'react'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { useMenuChange } from '@/hooks/use-products'
import { productSchema } from '@/lib/validations/product'
import DeleteProduct from './delete-product'

export function AddProductForm({
  storeId,
  setOpen,
  product: p,
}: {
  storeId: string
  setOpen: (value: boolean) => void
  product?: Product
}) {
  const [busy, setBusy] = useState(false)
  const [photo, setPhoto] = useState(p?.photoUrl ?? '')
  const editorOnly = useContext(EditorOnly)
  const prefix = useId()
  const { save, pending } = useMenuChange(storeId)
  return (
    <form
      className="grid gap-3 text-sm"
      onSubmit={(e) => {
        e.preventDefault()
        if (busy) return
        const data = new FormData(e.currentTarget)
        const parsed = productSchema.safeParse({
          ...Object.fromEntries(data),
          price: Number(data.get('price')),
          position: Number(data.get('position')),
          photoUrl: data.get('photoUrl') || null,
        })
        if (!parsed.success) {
          toast.error(
            'Verificá el nombre, la categoría, el precio y la URL HTTPS.',
          )
          return
        }
        save(
          {
            kind: 'save',
            data: parsed.data,
            id: p?.id,
            updatedAt: p?.updatedAt,
          },
          () => setOpen(false),
        )
      }}
    >
      <label htmlFor={`${prefix}-name`}>
        Nombre
        <Input
          defaultValue={p?.name}
          id={`${prefix}-name`}
          maxLength={120}
          name="name"
          required
        />
      </label>
      <div className="grid grid-cols-2 gap-3">
        <label htmlFor={`${prefix}-price`}>
          Precio (ARS)
          <Input
            defaultValue={p?.price}
            id={`${prefix}-price`}
            max={2_147_483_647}
            min={0}
            name="price"
            required
            type="number"
          />
        </label>
        <label htmlFor={`${prefix}-position`}>
          Orden
          <Input
            defaultValue={p?.position ?? 0}
            id={`${prefix}-position`}
            max={99_999}
            min={0}
            name="position"
            required
            type="number"
          />
        </label>
      </div>
      <label htmlFor={`${prefix}-category`}>
        Categoría
        <Input
          defaultValue={p?.category}
          id={`${prefix}-category`}
          list="categories"
          maxLength={60}
          name="category"
          placeholder="Ej. Cafetería"
          required
        />
      </label>
      <label htmlFor={`${prefix}-description`}>
        Descripción
        <Input
          defaultValue={p?.description}
          id={`${prefix}-description`}
          maxLength={1000}
          name="description"
        />
      </label>
      <label htmlFor={`${prefix}-dietary`}>
        Ingredientes y alérgenos
        <Input
          defaultValue={p?.dietary ?? ''}
          id={`${prefix}-dietary`}
          maxLength={180}
          name="dietary"
        />
      </label>
      <label htmlFor={`${prefix}-photoUrl`}>
        Foto (URL HTTPS)
        <Input
          value={photo}
          onChange={(e) => setPhoto(e.target.value)}
          disabled={busy}
          id={`${prefix}-photoUrl`}
          maxLength={2048}
          name="photoUrl"
          type="url"
        />
      </label>
      {!editorOnly && (
        <UploadDropzone
          storeId={storeId}
          kind="product"
          onBusy={setBusy}
          onUploaded={setPhoto}
        />
      )}
      <Button disabled={pending || busy} type="submit">
        {pending ? 'Guardando…' : 'Guardar producto'}
      </Button>
      {p ? (
        <DeleteProduct
          disabled={pending}
          onDelete={() =>
            save({ kind: 'remove', id: p.id }, () => setOpen(false))
          }
        />
      ) : null}
    </form>
  )
}
