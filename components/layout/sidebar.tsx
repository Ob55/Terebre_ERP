'use client'

import { useState } from 'react'
import Image from 'next/image'
import Link from 'next/link'
import ignisLogo from '@/public/brand/ignis-logo.png'
import { usePathname } from 'next/navigation'
import {
  Apple, Banknote, BarChart3, Bell, Bike, BookOpen, Calendar, CalendarCheck, CalendarClock,
  ChevronDown, ClipboardList, CreditCard, Crown, Database, Factory, FileCheck, FileInput, FileText,
  FlaskConical, FlaskRound, Gift, GraduationCap, HandCoins, HeartPulse, LayoutDashboard,
  Layers, Leaf, MapPin, Megaphone, MessageCircle, MessageSquareWarning, Microscope,
  Package, PackageCheck, Receipt, ReceiptText, RefreshCcw, ScrollText, Settings,
  Share2, ShoppingCart, Star, Tag, Target, TrendingUp, Trophy, Truck, UserCheck,
  UserCog, Users, Wallet, Warehouse, Zap,
  type LucideIcon,
} from 'lucide-react'
import { cn } from '@/lib/utils'
import type { NavGroup, NavItem } from '@/lib/nav'
import logo from '@/public/brand/logo.png'

const ICONS: Record<string, LucideIcon> = {
  Apple, Banknote, BarChart3, Bell, Bike, BookOpen, Calendar, CalendarCheck, CalendarClock,
  ChevronDown, ClipboardList, CreditCard, Crown, Database, Factory, FileCheck, FileInput, FileText,
  FlaskConical, FlaskRound, Gift, GraduationCap, HandCoins, HeartPulse, LayoutDashboard,
  Layers, Leaf, MapPin, Megaphone, MessageCircle, MessageSquareWarning, Microscope,
  Package, PackageCheck, Receipt, ReceiptText, RefreshCcw, ScrollText, Settings,
  Share2, ShoppingCart, Star, Tag, Target, TrendingUp, Trophy, Truck, UserCheck,
  UserCog, Users, Wallet, Warehouse, Zap,
}

const isActive = (item: NavItem, pathname: string) => pathname === item.href || (!item.exact && pathname.startsWith(item.href + '/'))

export function BrandLogo({ className, home = '/dashboard' }: { className?: string; home?: string }) {
  return (
    <Link href={home} aria-label="Terebra Agri Services, home" className={cn('block', className)}>
      <Image src={logo} alt="Terebra Agri Services" priority className="h-8 w-auto" />
    </Link>
  )
}

function CollapsibleGroup({ group, defaultOpen, onNavigate }: { group: NavGroup; defaultOpen: boolean; onNavigate?: () => void }) {
  const [open, setOpen] = useState(defaultOpen)
  const pathname = usePathname()

  const items = group.items.filter((i) => i.ready)
  if (!items.length) return null

  if (!group.label) {
    return (
      <div>
        <ul className="space-y-0.5">
          {items.map((item) => {
            const Icon = ICONS[item.icon] ?? LayoutDashboard
            const active = isActive(item, pathname)
            return (
              <li key={item.href}>
                <NavLink item={item} Icon={Icon} active={active} onNavigate={onNavigate} />
              </li>
            )
          })}
        </ul>
      </div>
    )
  }

  const hasActive = items.some((i) => isActive(i, pathname))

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
            const active = isActive(item, pathname)
            return (
              <li key={item.href}>
                <NavLink item={item} Icon={Icon} active={active} onNavigate={onNavigate} />
              </li>
            )
          })}
        </ul>
      </div>
    </div>
  )
}

function NavLink({ item, Icon, active, onNavigate }: {
  item: { name: string; href: string }
  Icon: LucideIcon
  active: boolean
  onNavigate?: () => void
}) {
  return (
    <Link
      href={item.href}
      prefetch={true}
      onClick={onNavigate}
      aria-current={active ? 'page' : undefined}
      className={cn(
        'group flex items-center gap-3 rounded-xl px-3 py-2 text-[14px] font-medium transition-colors',
        active
          ? 'bg-background text-foreground neu-pressed'
          : 'text-foreground/70 hover:text-foreground hover:neu-raised-sm'
      )}
    >
      <Icon className={cn('size-[17px] shrink-0', active ? 'text-primary' : 'text-foreground/45 group-hover:text-foreground')} />
      {item.name}
    </Link>
  )
}

export function NavLinks({ groups, onNavigate }: { groups: NavGroup[]; onNavigate?: () => void }) {
  const pathname = usePathname()
  return (
    <nav aria-label="Main" className="space-y-4">
      {groups.map((g, gi) => {
        const items = g.items.filter((i) => i.ready)
        if (!items.length) return null
        const hasActive = items.some((i) => isActive(i, pathname))
        return (
          <CollapsibleGroup key={g.label ?? gi} group={g} defaultOpen={!g.label || hasActive || groups.length <= 4} onNavigate={onNavigate} />
        )
      })}
    </nav>
  )
}

export function Sidebar({ groups, home }: { groups: NavGroup[]; home?: string }) {
  return (
    <aside className="hidden w-64 shrink-0 flex-col rounded-3xl bg-card neu-raised md:flex">
      <div className="flex h-[72px] items-center px-6">
        <BrandLogo home={home} />
      </div>
      <div className="flex-1 overflow-y-auto px-3 pb-6 pt-1 [scrollbar-width:thin]">
        <NavLinks groups={groups} />
      </div>
      <div className="px-6 py-4">
        <div className="flex items-center gap-2">
          <span className="text-xs text-muted-foreground">Powered by</span>
          <Image src={ignisLogo} alt="Ignis Innovation" className="h-6 w-auto rounded" />
        </div>
        <a href="/privacy" target="_blank" className="mt-1.5 block text-[11px] text-muted-foreground/60 hover:text-muted-foreground hover:underline underline-offset-4">Privacy Policy</a>
      </div>
    </aside>
  )
}
