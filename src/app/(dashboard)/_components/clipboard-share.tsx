'use client'

import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Input } from '@/components/ui/input'

async function copy(text: string) {
  try {
    await navigator.clipboard.writeText(text)
    toast.success('Copiado al portapapeles')
  } catch {
    toast.error(
      'No pudimos copiar. Seleccioná el enlace para copiarlo manualmente.',
    )
  }
}

export default function ClipboardShare({ shareUrl }: { shareUrl: string }) {
  const embed = `<iframe src="${shareUrl}" title="Carta del local" width="100%" height="720" loading="lazy"></iframe>`
  return (
    <Card>
      <CardHeader>
        <CardTitle>Compartí tu carta</CardTitle>
      </CardHeader>
      <CardContent className="space-y-3">
        <Input
          aria-label="Enlace de la carta"
          onFocus={(e) => e.target.select()}
          readOnly
          value={shareUrl}
        />
        <div className="flex flex-wrap gap-2">
          <Button onClick={() => copy(shareUrl)}>Copiar enlace</Button>
          <Button asChild variant="outline">
            <a
              href={`https://wa.me/?text=${encodeURIComponent(`Mirá nuestra carta ${shareUrl}`)}`}
              rel="noopener noreferrer"
              target="_blank"
            >
              Compartir por WhatsApp
            </a>
          </Button>
          <Button onClick={() => copy(embed)} variant="outline">
            Copiar código para mi web
          </Button>
        </div>
      </CardContent>
    </Card>
  )
}
