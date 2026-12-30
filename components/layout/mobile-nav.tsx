'use client'

import { useState } from 'react'
import { Menu } from 'lucide-react'
import { Sheet, SheetContent, SheetTitle, SheetTrigger } from '@/components/ui/sheet'
import { BrandLogo, NavLinks } from '@/components/layout/sidebar'
import type { NavGroup } from '@/lib/nav'

export function MobileNav({ groups, home }: { groups: NavGroup[]; home?: string }) {
  const [open, setOpen] = useState(false)
  return (
    <Sheet open={open} onOpenChange={setOpen}>
      <SheetTrigger
        className="-ml-2 grid size-10 place-items-center rounded-lg text-foreground hover:bg-muted md:hidden"
        aria-label="Open menu"
      >
        <Menu className="size-5" />
      </SheetTrigger>
      <SheetContent side="left" className="w-72 max-w-[85vw] gap-0 border-none bg-card p-0">
        <SheetTitle className="sr-only">Menu</SheetTitle>
        <div className="flex h-[72px] items-center px-6">
          <BrandLogo home={home} />
        </div>
        <div className="flex-1 overflow-y-auto px-3 pb-8 pt-2">
          <NavLinks groups={groups} onNavigate={() => setOpen(false)} />
        </div>
      </SheetContent>
    </Sheet>
  )
}
