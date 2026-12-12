'use client'

import { Upload } from 'lucide-react'
import { useState, useTransition } from 'react'
import { toast } from 'sonner'
import { z } from 'zod'
import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { importMenuFromFile, publishMenuDraft } from '@/lib/actions/import-menu'
import {
  draftSchema,
  menuTypes,
  validMenuFile,
} from '@/lib/validations/import-menu'

type Row = {
  id: string
  name: string
  category: string
  price: string
  description: string
}
const digits = /^\d+$/
const fields = [
  ['name', 'Nombre', 120],
  ['price', 'Precio (ARS)', 10],
  ['category', 'Sección', 60],
  ['description', 'Descripción', 1000],
] as const

export function ImportMenuDialog({ storeId }: { storeId: string }) {
  const [open, setOpen] = useState(false)
  const [pending, start] = useTransition()
  const [file, setFile] = useState<File>()
  const [rows, changeRows] = useState<Row[]>([])
  const storageKey = `carta:import:${storeId}`
  function setRows(next: Row[]) {
    changeRows(next)
    try {
      if (next.length) {
        sessionStorage.setItem(storageKey, JSON.stringify(next))
      } else {
        sessionStorage.removeItem(storageKey)
      }
    } catch {
      toast.warning('No pudimos guardar el borrador en esta pestaña.')
    }
  }
  const [error, setError] = useState('')
  const editing = rows.length > 0
  function reset() {
    setFile(undefined)
    setRows([])
    setError('')
  }
  function read() {
    if (!file) {
      return
    }
    setError('')
    start(async () => {
      try {
        const result = await importMenuFromFile(storeId, file)
        if (!result.products) {
          setError(result.error)
          return
        }
        setRows(
          result.products.map((row) => ({
            ...row,
            id: crypto.randomUUID(),
            price: row.price < 0 ? '' : String(row.price),
          })),
        )
      } catch {
        setError('No pudimos leer el archivo. Revisá tu conexión.')
      }
    })
  }
  function publish() {
    const parsed = draftSchema.safeParse(
      rows.map((row) => ({
        ...row,
        price: digits.test(row.price) ? Number(row.price) : null,
      })),
    )
    if (!parsed.success) {
      setError(
        `Fila ${Number(parsed.error.issues[0].path[0]) + 1}. Completá el nombre, la sección y el precio entero en pesos. Revisá la extensión de los textos.`,
      )
      return
    }
    setError('')
    start(async () => {
      try {
        const message = await publishMenuDraft(storeId, parsed.data)
        if (message) {
          setError(message)
          return
        }
        toast.success('Productos agregados a la carta')
        reset()
        setOpen(false)
      } catch {
        setError(
          'No pudimos confirmar la publicación. Revisá la carta antes de volver a intentar.',
        )
      }
    })
  }
  return (
    <Dialog
      onOpenChange={(value) => {
        if (!pending) {
          if (Boolean(value) && !editing) {
            try {
              const saved = sessionStorage.getItem(storageKey)
              if (saved) {
                changeRows(
                  z
                    .array(
                      z.object({
                        id: z.string(),
                        name: z.string(),
                        price: z.string(),
                        description: z.string(),
                        category: z.string(),
                      }),
                    )
                    .parse(JSON.parse(saved)),
                )
              }
            } catch {
              setError('No pudimos recuperar el borrador de esta pestaña.')
            }
          }
          setOpen(value)
        }
      }}
      open={open}
    >
      <DialogTrigger asChild>
        <Button type="button" variant="outline">
          <Upload size={16} />
          {editing ? 'Ver borrador' : 'Importar'}
        </Button>
      </DialogTrigger>
      <DialogContent className="max-h-[92dvh] max-w-2xl grid-rows-[auto_minmax(0,1fr)_auto] overflow-y-auto p-4 sm:p-6">
        <DialogHeader>
          <DialogTitle>
            {editing ? 'Revisá tu borrador' : 'Importá tu carta'}
          </DialogTitle>
          <DialogDescription>
            {editing
              ? 'Verificá precios y secciones. Al publicar se agregan productos sin reemplazar los actuales. El borrador se guarda en esta pestaña hasta que la cierres.'
              : 'Elegí una foto o un PDF de hasta 1,8 MB. Al leer la carta, se envía el archivo a OpenAI. Podés corregir todo antes de publicar. Tenés una lectura de prueba y tres al mes con Pro. Cada intento cuenta, incluso si falla. Si ya leímos el archivo este mes, reutilizamos el borrador.'}
          </DialogDescription>
        </DialogHeader>
        <div className="min-w-0 overflow-y-auto p-1">
          {editing ? (
            rows.map((row, i) => (
              <fieldset
                className="mb-3 grid min-w-0 gap-2 border-b pb-4 sm:grid-cols-2"
                disabled={pending}
                key={row.id}
              >
                <legend className="mb-2 font-semibold text-primary">
                  Producto {i + 1}
                </legend>
                {fields.map(([field, label, max]) => (
                  <label
                    className="min-w-0 text-sm"
                    htmlFor={row.id + field}
                    key={field}
                  >
                    {label}
                    <Input
                      id={row.id + field}
                      inputMode={field === 'price' ? 'numeric' : 'text'}
                      maxLength={max}
                      onChange={(e) => {
                        setRows(
                          rows.map((item) => {
                            if (item === row) {
                              return { ...item, [field]: e.target.value }
                            }
                            return item
                          }),
                        )
                        setError('')
                      }}
                      value={row[field]}
                    />
                  </label>
                ))}
                <Button
                  aria-label={`Quitar producto ${i + 1}`}
                  onClick={() => {
                    setRows(rows.filter((item) => item !== row))
                    setError('')
                  }}
                  type="button"
                  variant="ghost"
                >
                  Quitar
                </Button>
              </fieldset>
            ))
          ) : (
            <label
              className="block rounded-lg border border-dashed p-4"
              htmlFor="import-file"
            >
              PDF, JPG, PNG o WebP
              <Input
                accept={menuTypes.join(',')}
                className="mt-2"
                disabled={pending}
                id="import-file"
                onChange={(e) => {
                  const next = e.target.files?.[0]
                  if (next !== undefined && !validMenuFile(next)) {
                    setError('Elegí un archivo compatible de hasta 1,8 MB.')
                    e.target.value = ''
                    setFile(undefined)
                    return
                  }
                  setFile(next)
                  setError('')
                }}
                type="file"
              />
            </label>
          )}
        </div>
        <div className="space-y-3">
          {!!error && (
            <p className="text-destructive text-sm" role="alert">
              {error}
            </p>
          )}
          <div className="flex flex-wrap justify-end gap-2">
            {!!editing && (
              <Button
                disabled={pending}
                onClick={reset}
                type="button"
                variant="ghost"
              >
                Descartar
              </Button>
            )}
            <Button
              disabled={pending}
              onClick={() => {
                setRows([
                  ...rows,
                  {
                    id: crypto.randomUUID(),
                    name: '',
                    price: '',
                    category: '',
                    description: '',
                  },
                ])
                setError('')
              }}
              type="button"
              variant="outline"
            >
              {editing ? 'Agregar fila' : 'Cargar a mano'}
            </Button>
            {editing ? (
              <Button disabled={pending} onClick={publish} type="button">
                {pending ? 'Publicando…' : `Publicar (${rows.length})`}
              </Button>
            ) : (
              <Button disabled={pending || !file} onClick={read} type="button">
                {pending ? 'Leyendo…' : 'Leer con IA'}
              </Button>
            )}
          </div>
        </div>
      </DialogContent>
    </Dialog>
  )
}
