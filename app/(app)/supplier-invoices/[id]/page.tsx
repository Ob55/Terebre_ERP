import Link from 'next/link'
import { notFound } from 'next/navigation'
import { Paperclip } from 'lucide-react'
import { requireRole } from '@/lib/auth'
import { createClient } from '@/lib/supabase/server'
import { date, money } from '@/lib/format'
import { signedDocUrl } from '@/lib/supplier-invoice'
import { PageHeader } from '@/components/page-header'
import { StatusBadge } from '@/components/status-badge'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { buttonVariants } from '@/components/ui/button'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { ApproveDispute, SupplierPaymentForm } from './si-actions'
import { ReasonForm } from '@/components/reason-form'
import { voidSupplierInvoice } from '../actions'

export default async function SupplierInvoicePage(props: PageProps<'/supplier-invoices/[id]'>) {
  const me = await requireRole('admin', 'lead', 'viewer')
  const { id } = await props.params
  const supabase = await createClient()
  const { data: si } = await supabase.from('supplier_invoices').select('*, suppliers(id, name), purchase_orders(id, po_no, status)').eq('id', id).maybeSingle()
  if (!si) notFound()
  const [{ data: lines }, { data: pays }, { count: grnCount }, docUrl] = await Promise.all([
    supabase.from('supplier_invoice_lines').select('id, description, qty, unit_cost, line_total, po_lines(qty, unit_cost, grn_lines(qty))').eq('supplier_invoice_id', id).order('created_at'),
    supabase.from('supplier_payments').select('id, paid_at, amount, method, reference, is_manual, manual_reason').eq('supplier_invoice_id', id).order('paid_at'),
    si.po_id ? supabase.from('goods_received').select('id', { count: 'exact', head: true }).eq('po_id', si.po_id) : Promise.resolve({ count: 0 }),
    signedDocUrl(supabase, si.pdf_url),
  ])
  const supplier = si.suppliers as unknown as { id: string; name: string }
  const po = si.purchase_orders as unknown as { id: string; po_no: string; status: string } | null
  const balance = Number(si.total) - Number(si.amount_paid)
  const canWrite = me.role !== 'viewer'
  const needsGrn = !!po && !grnCount

  return (
    <div className="max-w-5xl space-y-6">
      <PageHeader title={`Supplier invoice ${si.inv_no}`} description={`${supplier.name}${si.supplier_ref ? ` · their ref ${si.supplier_ref}` : ''}`}>
        <StatusBadge status={si.status} className="text-sm" />
        {docUrl && <a href={docUrl} target="_blank" rel="noreferrer" className={buttonVariants({ variant: 'outline' })}><Paperclip /> Invoice document</a>}
      </PageHeader>
      {si.status === 'void' && <div role="alert" className="rounded-lg border border-destructive/40 bg-destructive/5 p-4 text-sm">Void: {si.void_reason}</div>}
      {si.status === 'disputed' && si.dispute_reason && <div role="alert" className="rounded-lg border border-destructive/40 bg-destructive/5 p-4 text-sm">Disputed: {si.dispute_reason}</div>}

      <div className="grid gap-4 sm:grid-cols-4">
        {[['Total', money(si.total)], ['Paid', money(si.amount_paid)], ['Balance', money(balance)], ['Due', date(si.due_date)]].map(([k, v]) => (
          <Card key={k}><CardContent className="pt-6"><p className="text-sm text-muted-foreground">{k}</p><p className="text-xl font-semibold tabular-nums">{v}</p></CardContent></Card>
        ))}
      </div>

      <Card>
        <CardHeader><CardTitle>Check against the PO</CardTitle></CardHeader>
        <CardContent className="space-y-3">
          <p className="text-sm">
            Supplier <Link href={`/suppliers/${supplier.id}`} className="font-medium underline">{supplier.name}</Link>
            {po ? <> · PO <Link href={`/purchase-orders/${po.id}`} className="font-medium underline">{po.po_no}</Link></> : ' · opening balance (no PO)'}
            {' · '}invoice date {date(si.invoice_date)}
          </p>
          {(lines ?? []).length > 0 && (
            <Table>
              <TableHeader><TableRow>
                <TableHead>Item</TableHead><TableHead className="text-right">Invoiced</TableHead><TableHead className="text-right">Ordered</TableHead>
                <TableHead className="text-right">Received</TableHead><TableHead className="text-right">Unit cost</TableHead><TableHead className="text-right">Amount</TableHead>
              </TableRow></TableHeader>
              <TableBody>
                {lines!.map((l) => {
                  const pl = l.po_lines as unknown as { qty: number; unit_cost: number; grn_lines: { qty: number }[] } | null
                  const received = (pl?.grn_lines ?? []).reduce((s, g) => s + Number(g.qty), 0)
                  const over = pl && Number(l.qty) > received
                  const priceDiff = pl && Number(l.unit_cost) !== Number(pl.unit_cost)
                  return (
                    <TableRow key={l.id}>
                      <TableCell>{l.description}</TableCell>
                      <TableCell className="text-right tabular-nums">{Number(l.qty)}</TableCell>
                      <TableCell className="text-right tabular-nums">{pl ? Number(pl.qty) : '—'}</TableCell>
                      <TableCell className={`text-right tabular-nums ${over ? 'font-semibold text-destructive' : ''}`}>{pl ? received : '—'}</TableCell>
                      <TableCell className={`text-right tabular-nums ${priceDiff ? 'font-semibold text-amber-700' : ''}`}>{money(l.unit_cost)}{priceDiff && ` (PO ${money(pl!.unit_cost)})`}</TableCell>
                      <TableCell className="text-right tabular-nums">{money(l.line_total)}</TableCell>
                    </TableRow>
                  )
                })}
              </TableBody>
            </Table>
          )}
          {needsGrn && <p className="text-sm text-amber-700">No goods have been received against this PO yet. Record the GRN before approving{me.role === 'admin' ? ' (Admin can approve anyway)' : ''}.</p>}
          {canWrite && ['submitted', 'approved', 'disputed'].includes(si.status) && (
            <ApproveDispute id={id} canApprove={['submitted', 'disputed'].includes(si.status)} canDispute={['submitted', 'approved'].includes(si.status)} />
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader><CardTitle>Payments</CardTitle></CardHeader>
        <CardContent className="space-y-4">
          {(pays ?? []).length === 0 ? <p className="text-sm text-muted-foreground">No payments yet.</p> : (
            <ul className="space-y-1 text-sm">{pays!.map((p) => (
              <li key={p.id}>{date(p.paid_at)} · <span className="font-medium">{money(p.amount)}</span> · {p.method} · {p.reference}{p.is_manual ? ` · manual: ${p.manual_reason}` : ''}</li>
            ))}</ul>
          )}
          {canWrite && balance > 0 && ['approved', 'part_paid'].includes(si.status) && <SupplierPaymentForm id={id} balance={balance} isAdmin={me.role === 'admin'} />}
          {canWrite && balance > 0 && si.status === 'submitted' && <p className="text-sm text-muted-foreground">Approve the invoice before paying it.</p>}
        </CardContent>
      </Card>
      <Link href={`/audit?table=supplier_invoices&record=${id}`} className="block text-xs underline">History</Link>
      {me.role === 'admin' && si.status !== 'void' && Number(si.amount_paid) === 0 && (
        <ReasonForm action={voidSupplierInvoice} id={id} button="Void supplier invoice"
          explain="For an invoice entered by mistake or replaced by a corrected one. Only possible while nothing has been paid on it." />
      )}
    </div>
  )
}
