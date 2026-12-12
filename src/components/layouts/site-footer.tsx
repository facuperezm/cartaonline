import Link from 'next/link'

export function SiteFooter() {
  return (
    <footer className="mx-auto flex w-11/12 max-w-7xl flex-wrap items-center justify-between gap-4 border-t py-8 text-sm">
      <span>© Carta Online · Argentina</span>
      <Link className="underline underline-offset-4" href="/stores/cordoba">
        Explorá cartas de Córdoba
      </Link>
    </footer>
  )
}
