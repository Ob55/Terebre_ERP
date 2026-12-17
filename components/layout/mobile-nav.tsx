'use client'

import { useState } from 'react'
import { Menu } from 'lucide-react'
import { Sheet, SheetContent, SheetTitle, SheetTrigger } from '@/components/ui/sheet'
import { BrandLogo, NavLinks } from '@/components/layout/sidebar'
import type { NavGroup } from '@/lib/nav'

export function MobileNav({ groups }: { groups: NavGroup[] }) {
  const [open, setOpen] = useState(false)
  return (
    <Sheet open={open} onOpenChange={setOpen}>
      <SheetTrigger
        className="-ml-2 grid size-10 place-items-center rounded-lg text-foreground hover:bg-muted md:hidden"
        aria-label="Open menu"
      >
        <Menu className="size-5" />
      </SheetTrigger>
      <SheetContent side="left" className="w-72 max-w-[85vw] gap-0 border-none bg-sidebar p-0 text-white">
        <SheetTitle className="sr-only">Menu</SheetTitle>
        <div className="flex h-16 items-center px-5">
          <BrandLogo />
        </div>
        <div className="flex-1 overflow-y-auto px-3 pb-8 pt-2">
          <NavLinks groups={groups} onNavigate={() => setOpen(false)} />
        </div>
      </SheetContent>
    </Sheet>
  )
}
