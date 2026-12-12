import type { Banner, Logo, Store } from '@/lib/schema'
import ClipboardShare from '@/app/(dashboard)/_components/clipboard-share'
import { StoreAddressDialog } from '@/app/(dashboard)/_components/store-address-dialog'
import BannerBtn from '@/app/(dashboard)/_components/upload-btn-banner'
import UploadBtn from '@/app/(dashboard)/_components/upload-btn-logo'
import { LoadingButton } from '@/components/loading-button'
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import { updateStore } from '@/lib/actions/store'
import { getSiteUrl } from '@/lib/site-url'

type StoreInfoTabProps = {
  store: Store & {
    logo: Logo | null
    banner: Banner | null
  }
}

export function StoreInfoTab({ store }: StoreInfoTabProps) {
  const shareUrl = `${getSiteUrl()}/stores/${store.citySlug}/${store.id}`

  return (
    <div className="space-y-6">
      {/* Two-column layout for media on larger screens */}
      <Card>
        <CardHeader>
          <CardTitle>Identidad del local</CardTitle>
          <CardDescription>
            Subí el logo y una foto de portada para tu carta.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <div className="grid gap-6 md:grid-cols-2">
            <UploadBtn storeId={store.id} storeLogo={store.logo?.url ?? ''} />
            <BannerBtn
              storeBanner={store.banner?.url ?? ''}
              storeId={store.id}
            />
          </div>
        </CardContent>
      </Card>

      {/* Store Information Form */}
      <Card>
        <CardHeader>
          <CardTitle>Datos del local</CardTitle>
          <CardDescription>
            Estos datos son públicos. Solo el nombre es obligatorio.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <form action={updateStore.bind(null, store.id)} className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="update-store-name">Nombre</Label>
              <Input
                defaultValue={store?.name ?? ''}
                id="update-store-name"
                maxLength={50}
                minLength={3}
                name="name"
                placeholder="Casa Oliva"
                required
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="description">Descripción</Label>
              <Textarea
                defaultValue={store.description}
                id="description"
                maxLength={600}
                name="description"
                placeholder="Café de especialidad y panadería artesanal en Güemes."
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="phone">WhatsApp</Label>
              <Input
                aria-describedby="phone-help"
                defaultValue={store.phone}
                id="phone"
                name="phone"
                pattern="[+]?[1-9][0-9]{7,14}"
                placeholder="+5493511234567"
                title="Usá de 8 a 15 dígitos sin espacios e incluí el código de país."
                type="tel"
              />
              <p className="text-muted-foreground text-sm" id="phone-help">
                Incluí el código de país, sin espacios. Si lo dejás en blanco,
                ocultamos el contacto.
              </p>
            </div>
            <div className="space-y-2">
              <Label htmlFor="theme">Estilo de carta</Label>
              <select
                className="block w-full rounded-md border bg-background p-3"
                defaultValue={store.theme}
                id="theme"
                name="theme"
              >
                <option value="editorial">Editorial · crema y oliva</option>
                <option value="minimal">Minimal · blanco y negro</option>
                <option value="nocturno">Nocturno · fondo oscuro</option>
                <option value="cantina">Cantina · títulos en mayúscula</option>
                <option value="clasico">Clásico · títulos en cursiva</option>
              </select>
            </div>
            <div className="flex pt-2">
              <LoadingButton action="update">
                Actualizar información
                <span className="sr-only">Actualizar</span>
              </LoadingButton>
            </div>
          </form>
          <div className="mt-6 rounded-md border p-4">
            <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <p className="font-medium text-sm">Dirección</p>
                <p className="mt-1">
                  {store.address || 'Sin dirección cargada'}
                </p>
                <p className="text-muted-foreground text-sm">
                  {[store.cityName, store.province].filter(Boolean).join(', ')}
                </p>
              </div>
              <StoreAddressDialog
                address={store.address}
                cityName={store.cityName}
                province={store.province}
                storeId={store.id}
              />
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Share Section - belongs with store info */}
      {store.status === 'ACTIVE' ? (
        <ClipboardShare shareUrl={shareUrl} />
      ) : null}
    </div>
  )
}
