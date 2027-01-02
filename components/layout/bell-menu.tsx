'use client'

import { useState } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { Popover } from '@base-ui/react/popover'
import { Bell } from 'lucide-react'
import { markAllRead } from '@/app/(app)/notifications/actions'
import { NotificationRow, type Notification } from '@/components/notifications'

/** The bell: the newest notifications open under it, without leaving the page. */
export function BellMenu({ unread, latest, all }: { unread: number; latest: Notification[]; all: boolean }) {
  const router = useRouter()
  const [open, setOpen] = useState(false)
  return (
    <Popover.Root open={open} onOpenChange={(o) => { setOpen(o); if (o) router.refresh() }}>
      <Popover.Trigger aria-label={`Notifications (${unread} unread)`}
        className="relative grid size-11 place-items-center rounded-xl text-muted-foreground transition-colors hover:bg-muted hover:text-foreground aria-expanded:bg-muted aria-expanded:text-foreground">
        <Bell className="size-6" />
        {unread > 0 && <span className="absolute left-[22px] top-0 min-w-5 rounded-full bg-destructive px-1 text-center text-[11px] font-semibold leading-5 text-white ring-2 ring-card">{unread > 99 ? '99+' : unread}</span>}
      </Popover.Trigger>
      <Popover.Portal>
        <Popover.Positioner side="bottom" align="end" sideOffset={10} collisionPadding={12} className="isolate z-50">
          <Popover.Popup className="flex max-h-[min(36rem,var(--available-height))] w-[min(27rem,calc(100vw-1.5rem))] flex-col overflow-hidden rounded-2xl border bg-card text-card-foreground shadow-[0_18px_50px_-12px_rgba(14,31,20,0.35)] outline-none">
            <div className="flex min-h-16 items-center justify-between gap-4 bg-[#0E1F14] px-5 py-3 text-white">
              <div>
                <Popover.Title className="text-base font-semibold">Notifications</Popover.Title>
                <p className="text-sm text-white/70">{unread ? `${unread} unread` : 'You are up to date'}</p>
              </div>
              {unread > 0 && <form action={markAllRead}><button className="h-10 rounded-xl border border-white/25 px-3 text-sm font-medium hover:bg-white/10">Mark all read</button></form>}
            </div>
            <div className="min-h-0 flex-1 divide-y overflow-y-auto">
              {latest.length ? latest.map((n) => <NotificationRow key={n.id} n={n} />) : <p className="p-8 text-[15px] text-muted-foreground">Nothing yet. New payments, orders and requests show here.</p>}
            </div>
            {all && <Link href="/notifications" onClick={() => setOpen(false)} className="border-t px-5 py-3.5 text-center text-[15px] font-semibold text-[#3F7A22] hover:bg-muted">See all notifications</Link>}
          </Popover.Popup>
        </Popover.Positioner>
      </Popover.Portal>
    </Popover.Root>
  )
}
