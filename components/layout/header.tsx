import Link from 'next/link'
import { Bell, LogOut } from 'lucide-react'
import { ROLE_LABEL, type Profile } from '@/lib/types'

export function Header({ profile, unread }: { profile: Profile; unread: number }) {
  return (
    <header className="flex h-16 shrink-0 items-center justify-end gap-4 border-b bg-white px-6">
      <Link href="/notifications" className="relative rounded-md p-2 hover:bg-muted" aria-label={`Notifications (${unread} unread)`}>
        <Bell className="size-5" />
        {unread > 0 && (
          <span className="absolute -right-0.5 -top-0.5 min-w-4 h-4 rounded-full bg-primary px-1 text-[10px] font-semibold leading-4 text-primary-foreground text-center">
            {unread > 99 ? '99+' : unread}
          </span>
        )}
      </Link>
      <div className="text-right leading-tight">
        <p className="text-sm font-medium">{profile.full_name || profile.email}</p>
        <p className="text-xs text-muted-foreground">{ROLE_LABEL[profile.role]}</p>
      </div>
      <form action="/auth/signout" method="post">
        <button className="rounded-md p-2 hover:bg-muted" aria-label="Sign out" title="Sign out">
          <LogOut className="size-5" />
        </button>
      </form>
    </header>
  )
}
