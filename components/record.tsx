import Link from 'next/link'
import { ArrowLeft } from 'lucide-react'
import { StatusBadge } from '@/components/status-badge'
import { date, dateTime } from '@/lib/format'
import { cn } from '@/lib/utils'

// The look of Payments, shared by every section: dark header or totals bar, line tabs, and panels with a side column.

export const recordLink = 'font-semibold text-[#3F7A22] underline-offset-4 hover:underline'

export function BackLink({ href, children }: { href: string; children: React.ReactNode }) {
  return <Link href={href} className="inline-flex min-h-10 items-center gap-1.5 text-[15px] font-medium text-muted-foreground hover:text-foreground"><ArrowLeft className="size-4" /> {children}</Link>
}

/** Top of a record: what it is, who it is for, and the figure that matters. `children` are its buttons. */
export function RecordHero({ back, label, title, status, meta = [], amount, amountLabel, struck, children }: {
  back: { href: string; label: string }; label: string; title: React.ReactNode; status?: string; meta?: (string | null | undefined | false)[]
  amount?: React.ReactNode; amountLabel?: string; struck?: boolean; children?: React.ReactNode
}) {
  return (
    <div className="space-y-2">
      <BackLink href={back.href}>{back.label}</BackLink>
      <header className="rounded-2xl bg-[#0E1F14] p-6 text-white md:p-8">
        <div className="flex flex-wrap items-end justify-between gap-x-10 gap-y-6">
          <div className="min-w-0">
            <p className="text-[15px] text-white/70">{label}</p>
            <h1 className="mt-1 break-words text-2xl font-semibold tracking-tight md:text-4xl">{title}</h1>
            <p className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-2 text-[15px] text-white/80">{status && <StatusBadge status={status} className="px-2.5 py-1 text-[13px]" />}{meta.filter(Boolean).join(', ')}</p>
          </div>
          {amount !== undefined && (
            <div className="md:text-right">
              {amountLabel && <p className="text-[15px] text-white/70">{amountLabel}</p>}
              <p className={cn('text-3xl font-semibold tabular-nums tracking-tight md:text-5xl', struck && 'line-through opacity-60')}>{amount}</p>
            </div>
          )}
        </div>
        {children && <div className="mt-6 flex flex-wrap items-center gap-3 border-t border-white/15 pt-5 [&>*]:shadow-none">{children}</div>}
      </header>
    </div>
  )
}

/** Totals across the top of a list. */
export function StatBar({ items }: { items: { label: string; value: React.ReactNode; note?: React.ReactNode }[] }) {
  return (
    <dl className={cn('mb-7 grid grid-cols-2 gap-px overflow-hidden rounded-2xl bg-[#2C3D32]', items.length === 3 ? 'lg:grid-cols-3' : items.length === 6 ? 'md:grid-cols-3 2xl:grid-cols-6' : 'xl:grid-cols-4')}>
      {items.map((t, i) => (
        <div key={t.label} className={cn('bg-[#0E1F14] px-4 py-5 text-white md:px-6 md:py-6', items.length === 3 && i === 2 && 'col-span-2 lg:col-span-1')}>
          <dt className="text-sm text-white/70">{t.label}</dt>
          <dd className="mt-2 break-words text-[17px] font-semibold tabular-nums tracking-tight sm:text-xl md:text-[28px] md:leading-tight">{t.value}{t.note && <span className="mt-1 block text-sm font-normal tracking-normal text-white/70">{t.note}</span>}</dd>
        </div>
      ))}
    </dl>
  )
}

/** Tabs that are links. `count` shows a red number for work that waits. */
export function TabNav({ label, tabs, current }: { label: string; tabs: { key: string; label: string; href: string; count?: number }[]; current: string }) {
  return (
    <nav aria-label={label} className="mb-5 flex gap-6 overflow-x-auto border-b [scrollbar-width:none]">
      {tabs.map((t) => (
        <Link key={t.key} href={t.href} aria-current={current === t.key ? 'page' : undefined} className={cn('-mb-px inline-flex min-h-11 items-center gap-2 whitespace-nowrap border-b-2 text-[15px] transition-colors', current === t.key ? 'border-[#4A8C2A] font-semibold' : 'border-transparent text-muted-foreground hover:text-foreground')}>
          {t.label}{t.count ? <span className="rounded-full bg-destructive px-2 py-0.5 text-xs font-medium text-white">{t.count}</span> : null}
        </Link>
      ))}
    </nav>
  )
}

