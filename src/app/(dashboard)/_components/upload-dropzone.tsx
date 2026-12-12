'use client'

import { ImagePlus } from 'lucide-react'
import { useState } from 'react'
import { useDropzone } from 'react-dropzone'
import { toast } from 'sonner'
import { uploadImage } from '@/lib/actions/image'
import { type ImageKind, imageTypes, maxBytes } from '@/lib/menu-image'
import { cn } from '@/lib/utils'

type UploadProps = {
  storeId: string
  kind: ImageKind
  onUploaded: (url: string) => void
  onBusy?: (busy: boolean) => void
}

export default function UploadDropzone({
  kind,
  onUploaded,
  onBusy,
  storeId,
}: UploadProps) {
  const [status, setStatus] = useState('')
  const [error, setError] = useState('')
  async function upload(file: File) {
    setError('')
    setStatus('Subiendo imagen…')
    onBusy?.(true)
    try {
      const info = { kind, storeId, type: file.type, size: file.size }
      const signed = await uploadImage(info)
      if ('error' in signed) return setError(signed.error)
      if (!('id' in signed)) throw new Error()
      const response = await fetch(signed.url, {
        method: 'PUT',
        body: file,
        headers: { 'Content-Type': file.type },
        signal: AbortSignal.timeout(90000),
      })
      if (!response.ok) throw new Error()
      setStatus('Optimizando imagen…')
      const result = await uploadImage({ ...info, id: signed.id })
      if ('error' in result) return setError(result.error)
      if ('id' in result) throw new Error()
      onUploaded(result.url)
      toast.success(
        kind === 'product' ? 'Foto lista para guardar' : 'Imagen actualizada',
      )
    } catch {
      setError(
        'No pudimos subir la imagen. Revisá la conexión y volvé a intentarlo.',
      )
    } finally {
      setStatus('')
      onBusy?.(false)
    }
  }
  const { getRootProps, getInputProps, isDragActive } = useDropzone({
    multiple: false,
    accept: Object.fromEntries(imageTypes.map((type) => [type, []])),
    disabled: !!status,
    maxSize: maxBytes,
    noKeyboard: true,
    onDropAccepted: ([file]) => upload(file),
    onDropRejected: () =>
      setError('Elegí una imagen JPG, PNG o WebP de hasta 4 MB.'),
  })
  return (
    <div className="grid gap-2">
      <input {...getInputProps()} />
      <button
        {...getRootProps({ type: 'button' })}
        type="button"
        disabled={!!status}
        className={cn(
          'flex min-h-12 items-center justify-center gap-2 rounded-md border border-dashed p-3 text-sm hover:border-primary focus-visible:ring-2 focus-visible:ring-ring',
          isDragActive && 'bg-muted',
          kind !== 'product' && 'min-h-32 flex-col',
        )}
      >
        <ImagePlus aria-hidden="true" size={18} />
        <span role="status">
          {status ||
            (isDragActive ? 'Soltá la imagen' : 'Elegí o arrastrá una imagen')}
        </span>
      </button>
      {error && (
        <p className="text-sm text-destructive" role="alert">
          {error}
        </p>
      )}
    </div>
  )
}
