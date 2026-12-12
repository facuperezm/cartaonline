// biome-ignore-all lint/nursery/noLeakedRender: False positive - ternaries used in prop values are safe
'use client'

import { Download, Upload } from 'lucide-react'
import dynamic from 'next/dynamic'
import { useState } from 'react'

const QRCodeSVG = dynamic(
  () => import('qrcode.react').then((m) => m.QRCodeSVG),
  { ssr: false },
)

import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'

type QRCodeCustomizerProps = {
  storeUrl: string
  storeName: string
}

export function QRCodeCustomizer({
  storeUrl,
  storeName,
}: QRCodeCustomizerProps) {
  const [primaryColor, setPrimaryColor] = useState('#000000')
  const [backgroundColor, setBackgroundColor] = useState('#ffffff')
  const [size, setSize] = useState(256)
  const [logo, setLogo] = useState<string | null>(null)

  const handleLogoUpload = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0]
    event.target.value = ''
    if (file) {
      if (
        !['image/png', 'image/jpeg'].includes(file.type) ||
        file.size > 2 * 1024 * 1024
      ) {
        toast.error('Elegí un archivo PNG o JPG de hasta 2 MB.')
        return
      }
      const reader = new FileReader()
      reader.onerror = () => toast.error('No se pudo leer el archivo.')
      reader.onload = () => {
        const img = new Image()
        img.onload = () => setLogo(img.src)
        img.onerror = () => toast.error('El archivo no es una imagen válida.')
        img.src = reader.result as string
      }
      reader.readAsDataURL(file)
    }
  }

  const downloadQRCode = (format: 'svg' | 'png') => {
    const svg = document.getElementById('qr-code')
    if (!svg) {
      toast.error('Esperá a que cargue el código.')
      return
    }

    const svgData = new XMLSerializer().serializeToString(svg)
    const src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svgData)}`
    if (format === 'svg') {
      const link = document.createElement('a')
      link.download = `${storeName}-qr.svg`
      link.href = src
      link.click()
      return
    }
    const canvas = document.createElement('canvas')
    const ctx = canvas.getContext('2d')
    const img = new Image()

    // Set canvas size to match SVG size
    canvas.width = size
    canvas.height = size

    img.onload = () => {
      // Draw white background
      if (ctx) {
        ctx.fillStyle = backgroundColor
        ctx.fillRect(0, 0, canvas.width, canvas.height)
        ctx.drawImage(img, 0, 0)

        // Convert to PNG
        const pngFile = canvas.toDataURL('image/png')

        // Download
        const downloadLink = document.createElement('a')
        downloadLink.download = `${storeName}-qr-code.png`
        downloadLink.href = pngFile
        downloadLink.click()
      }
    }

    img.onerror = () => toast.error('No se pudo generar el PNG.')
    img.src = src
  }

  return (
    <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
      {/* QR Code Preview */}
      <Card>
        <CardHeader>
          <CardTitle>Vista previa del QR</CardTitle>
          <CardDescription>
            Así es como se verá tu código QR personalizado
          </CardDescription>
        </CardHeader>
        <CardContent className="flex flex-col items-center justify-center space-y-4">
          <div className="max-w-full rounded-lg border bg-white p-2 [&>svg]:h-auto [&>svg]:max-w-full">
            <QRCodeSVG
              bgColor={backgroundColor}
              fgColor={primaryColor}
              id="qr-code"
              imageSettings={
                logo !== null
                  ? {
                      src: logo,
                      height: size * 0.2,
                      width: size * 0.2,
                      excavate: true,
                    }
                  : undefined
              }
              level="H"
              marginSize={4}
              size={size}
              title="QR de la carta"
              value={storeUrl}
            />
          </div>
          <Button className="w-full" onClick={() => downloadQRCode('png')}>
            <Download className="mr-2 h-4 w-4" />
            Descargar PNG
          </Button>
          <Button
            className="w-full"
            onClick={() => downloadQRCode('svg')}
            variant="outline"
          >
            SVG para imprimir
          </Button>
          <p className="text-muted-foreground text-sm">
            Elegí un fondo claro y un código oscuro. Probá escanearlo antes de
            imprimir.
          </p>
        </CardContent>
      </Card>

      {/* Customization Options */}
      <Card>
        <CardHeader>
          <CardTitle>Personalización</CardTitle>
          <CardDescription>
            Personalizá el aspecto de tu código QR
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-6">
          <div className="space-y-2">
            <Label htmlFor="qr-ink">Color principal</Label>
            <div className="flex gap-2">
              <Input
                className="h-10 w-full"
                id="qr-ink"
                onChange={(e) => setPrimaryColor(e.target.value)}
                type="color"
                value={primaryColor}
              />
            </div>
          </div>

          <div className="space-y-2">
            <Label htmlFor="qr-paper">Color de fondo</Label>
            <div className="flex gap-2">
              <Input
                className="h-10 w-full"
                id="qr-paper"
                onChange={(e) => setBackgroundColor(e.target.value)}
                type="color"
                value={backgroundColor}
              />
            </div>
          </div>

          <div className="space-y-2">
            <Label htmlFor="qr-size">Tamaño ({size}px)</Label>
            <input
              className="w-full"
              id="qr-size"
              max={1024}
              min={256}
              onChange={(e) => setSize(e.target.valueAsNumber)}
              step={8}
              type="range"
              value={size}
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="logo-upload">
              Logo opcional · PNG o JPG hasta 2 MB
            </Label>
            <div className="flex items-center gap-2">
              <Input
                accept="image/png,image/jpeg"
                className="hidden"
                id="logo-upload"
                onChange={handleLogoUpload}
                type="file"
              />
              <Button
                className="w-full"
                onClick={() => document.getElementById('logo-upload')?.click()}
                variant="outline"
              >
                <Upload className="mr-2 h-4 w-4" />
                Subir logo
              </Button>
              {logo !== null ? (
                <Button
                  aria-label="Quitar logo"
                  onClick={() => setLogo(null)}
                  size="icon"
                  variant="destructive"
                >
                  ×
                </Button>
              ) : null}
            </div>
          </div>
        </CardContent>
      </Card>
    </div>
  )
}
