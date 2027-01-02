'use client'

import { useMemo, useState } from 'react'
import { useRouter } from 'next/navigation'
import Link from 'next/link'
import { Download, Search } from 'lucide-react'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { usePaged } from '@/components/pager'
import { StatusBadge, statusLabel } from '@/components/status-badge'
import { money, date } from '@/lib/format'
import { cn } from '@/lib/utils'

export type Column = { key: string; header: string; kind?: 'text' | 'money' | 'date' | 'status' | 'number' }
export type Row = Record<string, string | number | boolean | null> & { _href?: string | null }

const numeric = (k?: Column['kind']) => k === 'money' || k === 'number'

function display(v: Row[string], kind: Column['kind']) {
  if (v === null || v === undefined || v === '') return ''
  if (kind === 'money') return money(v as number)
  if (kind === 'date') return date(String(v))
  if (kind === 'number') return Number(v).toLocaleString('en-KE')
  return String(v)
}

export function toCsv(columns: Column[], rows: Row[]) {
  const cell = (v: unknown) => {
    const s = v === null || v === undefined ? '' : String(v)
    return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s
  }
  const lines = [columns.map((c) => cell(c.header)).join(',')]
  for (const r of rows) {
    lines.push(columns.map((c) => cell(c.kind === 'status' && r[c.key] ? statusLabel(String(r[c.key])) : r[c.key])).join(','))
  }
  return lines.join('\n')
}

export const squash = (s: string) => s.toLowerCase().replace(/[\s,]+/g, '')

/** True if any column holds `needle` (already squashed), as stored or as shown: "part_paid" and "Part paid", ISO date and "17 Dec 2026". */
export const matches = (r: Row, columns: Column[], needle: string) => columns.some((c) => {
  const v = r[c.key]
  if (v === null || v === undefined) return false
  return squash(String(v)).includes(needle) || squash(c.kind === 'status' ? statusLabel(String(v)) : display(v, c.kind)).includes(needle)
})

export function downloadCsv(filename: string, columns: Column[], rows: Row[]) {
  const a = document.createElement('a')
  a.href = URL.createObjectURL(new Blob([toCsv(columns, rows)], { type: 'text/csv;charset=utf-8' }))
  a.download = `${filename}-${new Date().toISOString().slice(0, 10)}.csv`
  a.click()
  URL.revokeObjectURL(a.href)
}

// Client-side search and CSV export over every row prepared by a server component; 40 rows are shown at a time.
// rowAction: optional buttons at the end of each row (only from a client component, as it is a function).
export function DataTable({ columns, rows, filename, searchPlaceholder = 'Search…', empty = 'Nothing here yet.', rowAction, pageParam }: {
  columns: Column[]; rows: Row[]; filename: string; searchPlaceholder?: string; empty?: string; rowAction?: (r: Row) => React.ReactNode
  pageParam?: string   // only when one page has two tables
}) {
  const router = useRouter()
  const [q, setQ] = useState('')
  const filtered = useMemo(() => {
    const needle = squash(q)
    return needle ? rows.filter((r) => matches(r, columns, needle)) : rows
  }, [q, rows, columns])
  const { list, go, shown, pager } = usePaged(filtered, pageParam)

  return (
    <div ref={list} className="scroll-mt-4">
      <div className="mb-4 flex flex-wrap items-center gap-3">
        <div className="relative w-full sm:max-w-sm">
          <Search className="pointer-events-none absolute left-3.5 top-1/2 size-5 -translate-y-1/2 text-muted-foreground" />
          <input type="search" value={q} onChange={(e) => { setQ(e.target.value); go(1, false) }} placeholder={searchPlaceholder} aria-label="Search"
            className="h-11 w-full rounded-xl border bg-background pl-11 pr-4 text-[15px] outline-none focus:border-[#4A8C2A] focus:ring-2 focus:ring-primary/40" />
        </div>
        <span className="text-sm text-muted-foreground">{filtered.length === rows.length ? rows.length : `${filtered.length} of ${rows.length}`}</span>
        <button type="button" onClick={() => downloadCsv(filename, columns, filtered)} disabled={!filtered.length} className="ml-auto inline-flex h-11 items-center gap-2 rounded-xl border px-4 text-[15px] font-medium transition-colors hover:bg-muted disabled:opacity-50"><Download className="size-4" /> CSV</button>
      </div>
      <div className="overflow-hidden rounded-2xl border bg-card">
      <Table className="2xl:[&_td]:px-3 [&_td]:px-2 2xl:[&_th]:px-3 [&_th]:px-2 [&_td:first-child]:pl-4 [&_td:last-child]:pr-4 [&_th:first-child]:pl-4 [&_th:last-child]:pr-4 [&_th]:h-12 md:[&_td:first-child]:pl-6 md:[&_td:last-child]:pr-6 md:[&_th:first-child]:pl-6 md:[&_th:last-child]:pr-6">
        <TableHeader>
          <TableRow>
            {columns.map((c) => <TableHead key={c.key} className={cn(numeric(c.kind) && 'text-right')}>{c.header}</TableHead>)}
            {rowAction && <TableHead className="right-0 w-0 bg-card md:sticky"><span className="sr-only">Actions</span></TableHead>}
          </TableRow>
        </TableHeader>
        <TableBody>
          {filtered.length === 0 && (
            <TableRow><TableCell colSpan={columns.length + (rowAction ? 1 : 0)} className="py-8 text-muted-foreground">{q ? 'Nothing matches your search.' : empty}</TableCell></TableRow>
          )}
          {shown.map((r, i) => (
            <TableRow key={String(r.id ?? i)}
              className={r._href ? 'cursor-pointer' : undefined}
              // Prefetch on hover (not on scroll: a long table would fire a request per row).
              onMouseEnter={r._href ? () => router.prefetch(r._href!) : undefined}
              // Clicks inside a popup opened from the row (rendered in a portal) bubble here too: ignore them.
              onClick={r._href ? (e) => {
                const t = e.target as HTMLElement
                if (e.currentTarget.contains(t) && !t.closest('a,button')) router.push(r._href!)
              } : undefined}>
              {columns.map((c, ci) => {
                const content = c.kind === 'status' && r[c.key] ? <StatusBadge status={String(r[c.key])} /> : display(r[c.key], c.kind)
                return (
                  <TableCell key={c.key} className={cn(numeric(c.kind) && 'text-right tabular-nums', ci === 0 && 'font-medium', ci > 0 && typeof content === 'string' && content.length > 24 && 'min-w-44 whitespace-normal')}>
                    {ci === 0 && r._href ? <Link href={r._href} prefetch={false} className="hover:underline">{content}</Link> : content}
                  </TableCell>
                )
              })}
              {rowAction && <TableCell className="right-0 whitespace-nowrap bg-card text-right md:sticky">{rowAction(r)}</TableCell>}
            </TableRow>
          ))}
        </TableBody>
      </Table>
      {pager}
      </div>
    </div>
  )
}
