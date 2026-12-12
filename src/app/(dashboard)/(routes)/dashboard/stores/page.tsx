import { auth } from '@/lib/session'
import type { Metadata } from 'next'
import Link from 'next/link'
import { redirect } from 'next/navigation'
import { StoreCard } from '@/app/(dashboard)/_components/store-card'
import {
  PageHeader,
  PageHeaderDescription,
  PageHeaderHeading,
} from '@/components/page-header'
import { Shell } from '@/components/shell'
import { buttonVariants } from '@/components/ui/button'
import { getStoreByUserId } from '@/lib/queries/store'
import { cn } from '@/lib/utils'

export const metadata: Metadata = {
  title: 'Mis locales',
  description: 'Gestioná las cartas de tus locales',
}

export default async function StoresPage() {
  const { userId, redirectToSignIn } = await auth()

  if (!userId) {
    return redirectToSignIn()
  }

  const allStores = await getStoreByUserId(userId)

  if (!allStores.length) {
    redirect('/dashboard/stores/new')
  }
  return (
    <Shell variant="sidebar">
      <PageHeader>
        <div className="flex space-x-4">
          <PageHeaderHeading className="flex-1">Mis locales</PageHeaderHeading>
          <Link
            aria-label="Crear local"
            className={cn(
              buttonVariants({
                size: 'sm',
              }),
            )}
            href="stores/new"
          >
            Crear local
          </Link>
        </div>
        <PageHeaderDescription>
          Actualizá tu carta, configurá los horarios y descargá el QR.
        </PageHeaderDescription>
      </PageHeader>
      <section className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {allStores.map((store) => (
          <StoreCard
            href={`/dashboard/stores/${store.id}`}
            key={store.id}
            store={store}
          />
        ))}
      </section>
    </Shell>
  )
}
