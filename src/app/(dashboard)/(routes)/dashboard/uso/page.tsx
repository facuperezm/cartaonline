import { notFound } from 'next/navigation'
import { auth } from '@/lib/session'
import { importSummary } from '@/lib/import-usage'

export const metadata = {
  title: 'Uso de IA',
  robots: { index: false, follow: false },
}
const currency = new Intl.NumberFormat('es-AR', {
  style: 'currency',
  currency: 'USD',
  minimumFractionDigits: 4,
})
const usd = (micros: number) => currency.format(micros / 1_000_000)

export default async function Usage() {
  const { userId } = await auth()
  if (!userId || userId !== process.env.USAGE_ADMIN_ID) notFound()
  const usage = await importSummary()
  const items = [
    ['Cuentas que usaron IA', usage.accounts],
    ['Intentos de lectura', usage.attempts],
    ['Lecturas con productos', usage.successful],
    ['Gasto mensual estimado', usd(usage.total)],
    [
      'Costo estimado por lectura con productos',
      usage.successful ? usd(usage.total / usage.successful) : 'Sin lecturas',
    ],
  ]
  return (
    <section className="mx-auto max-w-2xl space-y-6 py-6">
      <h1 className="font-display text-4xl">Uso de IA</h1>
      <div className="space-y-3 rounded-lg border bg-card p-5">
        <h2 className="font-semibold">
          Presupuesto diario de todas las cuentas
        </h2>
        <p className="tabular-nums">
          {usd(usage.daily)} de {usd(usage.dailyBudget)}
        </p>
        {usage.dailyBudget > 0 ? (
          <progress
            aria-label="Presupuesto diario utilizado"
            className="w-full accent-primary"
            value={usage.daily}
            max={usage.dailyBudget}
          />
        ) : (
          <p>Las nuevas lecturas están pausadas.</p>
        )}
      </div>
      <h2 className="font-display text-2xl">Resumen de {usage.month}</h2>
      <dl className="divide-y border-y">
        {items.map(([label, value]) => (
          <div
            key={label}
            className="flex flex-wrap justify-between gap-3 py-4"
          >
            <dt>{label}</dt>
            <dd className="font-semibold tabular-nums">{value}</dd>
          </div>
        ))}
      </dl>
      <p className="text-sm text-muted-foreground">
        Los importes incluyen las reservas de lecturas pendientes o fallidas.
        Reutilizar un borrador no suma otro intento. El día cambia a medianoche
        en Córdoba.
      </p>
    </section>
  )
}
