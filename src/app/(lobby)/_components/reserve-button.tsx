import { MessageCircle } from 'lucide-react'
import { formatArs } from '@/lib/money'
import type { Dish } from './product-list'

export function ReserveButton({
  phone,
  products,
  counts,
}: {
  phone: string
  products: Dish[]
  counts: Record<string, number>
}) {
  const items = products.filter((item) => item.available && counts[item.id])
  const total = items.reduce(
    (sum, item) => sum + item.price * counts[item.id],
    0,
  )
  const message = items.length
    ? [
        '¡Hola! Quisiera pedir:',
        ...items.map(
          (item) => `${counts[item.id]} × ${item.name} (${item.category})`,
        ),
        `Total estimado: ${formatArs(total)}`,
        '¿Me confirman el pedido?',
      ].join('\n')
    : '¡Hola! Quisiera consultar por una reserva.'
  return (
    <div className="sticky bottom-3 z-10 mx-auto mt-6 max-w-md print:hidden">
      <a
        className="flex min-h-12 items-center justify-center gap-2 rounded-lg bg-[var(--ink)] p-3 text-center font-semibold text-[color:var(--paper)] shadow-md"
        data-order="whatsapp"
        href={`https://wa.me/${phone}?text=${encodeURIComponent(message)}`}
        rel="noopener noreferrer"
        target="_blank"
      >
        <MessageCircle className="shrink-0" size={20} />
        {items.length
          ? `Pedir por WhatsApp · ${formatArs(total)}`
          : 'Consultar reserva por WhatsApp'}
      </a>
    </div>
  )
}
