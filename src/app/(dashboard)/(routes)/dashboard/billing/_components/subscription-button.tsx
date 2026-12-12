'use client'

import { Loader2 } from 'lucide-react'
import { useState } from 'react'
import { toast } from 'sonner'

import { Button } from '@/components/ui/button'

type SubscriptionButtonProps = {
  className?: string
  label?: string
  annual?: boolean
}

export function SubscriptionButton({
  className,
  annual = false,
  label = 'Suscribirse al plan Pro',
}: SubscriptionButtonProps) {
  const [isLoading, setIsLoading] = useState(false)

  const handleSubscription = async () => {
    try {
      setIsLoading(true)
      const response = await fetch('/api/checkout', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ annual, planType: 'PRO' }),
      })

      const data = await response.json().catch(() => null)

      if (!response.ok) {
        throw new Error(data?.error ?? 'Error al crear la suscripción')
      }

      if (!data?.initPoint) {
        throw new Error('No se recibió el enlace de pago')
      }

      window.location.href = data.initPoint as string
    } catch (error) {
      console.error('[SUBSCRIPTION_ERROR]', error)
      const message =
        error instanceof Error
          ? error.message
          : 'Error al procesar la suscripción'
      toast.error(message)
    } finally {
      setIsLoading(false)
    }
  }

  return (
    <Button
      aria-busy={isLoading}
      aria-label={label}
      variant={annual ? 'outline' : 'default'}
      className={className}
      disabled={isLoading}
      onClick={handleSubscription}
      type="button"
    >
      {isLoading ? (
        <Loader2 className="h-4 w-4 animate-spin" />
      ) : (
        <span>{label}</span>
      )}
    </Button>
  )
}
