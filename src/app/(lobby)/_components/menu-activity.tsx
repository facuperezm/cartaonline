'use client'

import { useEffect } from 'react'
import { recordMenuActivity } from '@/lib/actions/activity'

export function MenuActivity({ storeId }: { storeId: string }) {
  useEffect(() => {
    function track(event: 'views' | 'orders') {
      recordMenuActivity(storeId, event).catch(() => {
        /* Never block the menu on analytics. */
      })
    }
    function onClick(event: MouseEvent) {
      if (
        event.target instanceof Element &&
        event.target.closest('a[data-order]')
      ) {
        track('orders')
      }
    }
    const timeout = setTimeout(() => track('views'), 800)
    document.addEventListener('click', onClick)
    return () => {
      clearTimeout(timeout)
      document.removeEventListener('click', onClick)
    }
  }, [storeId])
  return null
}
