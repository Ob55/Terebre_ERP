import Link from 'next/link'
import { ArrowRight } from 'lucide-react'
import { money, date } from '@/lib/format'

type LinkedRecord = {
  kind: string
  id: string
  label: string
  detail?: string
  date?: string
  amount?: number | string
  status?: string
}

const HREF: Record<string, string> = {
  quotation: '/quotations/', sales_order: '/sales-orders/', invoice: '/invoices/',
  delivery_note: '/delivery-notes/', receipt: '/receipts/', payment: '/payments/',
  purchase_order: '/purchase-orders/', credit_note: '/credit-notes/',
  formulation_request: '/formulation-requests/', appointment: '/appointments/',
  complaint: '/complaints/', customer: '/customers/', product: '/products/',
}

const KIND_LABEL: Record<string, string> = {
  quotation: 'Quotation', sales_order: 'Sales Order', invoice: 'Invoice',
  delivery_note: 'Delivery Note', receipt: 'Receipt', payment: 'Payment',
  purchase_order: 'Purchase Order', credit_note: 'Credit Note',
  formulation_request: 'Formulation Request', appointment: 'Appointment',
  complaint: 'Complaint', customer: 'Customer', product: 'Product',
}

export function LinkedPanel({ title, records }: { title?: string; records: LinkedRecord[] }) {
  if (records.length === 0) return null
  return (
    <section className="rounded-2xl border border-black/[0.06] bg-card shadow-[0_1px_2px_rgba(17,23,20,0.04)]">
      <div className="px-5 pt-5">
        <h2 className="text-base font-semibold">{title ?? 'Linked records'}</h2>
      </div>
      <ul className="divide-y px-5 pb-2 pt-2">
        {records.map((r) => (
          <li key={`${r.kind}-${r.id}`}>
            <Link
              href={(HREF[r.kind] ?? '/') + r.id}
              className="-mx-2 flex items-center gap-3 rounded-lg px-2 py-2.5 transition-colors hover:bg-muted/60"
            >
              <span className="shrink-0 rounded bg-primary/10 px-2 py-0.5 text-xs font-medium text-primary">
                {KIND_LABEL[r.kind] ?? r.kind}
              </span>
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-medium">{r.label}</p>
                {(r.detail || r.date) && (
                  <p className="text-xs text-muted-foreground">
                    {r.detail}{r.detail && r.date ? ' · ' : ''}{r.date ? date(r.date) : ''}
                  </p>
                )}
              </div>
              {r.amount != null && (
                <span className="text-sm font-semibold tabular-nums">{money(r.amount)}</span>
              )}
              {r.status && (
                <span className="shrink-0 rounded-full bg-muted px-2 py-0.5 text-xs capitalize">{r.status}</span>
              )}
              <ArrowRight className="size-4 text-muted-foreground/40" />
            </Link>
          </li>
        ))}
      </ul>
    </section>
  )
}
