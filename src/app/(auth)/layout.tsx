import Image from 'next/image'
import Link from 'next/link'

export default function AuthLayout({
  children,
}: {
  children: React.ReactNode
}) {
  return (
    <div className="relative isolate grid min-h-dvh items-center px-4 py-24">
      <Image
        alt=""
        className="absolute inset-0 -z-20 object-cover"
        fill
        preload
        sizes="100vw"
        src="/images/auth-background.webp"
      />
      <div className="absolute inset-0 -z-10 bg-linear-to-t from-background to-background/85" />
      <Link
        className="absolute left-1/2 top-7 -translate-x-1/2 font-bold font-display text-3xl tracking-tighter"
        href="/"
      >
        carta<span className="text-primary">online.</span>
      </Link>
      <div className="absolute bottom-6 inset-x-4 z-20 text-center text-xs">
        Foto de{' '}
        <a
          className="hover:underline"
          href="https://unsplash.com/es/@lvnatikk?utm_content=creditCopyText&utm_medium=referral&utm_source=unsplash"
        >
          Lily Banse
        </a>
        {' en '}
        <a
          className="hover:underline"
          href="https://unsplash.com/es/fotos/plato-cocinado-en-tazon-gris--YHSwy6uqvk?utm_content=creditCopyText&utm_medium=referral&utm_source=unsplash"
        >
          Unsplash
        </a>
      </div>
      <main className="min-w-0">{children}</main>
    </div>
  )
}
