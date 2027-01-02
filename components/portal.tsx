// Shared pieces of the patient portal: every page is a large heading, then a main area with a side panel on wide screens.
import Link from 'next/link'
import { Download } from 'lucide-react'
import { cn } from '@/lib/utils'
import { PagedBody } from '@/components/pager'

export const panel = 'rounded-2xl border bg-card p-5 md:p-7'
export const field = 'h-12 w-full rounded-xl border bg-background px-4 text-base outline-none focus:border-[#4A8C2A] focus:ring-2 focus:ring-primary/40'
export const primaryBtn = 'inline-flex h-12 items-center justify-center gap-2 rounded-xl bg-primary px-6 text-base font-semibold text-primary-foreground transition-colors hover:bg-[#83C957] disabled:opacity-50'
export const darkBtn = 'inline-flex h-12 items-center justify-center gap-2 rounded-xl bg-sidebar px-6 text-base font-medium text-white transition-colors hover:bg-sidebar/85 disabled:opacity-50'
export const quietBtn = 'inline-flex h-12 items-center justify-center gap-2 rounded-xl border bg-card px-6 text-base font-medium transition-colors hover:bg-muted'
export const textLink = 'font-medium text-[#3F7A22] underline-offset-4 hover:underline'

export function PortalHead({ title, children, actions }: { title: string; children?: React.ReactNode; actions?: React.ReactNode }) {
  return (
    <header className="mb-7 flex flex-wrap items-end justify-between gap-x-8 gap-y-4 md:mb-9">
      <div className="min-w-0 max-w-full">
        <h1 className="text-3xl font-semibold leading-tight tracking-tight text-balance break-words md:text-[40px]">{title}</h1>
        {children && <p className="mt-2 max-w-[65ch] text-base text-muted-foreground">{children}</p>}
      </div>
      {actions && <div className="flex flex-wrap gap-3">{actions}</div>}
    </header>
  )
}

/** Main area on the left, side panel on the right; one column below xl. */
export const Split = ({ children, className }: { children: React.ReactNode; className?: string }) => (
  <div className={cn('grid items-start gap-6 xl:grid-cols-[minmax(0,1fr)_minmax(320px,400px)]', className)}>{children}</div>
)

export const PanelTitle = ({ children, action }: { children: React.ReactNode; action?: React.ReactNode }) => (
  <div className="mb-5 flex items-baseline justify-between gap-4">
    <h2 className="text-xl font-semibold tracking-tight">{children}</h2>
    {action}
  </div>
)

/** Measurements side by side in one band. */
export function Measures({ items }: { items: { label: string; value: string | null; unit?: string; note?: string; addHref?: string }[] }) {
  return (
    <dl className="grid grid-cols-2 gap-px overflow-hidden rounded-2xl bg-white/15 xl:grid-cols-4">
      {items.map((m) => (
        <div key={m.label} className="bg-[#0E1F14] px-5 py-5 text-white md:px-7 md:py-7">
          <dt className="text-sm text-white/70">{m.label}</dt>
          <dd className="mt-2">
            {m.value !== null
              ? <span className="text-3xl font-semibold tabular-nums tracking-tight md:text-[44px] md:leading-none">{m.value}{m.unit && <span className="ml-1.5 text-base font-normal text-white/70">{m.unit}</span>}</span>
              : m.addHref ? <Link href={m.addHref} className="inline-flex min-h-10 items-center text-base font-medium text-primary underline-offset-4 hover:underline">Add yours</Link>
              : <span className="inline-flex min-h-10 items-center text-base text-white/70">Not set yet</span>}
            {m.note && <span className="mt-2 block text-sm text-white/70">{m.note}</span>}
          </dd>
        </div>
      ))}
    </dl>
  )
}

export function Pill({ tone, children }: { tone: 'good' | 'wait' | 'bad'; children: React.ReactNode }) {
  return <span className={cn('inline-block whitespace-nowrap rounded-full px-2 py-1 text-xs md:px-3 md:text-sm font-medium first-letter:uppercase',
    tone === 'good' ? 'bg-accent text-[#2F5D1F]' : tone === 'bad' ? 'bg-red-50 text-red-800' : 'bg-amber-50 text-amber-900')}>{children}</span>
}

type Col = { header: string; right?: boolean; wide?: boolean; widest?: boolean }
/** A list of documents. `wide` columns show from sm up; the first cell carries the date on phones. */
export function DocTable({ cols, rows, pdf }: { cols: Col[]; rows: { id: string; cells: React.ReactNode[]; sub: string }[]; pdf: (id: string) => string }) {
  return (
    <div className="overflow-x-auto rounded-2xl border bg-card">
      <table className="w-full text-sm md:text-base">
        <thead>
          <tr className="border-b text-left text-sm text-muted-foreground">
            {cols.map((c) => <th key={c.header} className={cn('whitespace-nowrap px-1.5 py-4 font-medium first:pl-4 md:px-4 md:first:pl-7', c.right && 'text-right', c.wide && 'hidden sm:table-cell', c.widest && 'hidden 2xl:table-cell')}>{c.header}</th>)}
            <th className="py-4 pl-1.5 pr-4 md:pr-7"><span className="sr-only">PDF</span></th>
          </tr>
        </thead>
        <PagedBody className="divide-y">
          {rows.map((r) => (
            <tr key={r.id} className="transition-colors hover:bg-muted/50">
              {r.cells.map((cell, i) => (
                <td key={i} className={cn('whitespace-nowrap px-1.5 py-4 tabular-nums first:pl-4 first:font-semibold md:px-4 md:py-5 md:first:pl-7', cols[i].right && 'text-right', cols[i].wide && 'hidden sm:table-cell', cols[i].widest && 'hidden 2xl:table-cell')}>
                  {cell}{i === 0 && <span className="block text-sm font-normal text-muted-foreground sm:hidden">{r.sub}</span>}
                </td>
              ))}
              <td className="py-3 pl-1.5 pr-4 text-right md:pr-7">
                <Link href={pdf(r.id)} target="_blank" aria-label={`Download ${typeof r.cells[0] === 'string' ? r.cells[0] : 'PDF'}`} className={cn('inline-flex min-h-11 items-center gap-2', textLink)}>
                  <Download className="size-5" /><span className="hidden 2xl:inline">Download</span>
                </Link>
              </td>
            </tr>
          ))}
        </PagedBody>
      </table>
    </div>
  )
}

export const Empty = ({ title, children, action }: { title: string; children: React.ReactNode; action?: React.ReactNode }) => (
  <div className={cn(panel, 'md:p-10')}>
    <h2 className="text-2xl font-semibold tracking-tight">{title}</h2>
    <p className="mt-2 max-w-[60ch] text-base text-muted-foreground">{children}</p>
    {action && <div className="mt-6">{action}</div>}
  </div>
)

export const HelpPanel = () => (
  <section className={panel}>
    <h2 className="text-xl font-semibold tracking-tight">Need help?</h2>
    <dl className="mt-4 space-y-3 text-base">
      <div><dt className="text-sm text-muted-foreground">Call us</dt><dd><a href="tel:+254726535597" className="font-semibold hover:underline">+254 726 535597</a></dd></div>
      <div><dt className="text-sm text-muted-foreground">Email</dt><dd><a href="mailto:accounts@terebra.africa" className="break-words font-semibold hover:underline">accounts@terebra.africa</a></dd></div>
    </dl>
  </section>
)
