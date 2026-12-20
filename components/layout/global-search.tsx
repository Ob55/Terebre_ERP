'use client'

import { useCallback, useEffect, useRef, useState } from 'react'
import { useRouter } from 'next/navigation'
import { Search } from 'lucide-react'

type Result = { kind: string; id: string; label: string; detail: string }

const HREF: Record<string, string> = {
  customer: '/customers/', quotation: '/quotations/', sales_order: '/sales-orders/',
  invoice: '/invoices/', delivery_note: '/delivery-notes/', receipt: '/receipts/',
  payment: '/payments/', purchase_order: '/purchase-orders/', supplier_invoice: '/supplier-invoices/',
  credit_note: '/credit-notes/', formulation_request: '/formulation-requests/',
  appointment: '/appointments/', complaint: '/complaints/', agent: '/agents/',
  expense: '/expenses/', product: '/products/', supplier: '/suppliers/',
  formula: '/formulas/', course: '/courses/', batch: '/batches/',
}

const KIND_LABEL: Record<string, string> = {
  customer: 'Customer', quotation: 'Quote', sales_order: 'Order',
  invoice: 'Invoice', delivery_note: 'DN', receipt: 'Receipt',
  payment: 'Payment', purchase_order: 'PO', supplier_invoice: 'Supp. inv.',
  credit_note: 'Credit note', formulation_request: 'Form. req.',
  appointment: 'Appt', complaint: 'Complaint', agent: 'Agent',
  expense: 'Expense', product: 'Product', supplier: 'Supplier',
  formula: 'Formula', course: 'Course', batch: 'Batch',
}

export function GlobalSearch() {
  const router = useRouter()
  const [query, setQuery] = useState('')
  const [results, setResults] = useState<Result[]>([])
  const [open, setOpen] = useState(false)
  const [selected, setSelected] = useState(0)
  const ref = useRef<HTMLDivElement>(null)
  const inputRef = useRef<HTMLInputElement>(null)
  const timer = useRef<ReturnType<typeof setTimeout>>(null)

  const search = useCallback((q: string) => {
    if (timer.current) clearTimeout(timer.current)
    if (q.length < 2) { setResults([]); return }
    timer.current = setTimeout(async () => {
      try {
        const res = await fetch(`/api/search?q=${encodeURIComponent(q)}`)
        if (res.ok) { const data = await res.json(); setResults(data); setSelected(0) }
      } catch { /* ignore */ }
    }, 250)
  }, [])

  useEffect(() => { search(query) }, [query, search])

  useEffect(() => {
    const handler = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false)
    }
    document.addEventListener('mousedown', handler)
    return () => document.removeEventListener('mousedown', handler)
  }, [])

  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key === 'k') { e.preventDefault(); inputRef.current?.focus(); setOpen(true) }
    }
    document.addEventListener('keydown', handler)
    return () => document.removeEventListener('keydown', handler)
  }, [])

  const go = (r: Result) => {
    const base = HREF[r.kind]
    if (base) { router.push(base + r.id); setOpen(false); setQuery('') }
  }

  const onKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'ArrowDown') { e.preventDefault(); setSelected((s) => Math.min(s + 1, results.length - 1)) }
    else if (e.key === 'ArrowUp') { e.preventDefault(); setSelected((s) => Math.max(s - 1, 0)) }
    else if (e.key === 'Enter' && results[selected]) { e.preventDefault(); go(results[selected]) }
    else if (e.key === 'Escape') { setOpen(false) }
  }

  return (
    <div ref={ref} className="relative hidden md:block">
      <div className="flex items-center gap-2 rounded-lg border bg-muted/40 px-3 py-1.5 text-sm text-muted-foreground">
        <Search className="size-4" />
        <input ref={inputRef} placeholder="Search (Ctrl+K)" className="w-48 bg-transparent outline-none placeholder:text-muted-foreground/60"
               value={query} onChange={(e) => { setQuery(e.target.value); setOpen(true) }}
               onFocus={() => setOpen(true)} onKeyDown={onKeyDown} />
      </div>
      {open && results.length > 0 && (
        <div className="absolute top-full left-0 z-50 mt-1 w-96 rounded-lg border bg-white shadow-lg">
          {results.map((r, i) => (
            <button key={`${r.kind}-${r.id}`} type="button"
                    className={`flex w-full items-center gap-3 px-3 py-2 text-left text-sm hover:bg-muted ${i === selected ? 'bg-muted' : ''}`}
                    onMouseEnter={() => setSelected(i)} onClick={() => go(r)}>
              <span className="shrink-0 rounded bg-primary/10 px-1.5 py-0.5 text-xs font-medium text-primary">{KIND_LABEL[r.kind] ?? r.kind}</span>
              <span className="font-medium truncate">{r.label}</span>
              <span className="ml-auto text-xs text-muted-foreground truncate">{r.detail}</span>
            </button>
          ))}
        </div>
      )}
    </div>
  )
}
