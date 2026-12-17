'use client'

import Link from 'next/link'
import { usePathname, useRouter } from 'next/navigation'
import {
  BarChart3, ClipboardList, Factory, FileInput, FileText, FlaskConical, LayoutDashboard, Package,
  PackageCheck, Receipt, ScrollText, Settings, ShoppingCart, UserCog, Users, Wallet, Warehouse,
  type LucideIcon,
} from 'lucide-react'
import { cn } from '@/lib/utils'
import type { NavGroup } from '@/lib/nav'

const ICONS: Record<string, LucideIcon> = {
  BarChart3, ClipboardList, Factory, FileInput, FileText, FlaskConical, LayoutDashboard, Package,
  PackageCheck, Receipt, ScrollText, Settings, ShoppingCart, UserCog, Users, Wallet, Warehouse,
}

export function Sidebar({ groups }: { groups: NavGroup[] }) {
  const pathname = usePathname()
  const router = useRouter()
  return (
    <aside className="hidden md:flex w-60 shrink-0 flex-col bg-sidebar text-white/80">
      <div className="flex h-16 items-center gap-2 px-5 border-b border-white/10">
        <span className="size-7 rounded-md bg-primary text-primary-foreground grid place-items-center font-bold">T</span>
        <span className="font-semibold text-white tracking-tight">Terebra ERP</span>
      </div>
      <nav className="flex-1 overflow-y-auto px-3 py-4 space-y-5">
        {groups.map((g, gi) => (
          <div key={g.label ?? gi}>
            {g.label && (
              <p className="px-2 pb-1.5 text-[11px] font-medium uppercase tracking-wider text-white/40">{g.label}</p>
            )}
            <ul className="space-y-0.5">
              {g.items.map((item) => {
                const Icon = ICONS[item.icon] ?? LayoutDashboard
                const active = pathname === item.href || pathname.startsWith(item.href + '/')
                if (!item.ready) {
                  return (
                    <li key={item.href}>
                      <span
                        title="Coming in a later milestone"
                        className="flex items-center gap-2.5 rounded-md px-2 py-1.5 text-sm text-white/30 cursor-not-allowed"
                      >
                        <Icon className="size-4" />
                        {item.name}
                        <span className="ml-auto text-[10px] uppercase tracking-wide">soon</span>
                      </span>
                    </li>
                  )
                }
                return (
                  <li key={item.href}>
                    <Link
                      href={item.href}
                      // Start loading the page's data on hover/touch (~200 ms before the click lands).
                      onMouseEnter={() => router.prefetch(item.href)}
                      onFocus={() => router.prefetch(item.href)}
                      onTouchStart={() => router.prefetch(item.href)}
                      className={cn(
                        'flex items-center gap-2.5 rounded-md px-2 py-1.5 text-sm transition-colors',
                        active ? 'bg-primary text-primary-foreground font-medium' : 'hover:bg-white/10 hover:text-white'
                      )}
                    >
                      <Icon className="size-4" />
                      {item.name}
                    </Link>
                  </li>
                )
              })}
            </ul>
          </div>
        ))}
      </nav>
    </aside>
  )
}
