import { eq } from 'drizzle-orm'
import { db } from '@/lib/db'
import { editors } from '@/lib/staff-schema'
import { auth } from '@/lib/session'
import { staffRole } from '@/lib/staff'
import {
  StoreTeam,
  AvailabilityList,
} from '@/app/(dashboard)/_components/store-team'
import {
  AlertCircleIcon,
  CheckCircle2Icon,
  PackageIcon,
  QrCodeIcon,
  UsersIcon,
  SettingsIcon,
  ShieldAlertIcon,
} from 'lucide-react'
import type { Metadata } from 'next'
import { notFound } from 'next/navigation'
import { MenuScheduleEditor } from '@/app/(dashboard)/_components/menu-schedule'
import { QRCodeCustomizer } from '@/app/(dashboard)/_components/qr-code-customizer'
import { StoreDangerZone } from '@/app/(dashboard)/_components/store-danger-zone'
import { StoreInfoTab } from '@/app/(dashboard)/_components/store-info-tab'
import { StoreProductsTab } from '@/app/(dashboard)/_components/store-products-tab'
import {
  PageHeader,
  PageHeaderDescription,
  PageHeaderHeading,
} from '@/components/page-header'
import { Shell } from '@/components/shell'
import { Badge } from '@/components/ui/badge'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { getOwnerStore } from '@/lib/queries/store'
import { cn } from '@/lib/utils'

type PageProps = {
  params: Promise<{
    id: string
  }>
}

export async function generateMetadata({
  params,
}: PageProps): Promise<Metadata> {
  const { id } = await params
  const store = await getOwnerStore(id)

  if (!store) {
    return {
      title: 'CartaOnline - Local no encontrado',
      description: 'No encontramos este local.',
    }
  }

  return {
    title: `${store.name} · Mi carta`,
    description: `Configurá la carta de ${store.name}`,
  }
}

export default async function StorePage({ params }: PageProps) {
  const { id } = await params
  const store = await getOwnerStore(id)

  if (!store) {
    notFound()
  }

  const views = store.days.reduce((sum, d) => sum + d.views, 0)
  const clicks = store.days.reduce((sum, d) => sum + d.orders, 0)
  if (store.editorOnly) {
    const { userId } = await auth()
    const role = userId && (await staffRole(userId, store.id))
    if (!role) notFound()
    return (
      <Shell variant="sidebar">
        <PageHeader>
          <PageHeaderHeading>{store.name}</PageHeaderHeading>
          <PageHeaderDescription>
            {role === 'manager' ? (
              <>
                Últimos 7 días · {views} aperturas de la carta · {clicks} clics
                en WhatsApp
              </>
            ) : (
              'Tocá el estado del producto para marcarlo como disponible o agotado.'
            )}
          </PageHeaderDescription>
        </PageHeader>
        {role === 'manager' ? (
          <StoreProductsTab
            editorOnly
            products={store.products}
            storeId={store.id}
          />
        ) : (
          <AvailabilityList
            storeId={store.id}
            items={store.products.map(({ id, name, category, available }) => ({
              id,
              name,
              category,
              available,
            }))}
          />
        )}
      </Shell>
    )
  }
  const team = await db
    .select({ email: editors.email, role: editors.role })
    .from(editors)
    .where(eq(editors.storeId, store.id))
    .orderBy(editors.email)
  const storeUrl = `${
    process.env.NEXT_PUBLIC_APP_URL
  }/stores/${store.citySlug}/${store.id}`

  const isActive = store.status === 'ACTIVE'

  return (
    <Shell variant="sidebar">
      <PageHeader>
        <div className="flex flex-wrap items-center gap-3 break-words">
          <PageHeaderHeading>{store.name}</PageHeaderHeading>
          <Badge
            className={cn(
              'gap-1.5',
              isActive ? 'bg-emerald-600 hover:bg-emerald-600/90' : '',
            )}
            variant={isActive ? 'default' : 'destructive'}
          >
            {isActive ? (
              <CheckCircle2Icon className="size-3" />
            ) : (
              <AlertCircleIcon className="size-3" />
            )}
            {isActive ? 'Activa' : 'Inactiva'}
          </Badge>
        </div>
        <PageHeaderDescription>
          Últimos 7 días · {views} aperturas de la carta · {clicks} clics en
          WhatsApp
        </PageHeaderDescription>
        {isActive ? (
          <a
            className="font-semibold text-primary underline underline-offset-4"
            href={storeUrl}
            rel="noreferrer"
            target="_blank"
          >
            Ver carta publicada ↗
          </a>
        ) : null}
      </PageHeader>

      <Tabs className="space-y-6" defaultValue="products">
        <TabsList className="h-auto flex-wrap">
          <TabsTrigger className="gap-2" value="products">
            <PackageIcon className="size-4" />
            Productos
          </TabsTrigger>
          <TabsTrigger className="gap-2" value="store">
            <SettingsIcon className="size-4" />
            Local
          </TabsTrigger>
          <TabsTrigger className="gap-2" value="qr">
            <QrCodeIcon className="size-4" />
            Código QR
          </TabsTrigger>
          <TabsTrigger className="gap-2" value="team">
            <UsersIcon className="size-4" />
            Equipo
          </TabsTrigger>
          <TabsTrigger className="gap-2" value="danger">
            <ShieldAlertIcon className="size-4" />
            Avanzado
          </TabsTrigger>
        </TabsList>

        <TabsContent className="space-y-4" value="products">
          <StoreProductsTab products={store.products} storeId={store.id} />
        </TabsContent>

        <TabsContent className="space-y-4" value="store">
          <MenuScheduleEditor
            categories={store.products.map((p) => p.category)}
            schedules={store.schedules}
            storeId={store.id}
          />
          <StoreInfoTab store={store} />
        </TabsContent>

        <TabsContent className="space-y-4" value="qr">
          <QRCodeCustomizer storeName={store.name} storeUrl={storeUrl} />
        </TabsContent>

        <TabsContent value="team">
          <StoreTeam storeId={store.id} team={team} />
        </TabsContent>
        <TabsContent className="space-y-4" value="danger">
          <StoreDangerZone store={store} />
        </TabsContent>
      </Tabs>
    </Shell>
  )
}
