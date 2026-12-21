'use client'

import { useState, useCallback } from 'react'
import Image from 'next/image'
import Link from 'next/link'
import { usePathname, useRouter } from 'next/navigation'
import {
  Banknote, BarChart3, Bell, Bike, BookOpen, Calendar, CalendarCheck, CalendarClock,
  ChevronDown, ClipboardList, CreditCard, Crown, Database, Factory, FileCheck, FileInput, FileText,
  FlaskConical, FlaskRound, Gift, GraduationCap, HandCoins, HeartPulse, LayoutDashboard,
  Layers, Leaf, MapPin, Megaphone, MessageCircle, MessageSquareWarning, Microscope,
  Package, PackageCheck, Receipt, ReceiptText, RefreshCcw, ScrollText, Settings,
  Share2, ShoppingCart, Star, Tag, Target, TrendingUp, Trophy, Truck, UserCheck,
  UserCog, Users, Wallet, Warehouse, Zap,
  type LucideIcon,
} from 'lucide-react'
import { cn } from '@/lib/utils'
import type { NavGroup } from '@/lib/nav'
import logo from '@/public/brand/logo.png'

const ICONS: Record<string, LucideIcon> = {
  Banknote, BarChart3, Bell, Bike, BookOpen, Calendar, CalendarCheck, CalendarClock,
  ChevronDown, ClipboardList, CreditCard, Crown, Database, Factory, FileCheck, FileInput, FileText,
  FlaskConical, FlaskRound, Gift, GraduationCap, HandCoins, HeartPulse, LayoutDashboard,
  Layers, Leaf, MapPin, Megaphone, MessageCircle, MessageSquareWarning, Microscope,
  Package, PackageCheck, Receipt, ReceiptText, RefreshCcw, ScrollText, Settings,
  Share2, ShoppingCart, Star, Tag, Target, TrendingUp, Trophy, Truck, UserCheck,
  UserCog, Users, Wallet, Warehouse, Zap,
}

export function BrandLogo({ className }: { className?: string }) {
  return (
    <Link href="/dashboard" aria-label="Terebra Agri Services, dashboard" className={cn('block', className)}>
      <Image src={logo} alt="Terebra Agri Services" priority className="h-8 w-auto" />
    </Link>
  )
}

function CollapsibleGroup({ group, defaultOpen }: { group: NavGroup; defaultOpen: boolean }) {
  const [open, setOpen] = useState(defaultOpen)
  const pathname = usePathname()
  const router = useRouter()

  const items = group.items.filter((i) => i.ready)
  if (!items.length) return null

  if (!group.label) {
    return (
      <div>
        <ul className="space-y-0.5">
          {items.map((item) => {
            const Icon = ICONS[item.icon] ?? LayoutDashboard
            const active = pathname === item.href || pathname.startsWith(item.href + '/')
            return (
              <li key={item.href}>
                <NavLink item={item} Icon={Icon} active={active} router={router} />
              </li>
            )
          })}
        </ul>
      </div>
    )
  }

  const hasActive = items.some((i) => pathname === i.href || pathname.startsWith(i.href + '/'))

  return (
    <div>
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        className="flex w-full items-center justify-between px-3 pb-1.5 pt-0.5"
      >
        <span className={cn(
          'text-[11px] font-semibold uppercase tracking-[0.12em]',
          hasActive ? 'text-foreground/70' : 'text-foreground/40'
        )}>
          {group.label}
        </span>
        <ChevronDown className={cn(
          'size-3.5 text-foreground/30 transition-transform duration-200',
          !open && '-rotate-90'
        )} />
      </button>
      <div className={cn(
        'grid transition-[grid-template-rows] duration-200',
        open ? 'grid-rows-[1fr]' : 'grid-rows-[0fr]'
      )}>
        <ul className="space-y-0.5 overflow-hidden">
          {items.map((item) => {
            const Icon = ICONS[item.icon] ?? LayoutDashboard
            const active = pathname === item.href || pathname.startsWith(item.href + '/')
            return (
              <li key={item.href}>
                <NavLink item={item} Icon={Icon} active={active} router={router} />
              </li>
            )
          })}
        </ul>
      </div>
    </div>
  )
}

function NavLink({ item, Icon, active, router, onNavigate }: {
  item: { name: string; href: string }
  Icon: LucideIcon
  active: boolean
  router: ReturnType<typeof useRouter>
  onNavigate?: () => void
}) {
  return (
    <Link
      href={item.href}
      onMouseEnter={() => router.prefetch(item.href)}
      onFocus={() => router.prefetch(item.href)}
      onTouchStart={() => router.prefetch(item.href)}
      onClick={onNavigate}
      aria-current={active ? 'page' : undefined}
      className={cn(
        'group flex items-center gap-3 rounded-xl px-3 py-2 text-[14px] font-medium transition-colors',
        active
          ? 'bg-foreground text-white shadow-sm'
          : 'text-foreground/70 hover:bg-background hover:text-foreground'
      )}
    >
      <Icon className={cn('size-[17px] shrink-0', active ? 'text-primary' : 'text-foreground/45 group-hover:text-foreground')} />
      {item.name}
    </Link>
  )
}

export function NavLinks({ groups, onNavigate }: { groups: NavGroup[]; onNavigate?: () => void }) {
  const pathname = usePathname()
  const router = useRouter()
  return (
    <nav aria-label="Main" className="space-y-4">
      {groups.map((g, gi) => {
        const items = g.items.filter((i) => i.ready)
        if (!items.length) return null
        const hasActive = items.some((i) => pathname === i.href || pathname.startsWith(i.href + '/'))
        return (
          <CollapsibleGroup key={g.label ?? gi} group={g} defaultOpen={!g.label || hasActive} />
        )
      })}
    </nav>
  )
}

export function Sidebar({ groups }: { groups: NavGroup[] }) {
  return (
    <aside className="hidden w-64 shrink-0 flex-col rounded-2xl bg-white shadow-sm ring-1 ring-black/[0.04] md:flex">
      <div className="flex h-[72px] items-center px-6">
        <BrandLogo />
      </div>
      <div className="flex-1 overflow-y-auto px-3 pb-6 pt-1 [scrollbar-width:thin]">
        <NavLinks groups={groups} />
      </div>
      <p className="border-t px-6 py-4 text-xs text-muted-foreground">Terebra ERP · Nairobi</p>
    </aside>
  )
}
