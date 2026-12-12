import '@/styles/globals.css'

import type { Metadata } from 'next'
import { Suspense } from 'react'
import { siteConfig } from '@/config/site'
import { clientEnv } from '@/env'

export const metadata: Metadata = {
  metadataBase: new URL(clientEnv.NEXT_PUBLIC_APP_URL),
  title: {
    default: siteConfig.name,
    template: `%s | ${siteConfig.name}`,
  },
  description: siteConfig.description,
  keywords: [
    'Carta Online',
    'Menu digital',
    'Restaurantes',
    'Bares',
    'Cafeterias',
  ],
  authors: [
    {
      name: 'Facundo Perez Montalvo',
      url: 'https://github.com/facuperezm',
    },
  ],
  creator: 'Facundo Perez Montalvo',
  openGraph: {
    type: 'website',
    locale: 'es_AR',
    url: siteConfig.url,
    title: siteConfig.name,
    description: siteConfig.description,
    siteName: siteConfig.name,
  },
  icons: {
    icon: '/favicon.ico',
    shortcut: '/favicon.ico',
    apple: '/favicon.ico',
  },
}

export default function RootLayout({
  children,
}: {
  children: React.ReactNode
}) {
  return (
    <html className="min-h-screen scroll-smooth antialiased" lang="es-AR">
      <body className="font-sans">
        <Suspense fallback={null}>{children}</Suspense>
      </body>
    </html>
  )
}
