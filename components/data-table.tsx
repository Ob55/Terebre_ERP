'use client'

import { useMemo, useState } from 'react'
import { useRouter } from 'next/navigation'
import Link from 'next/link'
import { Download, Search } from 'lucide-react'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { Input } from '@/components/ui/input'
import { Button } from '@/components/ui/button'
import { StatusBadge, statusLabel } from '@/components/status-badge'
import { money, date } from '@/lib/format'
import { cn } from '@/lib/utils'

export type Column = { key: string; header: string; kind?: 'text' | 'money' | 'date' | 'status' | 'number' }
export type Row = Record<string, string | number | boolean | null> & { _href?: string | null }

const numeric = (k?: Column['kind']) => k === 'money' || k === 'number'
// Rows drawn at once; search and CSV export always cover every row.
const PAGE = 100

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

// Client-side search and CSV export over rows prepared by a server component.
// rowAction: optional buttons at the end of each row (only from a client component, as it is a function).
export function DataTable({ columns, rows, filename, searchPlaceholder = 'Search…', empty = 'Nothing here yet.', rowAction }: {
  columns: Column[]; rows: Row[]; filename: string; searchPlaceholder?: string; empty?: string; rowAction?: (r: Row) => React.ReactNode
}) {
  const router = useRouter()
  const [q, setQ] = useState('')
  const [limit, setLimit] = useState(PAGE)
  const filtered = useMemo(() => {
    const needle = q.trim().toLowerCase().replace(/\s+/g, '')
    if (!needle) return rows
    // Match both the stored value and what is on screen ("part_paid" and "Part paid", ISO date and "17 Dec 2026").
    const norm = (s: string) => s.toLowerCase().replace(/\s+/g, '')
    return rows.filter((r) =>
      columns.some((c) => {
        const v = r[c.key]
        if (v === null || v === undefined) return false
        const shown = c.kind === 'status' ? statusLabel(String(v)) : display(v, c.kind)
        return norm(String(v)).includes(needle) || norm(shown).includes(needle)
      })
    )
  }, [q, rows, columns])

  function exportCsv() {
    const blob = new Blob([toCsv(columns, filtered)], { type: 'text/csv;charset=utf-8' })
    const a = document.createElement('a')
    a.href = URL.createObjectURL(blob)
    a.download = `${filename}-${new Date().toISOString().slice(0, 10)}.csv`
    a.click()
    URL.revokeObjectURL(a.href)
  }

  return (
    <div className="rounded-2xl bg-card neu-raised">
      <div className="flex items-center gap-2 border-b p-4">
        <div className="relative flex-1 max-w-sm">
          <Search className="absolute left-2.5 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
          <Input value={q} onChange={(e) => { setQ(e.target.value); setLimit(PAGE) }} placeholder={searchPlaceholder} className="pl-8" aria-label="Search" />
        </div>
        <span className="text-sm text-muted-foreground">{filtered.length} of {rows.length}</span>
        <Button variant="outline" size="sm" className="ml-auto" onClick={exportCsv} disabled={!filtered.length}>
          <Download /> CSV
        </Button>
      </div>
      <Table>
        <TableHeader>
          <TableRow>
            {columns.map((c) => <TableHead key={c.key} className={cn(numeric(c.kind) && 'text-right')}>{c.header}</TableHead>)}
            {rowAction && <TableHead className="w-0"><span className="sr-only">Actions</span></TableHead>}
          </TableRow>
        </TableHeader>
        <TableBody>
          {filtered.length === 0 && (
            <TableRow><TableCell colSpan={columns.length + (rowAction ? 1 : 0)} className="py-8 text-center text-muted-foreground">{empty}</TableCell></TableRow>
          )}
          {filtered.slice(0, limit).map((r, i) => (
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
                  <TableCell key={c.key} className={cn(numeric(c.kind) && 'text-right tabular-nums', ci === 0 && 'font-medium')}>
                    {ci === 0 && r._href ? <Link href={r._href} prefetch={false} className="hover:underline">{content}</Link> : content}
                  </TableCell>
                )
              })}
              {rowAction && <TableCell className="whitespace-nowrap text-right">{rowAction(r)}</TableCell>}
            </TableRow>
          ))}
        </TableBody>
      </Table>
      {filtered.length > limit && (
        <div className="border-t p-3 text-center">
          <Button variant="ghost" size="sm" onClick={() => setLimit((l) => l + PAGE * 2)}>
            Show more ({filtered.length - limit} not shown)
          </Button>
        </div>
      )}
    </div>
  )
}
