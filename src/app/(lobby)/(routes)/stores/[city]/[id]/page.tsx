import type { Metadata } from 'next'
import { notFound, permanentRedirect } from 'next/navigation'
import { MenuActivity } from '@/app/(lobby)/_components/menu-activity'
import { ProductList } from '@/app/(lobby)/_components/product-list'
import { getStoreById } from '@/lib/queries/store'

type StorePageProps = {
  params: Promise<{
    city: string
    id: string
  }>
}

export async function generateMetadata({
  params,
}: StorePageProps): Promise<Metadata> {
  const { id } = await params
  const store = await getStoreById(id)

  if (store?.paused) {
    return {
      title: 'Carta en pausa',
      description: 'La carta no está disponible en este momento.',
      robots: { index: false, follow: false },
    }
  }
  if (!store) {
    return {
      title: 'Local no encontrado',
      description: 'No encontramos este local',
    }
  }

  return {
    title: store.name,
    description: store.description,
    openGraph: {
      title: store.name,
      description: store.description,
      images: [
        {
          url: store.banner?.url ?? '/images/restaurant.webp',
          width: 800,
          height: 600,
          alt: store.name,
        },
      ],
    },
  }
}

export default async function StorePage({ params }: StorePageProps) {
  const { city, id } = await params

  const store = await getStoreById(id)

  if (!store) {
    notFound()
  }

  if (store.paused) {
    return (
      <main className="mx-auto flex min-h-dvh max-w-md flex-col justify-center gap-4 px-6 text-center">
        <h1 className="font-display text-5xl tracking-tight">Carta en pausa</h1>
        <p>
          Esta carta no está disponible en este momento. Si estás en el local,
          pedile la carta al equipo.
        </p>
      </main>
    )
  }

  if (city !== store.citySlug) {
    permanentRedirect(`/stores/${store.citySlug}/${store.id}`)
  }

  return (
    <main>
      <ProductList store={store} />
      <MenuActivity storeId={store.id} />
    </main>
  )
}
