'use client'

import { useMemo, useState } from 'react'
import Link from 'next/link'
import { ChevronRight, Download, Search } from 'lucide-react'
import { toCsv } from '@/components/data-table'
import { StatusBadge, statusLabel } from '@/components/status-badge'
import { money } from '@/lib/format'
import { cn } from '@/lib/utils'

export type PaymentRow = {
  id: string; day: string; time: string; received: string; code: string; payer: string; payerNote: string; phone: string
  via: string; bill_ref: string; customer: string; invoice: string; order: string; amount: number; status: string
}

const PAGE = 100
const COLUMNS = [
  ['code', 'Code / ref'], ['received', 'Received'], ['via', 'Paid by'], ['payer', 'Payer'], ['phone', 'Phone'], ['bill_ref', 'Account typed'],
  ['customer', 'Customer'], ['invoice', 'Invoice'], ['order', 'Order'], ['amount', 'Amount'], ['status', 'Status'],
].map(([key, header]) => ({ key, header, ...(key === 'status' && { kind: 'status' as const }) }))
const GRID = 'lg:grid lg:grid-cols-[minmax(0,1.5fr)_minmax(0,1fr)_minmax(0,1.3fr)_7rem_9rem_1.25rem] lg:items-center lg:gap-6'

export function PaymentsList({ rows, capped, filename, empty }: { rows: PaymentRow[]; capped: boolean; filename: string; empty: string }) {
  const [q, setQ] = useState('')
  const [limit, setLimit] = useState(PAGE)
  const found = useMemo(() => {
    const squash = (s: string) => s.toLowerCase().replace(/[\s,]+/g, '')
    const needle = squash(q)
    return needle ? rows.filter((r) => [r.code, r.payer, r.phone, r.bill_ref, r.customer, r.invoice, r.order, r.via, r.day, String(r.amount), money(r.amount), statusLabel(r.status)].some((v) => squash(v).includes(needle))) : rows
  }, [q, rows])
  const days = useMemo(() => {
    const out: { day: string; rows: PaymentRow[] }[] = []
    for (const r of found.slice(0, limit)) {
      if (out.at(-1)?.day === r.day) out.at(-1)!.rows.push(r)
      else out.push({ day: r.day, rows: [r] })
    }
    return out
  }, [found, limit])

  function exportCsv() {
    const a = document.createElement('a')
    a.href = URL.createObjectURL(new Blob([toCsv(COLUMNS, found)], { type: 'text/csv;charset=utf-8' }))
    a.download = `${filename}-${new Date().toISOString().slice(0, 10)}.csv`
    a.click()
    URL.revokeObjectURL(a.href)
  }

  return (
    <div>
      <div className="mb-4 flex flex-wrap items-center gap-3">
        <div className="relative w-full sm:max-w-sm">
          <Search className="pointer-events-none absolute left-3.5 top-1/2 size-5 -translate-y-1/2 text-muted-foreground" />
          <input type="search" value={q} onChange={(e) => { setQ(e.target.value); setLimit(PAGE) }} aria-label="Search payments" placeholder="Search name, code, phone or invoice"
            className="h-11 w-full rounded-xl border bg-background pl-11 pr-4 text-[15px] outline-none focus:border-[#4A8C2A] focus:ring-2 focus:ring-primary/40" />
        </div>
        <span className="text-sm text-muted-foreground">{found.length} {found.length === 1 ? 'payment' : 'payments'}{capped && ' (searching the latest 500)'}</span>
        <button type="button" onClick={exportCsv} disabled={!found.length} className="ml-auto inline-flex h-11 items-center gap-2 rounded-xl border px-4 text-[15px] font-medium transition-colors hover:bg-muted disabled:opacity-50"><Download className="size-4" /> CSV</button>
      </div>

      {!found.length ? <p className="rounded-2xl border p-8 text-[15px] text-muted-foreground">{q ? 'No payment matches your search.' : empty}</p> : (
        <div className="overflow-hidden rounded-2xl border bg-card">
          <div aria-hidden className={cn(GRID, 'hidden border-b px-6 py-3.5 text-sm font-medium text-muted-foreground')}>
            <span>Payer</span><span>Code</span><span>For</span><span>Status</span><span className="text-right">Amount</span><span />
          </div>
          {days.map((d) => (
            <section key={d.day}>
              <h2 className="border-b bg-muted/60 px-4 py-2 font-sans text-sm font-medium text-muted-foreground md:px-6">{d.day}</h2>
              <ul className="divide-y border-b last:border-b-0">
                {d.rows.map((r) => (
                  <li key={r.id}>
                    <Link href={`/payments/${r.id}`} prefetch={false} className={cn(GRID, 'group grid grid-cols-[minmax(0,1fr)_auto] gap-x-4 gap-y-2 px-4 py-4 text-[15px] transition-colors hover:bg-accent/50 focus-visible:bg-accent/50 focus-visible:outline-none md:px-6')}>
                      <span className="min-w-0">
                        <span className={cn('block truncate font-semibold', !r.payer && 'font-normal text-muted-foreground')}>{r.payer || 'Name not known'}</span>
                        <span className="block truncate text-sm text-muted-foreground">{[r.phone, r.payerNote].filter(Boolean).join(', ') || r.via}</span>
                      </span>
                      <span className="order-3 min-w-0 lg:order-none">
                        <span className="block truncate font-mono text-sm font-medium">{r.code}</span>
                        <span className="block text-sm text-muted-foreground">{r.time}, {r.via}</span>
                      </span>
                      <span className="order-5 col-span-2 min-w-0 lg:order-none lg:col-span-1">
                        {r.invoice ? <><span className="block truncate font-medium">{r.invoice}{r.order && <span className="font-normal text-muted-foreground"> / {r.order}</span>}</span>
                          <span className="block truncate text-sm text-muted-foreground">{r.customer}</span></>
                          : <span className="block truncate text-muted-foreground">{r.bill_ref ? `Typed: ${r.bill_ref}` : r.customer || 'No account number'}</span>}
                      </span>
                      <span className="order-4 justify-self-end lg:order-none lg:justify-self-start"><StatusBadge status={r.status} className="px-2.5 py-1 text-[13px]" /></span>
                      <span className={cn('order-2 text-right text-base font-semibold tabular-nums lg:order-none', r.status === 'void' && 'text-muted-foreground line-through')}>{money(r.amount)}</span>
                      <ChevronRight className="hidden size-5 text-muted-foreground transition-transform group-hover:translate-x-0.5 motion-reduce:transition-none lg:block" />
                    </Link>
                  </li>
                ))}
              </ul>
            </section>
          ))}
          {found.length > limit && <button type="button" onClick={() => setLimit((l) => l + PAGE * 2)} className="h-12 w-full border-t text-[15px] font-medium hover:bg-muted">Show more ({found.length - limit} not shown)</button>}
        </div>
      )}
    </div>
  )
}
