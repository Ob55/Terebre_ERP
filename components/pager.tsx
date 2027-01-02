'use client'

import { Children, useRef, useState } from 'react'
import Link from 'next/link'
import { useSearchParams } from 'next/navigation'
import { ChevronLeft, ChevronRight } from 'lucide-react'
import { PAGE_SIZE } from '@/lib/paging'
import { cn } from '@/lib/utils'

// 1 … 4 5 6 … 12
function numbers(page: number, pages: number) {
  const keep = [...new Set([1, page - 1, page, page + 1, pages])].filter((n) => n >= 1 && n <= pages).sort((a, b) => a - b)
  return keep.flatMap((n, i) => (i && n - keep[i - 1] > 1 ? [0, n] : [n]))
}

/** Page buttons under a list. Give `onPage`, or `hrefBase` (ends in "page=") when the server does the paging. */
export function Pager({ page, total, onPage, hrefBase }: { page: number; total: number; onPage?: (n: number) => void; hrefBase?: string }) {
  const pages = Math.ceil(total / PAGE_SIZE)
  if (pages < 2) return null
  const box = 'inline-flex h-10 min-w-10 items-center justify-center gap-1 rounded-xl px-3 text-[15px] font-medium tabular-nums transition-colors'
  const item = (n: number, body: React.ReactNode, name: string, off = false) => {
    const on = n === page && !off && name.startsWith('Page')
    const cls = cn(box, on ? 'bg-[#0E1F14] text-white' : 'hover:bg-muted')
    if (off) return <span key={name} aria-hidden className={cn(box, 'text-muted-foreground/50')}>{body}</span>
    if (hrefBase) return <Link key={name} href={`${hrefBase}${n}`} aria-label={name} aria-current={on ? 'page' : undefined} className={cls}>{body}</Link>
    return <button key={name} type="button" onClick={() => onPage?.(n)} aria-label={name} aria-current={on ? 'page' : undefined} className={cls}>{body}</button>
  }
  return (
    <nav aria-label="Pages" className="flex flex-wrap items-center justify-between gap-3 px-4 py-3 md:px-6">
      <p className="text-sm tabular-nums text-muted-foreground">{(page - 1) * PAGE_SIZE + 1} to {Math.min(page * PAGE_SIZE, total)} of {total}</p>
      <div className="flex flex-wrap items-center gap-1">
        {item(page - 1, <><ChevronLeft className="size-4" /> <span className="hidden sm:inline">Previous</span></>, 'Previous page', page <= 1)}
        {numbers(page, pages).map((n, i) => (n ? item(n, n, `Page ${n}`) : <span key={`gap${i}`} aria-hidden className="px-1 text-muted-foreground">…</span>))}
        {item(page + 1, <><span className="hidden sm:inline">Next</span> <ChevronRight className="size-4" /></>, 'Next page', page >= pages)}
      </div>
    </nav>
  )
}

/** The rows of one page. The page number lives in the address, so Back from a record returns to the same page. */
export function usePaged<T>(rows: T[], param = 'page') {
  const at = Number(useSearchParams().get(param)) || 1
  const list = useRef<HTMLDivElement>(null)
  const page = Math.min(Math.max(1, Math.floor(at)), Math.max(1, Math.ceil(rows.length / PAGE_SIZE)))
  const go = (n: number, scroll = true) => {
    const url = new URL(window.location.href)
    if (n > 1) url.searchParams.set(param, String(n)); else url.searchParams.delete(param)
    window.history.replaceState(null, '', url)
    if (scroll) list.current?.scrollIntoView({ block: 'start' })
  }
  return { list, go, shown: rows.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE), pager: <Pager page={page} total={rows.length} onPage={go} /> }
}

/** A table body that shows 40 rows at a time. For read-only tables: a hidden row loses what was typed in it. */
export function PagedBody({ children, className }: { children: React.ReactNode; className?: string }) {
  const [at, setAt] = useState(1)
  const rows = Children.toArray(children), page = Math.min(at, Math.max(1, Math.ceil(rows.length / PAGE_SIZE)))
  return (
    <tbody className={cn('[&_tr:last-child]:border-0', className)}>
      {rows.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE)}
      {rows.length > PAGE_SIZE && <tr><td colSpan={99} className="border-t p-0"><Pager page={page} total={rows.length} onPage={setAt} /></td></tr>}
    </tbody>
  )
}
