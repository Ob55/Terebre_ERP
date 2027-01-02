import { AlertTriangle, Bell, CalendarClock, FlaskConical, Globe, Package, Phone, Receipt, ShoppingBag, Wallet, type LucideIcon } from 'lucide-react'
import { dateTime } from '@/lib/format'
import { cn } from '@/lib/utils'

export type Notification = { id: string; title: string; body: string | null; link: string | null; read_at: string | null; created_at: string }

// Notifications carry no type, so the section comes from the wording of the title.
const KINDS: [RegExp, string, LucideIcon, string][] = [
  [/warning sign/i, 'Health warning', AlertTriangle, 'bg-red-100 text-red-700'],
  [/unmatched|m-pesa code/i, 'Payment to check', Wallet, 'bg-amber-100 text-amber-800'],
  [/appointment/i, 'Appointment', CalendarClock, 'bg-sky-100 text-sky-800'],
  [/online order/i, 'Website order', ShoppingBag, 'bg-green-100 text-green-800'],
  [/waiting for a/i, 'Call back', Phone, 'bg-sky-100 text-sky-800'],
  [/formula/i, 'Formula', FlaskConical, 'bg-violet-100 text-violet-800'],
  [/enquiry/i, 'Website enquiry', Globe, 'bg-sky-100 text-sky-800'],
  [/supplier invoice/i, 'Supplier invoice', Receipt, 'bg-slate-100 text-slate-700'],
  [/^po /i, 'Purchase order', Package, 'bg-slate-100 text-slate-700'],
]
const kindOf = (title: string) => KINDS.find(([re]) => re.test(title)) ?? [null, 'Update', Bell, 'bg-slate-100 text-slate-700'] as const

function ago(at: string) {
  const min = Math.floor((Date.now() - Date.parse(at)) / 60_000)
  return min < 1 ? 'Just now' : min < 60 ? `${min} min ago` : min < 1440 ? `${Math.floor(min / 60)} h ago` : min < 2880 ? 'Yesterday' : min < 10_080 ? `${Math.floor(min / 1440)} days ago` : dateTime(at)
}

/** One notification. It opens what it is about and is then marked read. `wide` is the full page, without it the bell. */
export function NotificationRow({ n, wide }: { n: Notification; wide?: boolean }) {
  const [, kind, Icon, tone] = kindOf(n.title)
  return (
    // A plain link: the address marks it read and redirects, and the full load brings a fresh count.
    <a href={`/notifications/${n.id}`} className={cn('flex gap-4 px-4 py-4 text-[15px] transition-colors hover:bg-accent/50 focus-visible:bg-accent/50 focus-visible:outline-none', wide && 'md:items-center md:px-6', !n.read_at && 'bg-accent/40')}>
      <span className={cn('grid size-10 shrink-0 place-items-center rounded-full', tone)}><Icon className="size-5" aria-hidden /></span>
      <span className={cn('min-w-0 flex-1', wide && 'md:grid md:grid-cols-[minmax(0,1fr)_11rem_8rem] md:items-center md:gap-6')}>
        <span className="block min-w-0">
          <span className={cn('block break-words', n.read_at ? 'font-medium' : 'font-semibold')}>{n.title}</span>
          {n.body && <span className={cn('mt-0.5 block break-words text-sm text-muted-foreground', !wide && 'line-clamp-2')}>{n.body}</span>}
        </span>
        <span className={cn('mt-1 text-sm text-muted-foreground', wide ? 'inline md:mt-0 md:block' : 'inline')}>{kind}</span>
        <span className={cn('text-sm text-muted-foreground before:content-["_·_"]', wide && 'md:text-right md:before:content-none')} title={dateTime(n.created_at)} suppressHydrationWarning>{ago(n.created_at)}</span>
      </span>
      <span className={cn('mt-1.5 size-2.5 shrink-0 rounded-full', n.read_at ? 'bg-transparent' : 'bg-[#4A8C2A]', wide && 'md:mt-0')}>{!n.read_at && <span className="sr-only">Unread</span>}</span>
    </a>
  )
}
