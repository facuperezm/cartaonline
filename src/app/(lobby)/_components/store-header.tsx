import { Printer, Share2 } from 'lucide-react'
import Image from 'next/image'
import { useState, useEffect } from 'react'
import type { MenuStore } from './product-list'

async function share(title: string) {
  const url = location.origin + location.pathname
  try {
    if (navigator.share) {
      await navigator.share({ title, url })
    } else {
      await navigator.clipboard.writeText(url)
      return 'Enlace copiado'
    }
  } catch (error) {
    if (error instanceof Error && error.name === 'AbortError') {
      return
    }
    return 'Copiá el enlace desde la barra del navegador.'
  }
}

export function StoreHeader({ store }: { store: MenuStore }) {
  const [notice, setNotice] = useState<string>()
  useEffect(() => {
    if (!notice) return
    const timer = window.setTimeout(() => setNotice(undefined), 3500)
    return () => window.clearTimeout(timer)
  }, [notice])
  return (
    <header className="text-center">
      {!!store.banner && (
        <Image
          alt=""
          className="h-24 w-full object-cover sm:h-40 print:hidden"
          height={160}
          src={store.banner.url}
          width={896}
        />
      )}
      <div className="my-2 flex items-center gap-1 text-sm">
        <p className="mr-auto text-left">
          {[store.address, store.cityName].filter(Boolean).join(' · ')}
        </p>
        <button
          aria-label="Imprimir carta"
          className="p-3 hover:opacity-75 print:hidden"
          onClick={() => window.print()}
          type="button"
        >
          <Printer size={20} />
        </button>
        <button
          aria-label="Compartir carta"
          className="p-3 hover:opacity-75 print:hidden"
          onClick={async () => setNotice(await share(store.name))}
          type="button"
        >
          <Share2 size={20} />
        </button>
      </div>
      <div className="relative print:hidden" role="status">
        {notice && (
          <span className="absolute right-0 z-20 max-w-full rounded-md bg-foreground px-3 py-2 text-sm text-background shadow-sm">
            {notice}
          </span>
        )}
      </div>
      {!!store.logo && (
        <Image
          alt=""
          className="mx-auto mb-2 size-16 rounded-full object-cover"
          height={64}
          src={store.logo.url}
          width={64}
        />
      )}
      <h1 className="font-display text-4xl tracking-tight sm:text-6xl">
        {store.name}
      </h1>
      <p className="mx-auto mt-2 max-w-md text-pretty">{store.description}</p>
      {!!store.phone && (
        <a
          className="inline-block py-2 underline underline-offset-4"
          href={`tel:${store.phone.replace(/[^+\d]/g, '')}`}
        >
          {store.phone}
        </a>
      )}
    </header>
  )
}
