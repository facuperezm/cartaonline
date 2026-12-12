import { useTransition } from 'react'
import { toast } from 'sonner'
import { mutateMenu } from '@/lib/actions/product'

export function useMenuChange(storeId: string) {
  const [pending, start] = useTransition()
  function save(
    operation: Parameters<typeof mutateMenu>[1],
    done?: () => void,
  ) {
    start(async () => {
      try {
        const error = await mutateMenu(storeId, operation)
        if (error) {
          toast.error(error)
          return
        }
        toast.success('Carta actualizada')
        done?.()
      } catch {
        toast.error('No se pudo confirmar el cambio. Revisá tu conexión.')
      }
    })
  }
  return { save, pending }
}