/** Main column and side column, filling the page. On a phone the side column follows. */
export function Split({ children, aside }: { children: React.ReactNode; aside: React.ReactNode }) {
  return (
    <div className="grid items-start gap-6 xl:grid-cols-[minmax(0,1fr)_minmax(320px,400px)]">
      <div className="min-w-0 space-y-6">{children}</div>
      <aside className="min-w-0 space-y-6">{aside}</aside>
    </div>
  )
}

export function Panel({ title, action, children, className }: { title?: string; action?: React.ReactNode; children: React.ReactNode; className?: string }) {
  return (
    <section className={cn('rounded-2xl border bg-card p-5 text-[15px] md:p-7', className)}>
      {title && <div className="mb-5 flex flex-wrap items-center justify-between gap-3"><h2 className="text-xl font-semibold tracking-tight">{title}</h2>{action}</div>}
      {children}
    </section>
  )
}

/** Label and value pairs. Empty values are left out. */
export function Facts({ items, wide }: { items: [string, React.ReactNode][]; wide?: boolean }) {
  return (
    <dl className={cn('grid gap-x-10 gap-y-5', wide && 'sm:grid-cols-2 2xl:grid-cols-3')}>
      {items.filter(([, v]) => v !== null && v !== undefined && v !== '' && v !== false).map(([k, v]) => (
        <div key={k} className={cn('min-w-0', wide && typeof v === 'string' && v.length > 60 && 'max-w-[75ch] sm:col-span-full')}><dt className="text-sm text-muted-foreground">{k}</dt><dd className="mt-0.5 break-words font-medium">{v}</dd></div>
      ))}
    </dl>
  )
}

export function Notice({ tone = 'ok', children }: { tone?: 'ok' | 'bad' | 'warn'; children: React.ReactNode }) {
  return <div role={tone === 'ok' ? 'status' : 'alert'} className={cn('space-y-1 rounded-xl p-4 text-[15px]', tone === 'ok' ? 'bg-accent' : tone === 'bad' ? 'border border-destructive/40 bg-destructive/5' : 'border border-amber-300 bg-amber-50')}>{children}</div>
}

/** What happened to a record, oldest first. Leave out steps that have no time. */
export function Timeline({ steps }: { steps: (false | null | undefined | '' | { at: string | null; title: string; by?: string | null })[] }) {
  const done = steps.filter((s): s is { at: string; title: string; by?: string | null } => !!s && !!s.at).sort((a, b) => Date.parse(a.at) - Date.parse(b.at))
  return (
    <ol>
      {done.map((s, n) => (
        <li key={n} className="relative pb-6 pl-7 last:pb-0 before:absolute before:left-0 before:top-1.5 before:size-3 before:rounded-full before:bg-[#4A8C2A] after:absolute after:bottom-0 after:left-[5.5px] after:top-5 after:w-px after:bg-border last:after:hidden">
          <p className="font-medium">{s.title}</p>
          <p className="break-words text-sm text-muted-foreground">{[s.at.length > 10 ? dateTime(s.at) : date(s.at), s.by].filter(Boolean).join(', ')}</p>
        </li>
      ))}
    </ol>
  )
}

/** Totals under a table of items: label left, amount right. `bold` marks the sum. */
export function Sums({ rows }: { rows: (false | null | { label: string; value: React.ReactNode; bold?: boolean })[] }) {
  return (
    <dl className="ml-auto mt-4 max-w-sm space-y-1.5">
      {rows.map((r) => r && <div key={r.label} className={cn('flex justify-between gap-4', r.bold ? 'border-t pt-2 font-semibold' : 'text-muted-foreground')}><dt>{r.label}</dt><dd className="tabular-nums text-foreground">{r.value}</dd></div>)}
    </dl>
  )
}

/** The customer of a record, for the side column. */
export function CustomerPanel({ id, name, lines }: { id: string; name: string; lines: (string | null | undefined)[] }) {
  return (
    <Panel title="Customer">
      <p><Link href={`/customers/${id}`} className={recordLink}>{name}</Link></p>
      {lines.filter(Boolean).map((l) => <p key={l} className="break-words text-muted-foreground">{l}</p>)}
    </Panel>
  )
}

export const HistoryLink = ({ table, id }: { table: string; id: string }) => (
  <Link href={`/audit?table=${table}&record=${id}`} className="inline-flex min-h-10 items-center text-[15px] text-muted-foreground underline underline-offset-4">See every change to this record</Link>
)
