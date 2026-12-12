'use client'

import { Menu } from 'lucide-react'
import { useState } from 'react'
import {
  Sheet,
  SheetContent,
  SheetTitle,
  SheetTrigger,
} from '@/components/ui/sheet'
import { MainNav } from './main-nav'

export function MobileNav() {
  const [open, setOpen] = useState(false)
  return (
    <Sheet onOpenChange={setOpen} open={open}>
      <SheetTrigger
        aria-label="Abrir navegación"
        className="flex size-11 items-center justify-center md:hidden"
      >
        <Menu aria-hidden size={22} />
      </SheetTrigger>
      <SheetContent aria-describedby={undefined} side="right">
        <SheetTitle className="mb-6 font-display">Carta Online</SheetTitle>
        {/** Menu links close the sheet before navigating to in-page anchors. */}
        <MainNav onNavigate={() => setOpen(false)} />
      </SheetContent>
    </Sheet>
  )
}
