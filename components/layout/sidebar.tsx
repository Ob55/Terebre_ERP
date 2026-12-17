'use client'

import Image from 'next/image'
import Link from 'next/link'
import { usePathname, useRouter } from 'next/navigation'
import {
  BarChart3, ClipboardList, Factory, FileInput, FileText, FlaskConical, LayoutDashboard, Package,
  PackageCheck, Receipt, ScrollText, Settings, ShoppingCart, UserCog, Users, Wallet, Warehouse,
  type LucideIcon,
} from 'lucide-react'
import { cn } from '@/lib/utils'
import type { NavGroup } from '@/lib/nav'
import logoWhite from '@/public/brand/logo-white.png'

const ICONS: Record<string, LucideIcon> = {
  BarChart3, ClipboardList, Factory, FileInput, FileText, FlaskConical, LayoutDashboard, Package,
  PackageCheck, Receipt, ScrollText, Settings, ShoppingCart, UserCog, Users, Wallet, Warehouse,
}

export function BrandLogo({ className }: { className?: string }) {
  return (
    <Link href="/dashboard" aria-label="Terebra Agri Services, dashboard" className={cn('block', className)}>
      <Image src={logoWhite} alt="Terebra Agri Services" priority className="h-8 w-auto" />
    </Link>
  )
}

/** The navigation list, shared by the desktop sidebar and the mobile drawer. */
export function NavLinks({ groups, onNavigate }: { groups: NavGroup[]; onNavigate?: () => void }) {
  const pathname = usePathname()
  const router = useRouter()
  return (
    <nav aria-label="Main" className="space-y-6">
      {groups.map((g, gi) => (
        <div key={g.label ?? gi}>
          {g.label && (
            <p className="px-3 pb-2 text-[11px] font-semibold uppercase tracking-[0.12em] text-white/35">{g.label}</p>
          )}
          <ul className="space-y-0.5">
            {g.items.filter((i) => i.ready).map((item) => {
              const Icon = ICONS[item.icon] ?? LayoutDashboard
              const active = pathname === item.href || pathname.startsWith(item.href + '/')
              return (
                <li key={item.href}>
                  <Link
                    href={item.href}
                    // Start loading the page's data on hover/touch (~200 ms before the click lands).
                    onMouseEnter={() => router.prefetch(item.href)}
                    onFocus={() => router.prefetch(item.href)}
                    onTouchStart={() => router.prefetch(item.href)}
                    onClick={onNavigate}
                    aria-current={active ? 'page' : undefined}
                    className={cn(
                      'group relative flex items-center gap-3 rounded-lg px-3 py-2 text-sm transition-colors',
                      active
                        ? 'bg-white/[0.08] font-medium text-white'
                        : 'text-white/65 hover:bg-white/[0.05] hover:text-white'
                    )}
                  >
                    <span
                      aria-hidden
                      className={cn(
                        'absolute left-0 top-1/2 h-5 w-[3px] -translate-y-1/2 rounded-r-full bg-primary transition-opacity',
                        active ? 'opacity-100' : 'opacity-0'
                      )}
                    />
                    <Icon className={cn('size-[18px] shrink-0', active ? 'text-primary' : 'text-white/45 group-hover:text-white/80')} />
                    {item.name}
                  </Link>
                </li>
              )
            })}
          </ul>
        </div>
      ))}
    </nav>
  )
}

export function Sidebar({ groups }: { groups: NavGroup[] }) {
  return (
    <aside className="hidden w-64 shrink-0 flex-col bg-sidebar md:flex">
      <div className="flex h-16 items-center px-5">
        <BrandLogo />
      </div>
      <div className="flex-1 overflow-y-auto px-3 pb-6 pt-2 [scrollbar-width:thin]">
        <NavLinks groups={groups} />
      </div>
      <p className="border-t border-white/[0.06] px-5 py-4 text-[11px] text-white/30">Terebra ERP · Nairobi</p>
    </aside>
  )
}
