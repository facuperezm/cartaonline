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
import { AddProductForm } from './add-product'

export default function EditProduct({ product }: { product: Product }) {
  const [open, setOpen] = useState(false)
  return (
    <Dialog onOpenChange={setOpen} open={open}>
      <DialogTrigger asChild>
        <Button aria-label={`Editar ${product.name}`} variant="ghost">
          Editar
        </Button>
      </DialogTrigger>
      <DialogContent className="max-h-[90dvh] overflow-auto">
        <DialogTitle>Editar producto</DialogTitle>
        <DialogDescription>
          Los cambios se publican al guardar.
        </DialogDescription>
        <AddProductForm
          product={product}
          setOpen={setOpen}
          storeId={product.storeId}
        />
      </DialogContent>
    </Dialog>
  )
}
