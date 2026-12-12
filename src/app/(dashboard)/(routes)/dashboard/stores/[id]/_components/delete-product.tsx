import { useState } from 'react'
import { Button } from '@/components/ui/button'
export default function DeleteProduct({
  onDelete,
  disabled,
}: {
  onDelete: () => void
  disabled: boolean
}) {
  const [confirm, setConfirm] = useState(false)
  return (
    <Button
      disabled={disabled}
      onClick={() => (confirm ? onDelete() : setConfirm(true))}
      type="button"
      variant={confirm ? 'destructive' : 'ghost'}
    >
      {confirm ? 'Confirmar eliminación definitiva' : 'Eliminar producto'}
    </Button>
  )
}
