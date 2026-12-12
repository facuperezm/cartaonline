import { getSiteUrl } from '@/lib/site-url'
import type { SiteConfig } from '@/lib/validations/types'

export const siteConfig: SiteConfig = {
  name: 'Carta Online',
  description:
    'Creá tu carta digital con QR para tu bar, café o restaurante. Actualizá precios y platos desde tu celular.',
  url: getSiteUrl(),
  ogImage: `${getSiteUrl()}/opengraph-image`,
  links: {
    twitter: 'https://twitter.com/facuperezm',
    github: 'https://github.com/facuperezm',
  },
}
