import Link from 'next/link'

export function MainNav({ onNavigate }: { onNavigate?: () => void }) {
  return (
    <nav
      aria-label="Principal"
      className="flex flex-col gap-2 font-medium md:flex-row md:gap-8"
    >
      <Link
        className="py-3 hover:underline"
        href="/#como-funciona"
        onClick={onNavigate}
      >
        Cómo funciona
      </Link>
      <Link className="py-3 hover:underline" href="/demo" onClick={onNavigate}>
        Ver ejemplo
      </Link>
      <Link
        className="py-3 hover:underline"
        href="/#planes"
        onClick={onNavigate}
      >
        Planes
      </Link>
    </nav>
  )
}
