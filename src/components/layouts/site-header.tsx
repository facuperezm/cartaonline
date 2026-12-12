import Link from 'next/link'
import { MainNav } from './main-nav'
import { MobileNav } from './mobile-nav'

export function SiteHeader() {
  return (
    <header className="mx-auto flex w-11/12 max-w-7xl items-center justify-between border-b py-3 text-sm md:py-5">
      <Link
        className="font-bold font-display text-2xl tracking-tighter sm:text-3xl"
        href="/"
      >
        carta<span className="text-primary">online.</span>
      </Link>
      <div className="hidden md:block">
        <MainNav />
      </div>
      <div className="flex items-center gap-1 sm:gap-5">
        <Link
          className="rounded-md border border-foreground px-3 py-3 font-semibold hover:bg-foreground hover:text-background sm:px-5"
          href="/sign-in"
        >
          Ingresar
        </Link>
        <MobileNav />
      </div>
    </header>
  )
}
