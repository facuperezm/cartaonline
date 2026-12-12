import { ArrowRight, Check } from 'lucide-react'
import Link from 'next/link'
import { HeroPreview } from '@/app/(lobby)/_components/hero-preview'
import { SiteFooter } from '@/components/layouts/site-footer'
import { SiteHeader } from '@/components/layouts/site-header'
import { PLANS, proTerms, ENTERPRISE_CARD, setupPriceArs } from '@/config/plans'
import { formatArs } from '@/lib/money'

export const metadata = { title: 'Carta digital con QR para restaurantes' }

const steps = [
  ['Cargá tu carta', 'Subí una foto o un PDF, o agregá los platos a mano.'],
  ['Dale tu identidad', 'Revisá los precios, elegí tu portada y sumá tu logo.'],
  ['Ponela en la mesa', 'Imprimí el QR y compartí el enlace en tus redes.'],
]

export default function Home() {
  return (
    <>
      <SiteHeader />
      <main>
        <div className="mx-auto grid w-11/12 max-w-7xl items-center gap-10 py-12 lg:grid-cols-[1.15fr_1fr] lg:py-20">
          <div className="motion-safe:animate-fade-up">
            <h1 className="font-display text-[clamp(2.5rem,7vw,6.25rem)] leading-[1.02] tracking-tighter">
              Cambiá los precios.
              <br />
              <span className="text-primary">El QR sigue igual.</span>
            </h1>
            <p className="my-8 max-w-md text-lg leading-relaxed sm:text-xl">
              Convertí una foto de tu menú en una carta digital. Actualizá los
              platos y precios desde tu celular, sin volver a imprimir.
            </p>
            <div className="flex flex-wrap items-center gap-x-6 gap-y-3">
              <Link
                className="flex items-center gap-3 rounded-md bg-primary px-6 py-4 font-semibold text-primary-foreground hover:bg-primary/90"
                href="/sign-up"
              >
                Crear mi carta gratis <ArrowRight aria-hidden size={18} />
              </Link>
              <Link
                className="py-3 font-semibold underline underline-offset-4"
                href="/demo"
              >
                Ver carta de ejemplo
              </Link>
            </div>
            <p className="mt-4 text-muted-foreground text-sm">
              ¿Tenés una planilla?{' '}
              <Link
                className="font-semibold underline underline-offset-4"
                href="/crear"
              >
                Probá con tus platos sin registrarte
              </Link>
            </p>
          </div>
          <HeroPreview />
        </div>
        <section className="bg-olive py-16 text-background" id="como-funciona">
          <h2 className="sr-only">Cómo funciona</h2>
          <ol className="mx-auto grid w-11/12 max-w-7xl gap-10 md:grid-cols-3">
            {steps.map(([title, detail], i) => (
              <li key={title}>
                <h3 className="mb-3 font-display text-3xl tracking-tight">
                  0{i + 1}. {title}
                </h3>
                <p className="max-w-xs">{detail}</p>
              </li>
            ))}
          </ol>
        </section>
        <section className="mx-auto w-11/12 max-w-4xl py-20" id="planes">
          <h2 className="font-display text-5xl tracking-tighter">Planes</h2>
          <p className="mt-3 mb-10">
            Probá Pro gratis por 14 días al crear tu primer local. Sin tarjeta.
          </p>
          {PLANS.map((plan) => (
            <div
              className="grid items-start gap-6 border-t py-8 sm:grid-cols-[1fr_1fr_auto]"
              key={plan.slug}
            >
              <div>
                <h3 className="font-display text-3xl">{plan.name}</h3>
                <p>
                  {formatArs(plan.priceArs)} ARS por mes
                  {plan.planType === 'PRO' && ' por local'}
                </p>
                {plan.planType === 'PRO' && (
                  <p className="mt-2 text-sm text-muted-foreground">
                    {formatArs(proTerms(true).transaction_amount)} ARS por año.
                    Ahorrás dos meses.
                  </p>
                )}
              </div>
              <ul>
                {plan.features.map((feature) => (
                  <li className="flex items-center gap-2 py-1" key={feature}>
                    <Check aria-hidden className="text-olive" size={16} />
                    {feature}
                  </li>
                ))}
              </ul>
              <Link
                className="py-3 font-semibold text-primary underline underline-offset-4"
                href="/sign-up"
              >
                Crear cuenta
              </Link>
            </div>
          ))}
          <aside className="flex flex-wrap items-center justify-between gap-4 border-t py-8">
            <div className="max-w-lg">
              <h3 className="font-display text-2xl">
                ¿Querés que carguemos tu carta?
              </h3>
              <p className="mt-2">
                Carga inicial asistida por {formatArs(setupPriceArs)} ARS, por
                única vez. Revisás los platos y los precios antes de publicar.
              </p>
            </div>
            <a
              className="py-3 font-semibold text-primary underline underline-offset-4"
              href={
                ENTERPRISE_CARD.contactUrl +
                '?subject=Carga%20inicial%20asistida'
              }
            >
              Consultar por la carga
            </a>
          </aside>
        </section>
      </main>
      <SiteFooter />
    </>
  )
}
