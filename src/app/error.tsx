'use client'
import Link from 'next/link'

import { AlertTriangle, RefreshCw } from 'lucide-react'
export default function GlobalError({
  error,
  reset,
}: {
  error: Error & { digest?: string }
  reset: () => void
}) {
  return (
    <main className="mx-auto grid min-h-dvh max-w-lg place-items-center px-5 py-10">
      <div className="flex flex-col items-center gap-6 text-center">
        <div className="flex size-20 items-center justify-center rounded-full bg-destructive/10">
          <AlertTriangle className="size-10 text-destructive" />
        </div>

        <div className="space-y-2">
          <h1 className="font-display font-bold text-3xl tracking-tight">
            Algo salió mal
          </h1>
          <p className="text-muted-foreground">
            No pudimos cargar esta página. Probá de nuevo en unos segundos.
          </p>
          {error.digest ? (
            <p className="text-muted-foreground/70 text-xs">
              Código de error · {error.digest}
            </p>
          ) : null}
        </div>

        <div className="flex flex-wrap justify-center gap-3">
          <button
            className="inline-flex items-center gap-2 rounded-md bg-primary px-4 py-3 font-semibold text-primary-foreground"
            type="button"
            onClick={reset}
          >
            <RefreshCw className="size-4" />
            Intentar de nuevo
          </button>
          <Link className="rounded-md border px-4 py-3 font-semibold" href="/">
            Volver al inicio
          </Link>
        </div>
      </div>
    </main>
  )
}
