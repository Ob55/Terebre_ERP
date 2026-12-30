import Image from 'next/image'
import Link from 'next/link'
import { Bell, LogOut } from 'lucide-react'
import { ROLE_LABEL, type Profile } from '@/lib/types'
import type { NavGroup } from '@/lib/nav'
import { MobileNav } from '@/components/layout/mobile-nav'
import { GlobalSearch } from '@/components/layout/global-search'
import mark from '@/public/brand/mark.png'

export function initials(name: string) {
  const parts = name.trim().split(/\s+/).filter(Boolean)
  return ((parts[0]?.[0] ?? '') + (parts.length > 1 ? parts[parts.length - 1][0] : '')).toUpperCase() || '?'
}

export function Header({ profile, unread, groups }: { profile: Profile; unread: number; groups: NavGroup[] }) {
  // Search and notifications are about sales and stock, so patients and the doctor do not get them.
  const office = profile.role !== 'customer' && profile.role !== 'care'
  const home = profile.role === 'customer' ? '/portal' : '/dashboard'
  const name = profile.full_name || profile.email || "User"
  return (
    <header className="z-30 flex h-16 shrink-0 items-center gap-3 border-b bg-card px-4 md:h-[72px] md:rounded-3xl md:border-0 md:px-6 md:neu-raised">
      <MobileNav groups={groups} home={home} />
      <Link href={home} className="md:hidden" aria-label="Home">
        <Image src={mark} alt="" className="size-7" />
      </Link>
      {office && <GlobalSearch />}
      <div className="flex-1" />
      {office && <Link
        href="/notifications"
        className="relative grid size-10 place-items-center rounded-xl text-muted-foreground transition-shadow hover:text-foreground hover:neu-raised-sm active:neu-pressed"
        aria-label={`Notifications (${unread} unread)`}
      >
        <Bell className="size-5" />
        {unread > 0 && (
          <span className="absolute right-1.5 top-1.5 h-4 min-w-4 rounded-full bg-primary px-1 text-center text-[10px] font-semibold leading-4 text-primary-foreground ring-2 ring-card">
            {unread > 99 ? '99+' : unread}
          </span>
        )}
      </Link>}
      <div className="flex items-center gap-3 border-l pl-3">
        <span className="grid size-9 place-items-center rounded-full bg-sidebar text-xs font-semibold text-primary" aria-hidden>
          {initials(name)}
        </span>
        <div className="hidden leading-tight sm:block">
          <p className="max-w-[12rem] truncate text-sm font-medium">{name}</p>
          <p className="text-xs text-muted-foreground">{ROLE_LABEL[profile.role]}</p>
        </div>
      </div>
      <form action="/auth/signout" method="post">
        <button
          className="grid size-10 place-items-center rounded-xl text-muted-foreground transition-shadow hover:text-foreground hover:neu-raised-sm active:neu-pressed"
          aria-label="Sign out"
          title="Sign out"
        >
          <LogOut className="size-5" />
        </button>
      </form>
    </header>
  )
}
