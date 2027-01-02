'use client'

import { useMemo, useState } from 'react'
import Link from 'next/link'
import { ChevronRight, Download, Search } from 'lucide-react'
import { downloadCsv, matches, squash, type Column, type Row } from '@/components/data-table'
import { usePaged } from '@/components/pager'
import { StatusBadge } from '@/components/status-badge'
import { cn } from '@/lib/utils'

/** One line of the list. `data` is what search looks through and what the CSV holds. */
export type RecordRow = {
  id: string; href: string; day: string; title: string; titleNote?: string; code: string; codeNote?: string
  about: string; aboutNote?: string; status: string; statusNote?: string; amount: string; amountNote?: string; struck?: boolean; data: Row
}

const GRID = 'lg:grid lg:grid-cols-[minmax(0,1.5fr)_minmax(0,1fr)_minmax(0,1.3fr)_8rem_9rem_1.25rem] lg:items-center lg:gap-6'

/** A list grouped by day, 40 on a page: Payments, Sales orders and Invoices. */
export function RecordList({ rows, heads, columns, noun, filename, searchPlaceholder, empty, limit }: {
  rows: RecordRow[]; heads: [string, string, string, string, string]; columns: Column[]; noun: [string, string]; filename: string; searchPlaceholder: string; empty: string
  limit?: number   // the most rows the page loads; said on screen once it is reached
}) {
  const [q, setQ] = useState('')
  const found = useMemo(() => {
    const needle = squash(q)
    return needle ? rows.filter((r) => squash(r.day).includes(needle) || matches(r.data, columns, needle)) : rows
  }, [q, rows, columns])
  const { list, go, shown, pager } = usePaged(found)
  const days: { day: string; rows: RecordRow[] }[] = []
  for (const r of shown) {
    if (days.at(-1)?.day === r.day) days.at(-1)!.rows.push(r)
    else days.push({ day: r.day, rows: [r] })
  }

  return (
    <div ref={list} className="scroll-mt-4">
      <div className="mb-4 flex flex-wrap items-center gap-3">
        <div className="relative w-full sm:max-w-sm">
          <Search className="pointer-events-none absolute left-3.5 top-1/2 size-5 -translate-y-1/2 text-muted-foreground" />
          <input type="search" value={q} onChange={(e) => { setQ(e.target.value); go(1, false) }} aria-label={`Search ${noun[1]}`} placeholder={searchPlaceholder}
            className="h-11 w-full rounded-xl border bg-background pl-11 pr-4 text-[15px] outline-none focus:border-[#4A8C2A] focus:ring-2 focus:ring-primary/40" />
        </div>
        <span className="text-sm text-muted-foreground">{found.length} {noun[found.length === 1 ? 0 : 1]}{limit && rows.length >= limit ? ` (searching the newest ${limit.toLocaleString('en-KE')})` : ''}</span>
        <button type="button" onClick={() => downloadCsv(filename, columns, found.map((r) => r.data))} disabled={!found.length} className="ml-auto inline-flex h-11 items-center gap-2 rounded-xl border px-4 text-[15px] font-medium transition-colors hover:bg-muted disabled:opacity-50"><Download className="size-4" /> CSV</button>
      </div>

      {!found.length ? <p className="rounded-2xl border p-8 text-[15px] text-muted-foreground">{q ? `No ${noun[0]} matches your search.` : empty}</p> : (
        <div className="overflow-hidden rounded-2xl border bg-card">
          <div aria-hidden className={cn(GRID, 'hidden border-b px-6 py-3.5 text-sm font-medium text-muted-foreground')}>
            {heads.map((h, i) => <span key={h} className={i === 4 ? 'text-right' : undefined}>{h}</span>)}<span />
          </div>
          {days.map((d) => (
            <section key={d.day}>
              <h2 className="border-b bg-muted/60 px-4 py-2 font-sans text-sm font-medium text-muted-foreground md:px-6">{d.day}</h2>
              <ul className="divide-y border-b">
                {d.rows.map((r) => (
                  <li key={r.id}>
                    <Link href={r.href} prefetch={false} className={cn(GRID, 'group grid grid-cols-[minmax(0,1fr)_auto] gap-x-4 gap-y-2 px-4 py-4 text-[15px] transition-colors hover:bg-accent/50 focus-visible:bg-accent/50 focus-visible:outline-none md:px-6')}>
                      <span className="min-w-0">
                        <span className={cn('block truncate font-semibold', !r.title && 'font-normal text-muted-foreground')}>{r.title || 'Name not known'}</span>
                        {r.titleNote && <span className="block truncate text-sm text-muted-foreground">{r.titleNote}</span>}
                      </span>
                      <span className="order-3 min-w-0 lg:order-none">
                        <span className="block truncate font-mono text-sm font-medium">{r.code}</span>
                        {r.codeNote && <span className="block text-sm text-muted-foreground">{r.codeNote}</span>}
                      </span>
                      <span className="order-5 col-span-2 min-w-0 lg:order-none lg:col-span-1">
                        <span className={cn('block truncate', r.aboutNote ? 'font-medium' : 'text-muted-foreground')}>{r.about}</span>
                        {r.aboutNote && <span className="block truncate text-sm text-muted-foreground">{r.aboutNote}</span>}
                      </span>
                      <span className="order-4 justify-self-end text-right lg:order-none lg:justify-self-start lg:text-left">
                        <StatusBadge status={r.status} className="px-2.5 py-1 text-[13px]" />
                        {r.statusNote && <span className="mt-1 block text-sm text-muted-foreground">{r.statusNote}</span>}
                      </span>
                      <span className="order-2 text-right lg:order-none">
                        <span className={cn('block text-base font-semibold tabular-nums', r.struck && 'text-muted-foreground line-through')}>{r.amount}</span>
                        {r.amountNote && <span className="block text-sm tabular-nums text-muted-foreground">{r.amountNote}</span>}
                      </span>
                      <ChevronRight className="hidden size-5 text-muted-foreground transition-transform group-hover:translate-x-0.5 motion-reduce:transition-none lg:block" />
                    </Link>
                  </li>
                ))}
              </ul>
            </section>
          ))}
          {pager}
        </div>
      )}
    </div>
  )
}
