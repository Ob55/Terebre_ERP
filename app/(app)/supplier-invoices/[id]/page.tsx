import Link from 'next/link'
import { notFound } from 'next/navigation'
import { requireRole } from '@/lib/auth'
import { createClient } from '@/lib/supabase/server'
import { date, money } from '@/lib/format'
import { signedDocUrl } from '@/lib/supplier-invoice'
import { ApproveDispute, SupplierPaymentForm } from './si-actions'
import { ReasonForm } from '@/components/reason-form'
import { voidSupplierInvoice } from '../actions'
import { Table, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { Facts, HistoryLink, Notice, Panel, RecordHero, Split, Sums, recordLink } from '@/components/record'
import { PagedBody } from '@/components/pager'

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
    <div className="space-y-6">
      <RecordHero back={{ href: '/supplier-invoices', label: 'Supplier invoices' }} label={`Supplier invoice ${si.inv_no}`} title={supplier.name} status={si.status}
        meta={[si.supplier_ref && `their ref ${si.supplier_ref}`, `dated ${date(si.invoice_date)}`, `due ${date(si.due_date)}`]}
        amountLabel={balance > 0 ? 'Still to pay' : 'Paid in full'} amount={money(balance > 0 ? balance : si.total)} struck={si.status === 'void'} />
      {si.status === 'void' && <Notice tone="bad">Void: {si.void_reason}</Notice>}
      {si.status === 'disputed' && si.dispute_reason && <Notice tone="bad">Disputed: {si.dispute_reason}</Notice>}

      <Split aside={<>
        <Panel title="Payments">
          <div className="space-y-4">
            <Sums rows={[{ label: 'Total', value: money(si.total) }, { label: 'Paid', value: money(si.amount_paid) }, { label: 'Balance', value: money(balance), bold: true }]} />
            {(pays ?? []).length === 0 ? <p className="text-muted-foreground">No payments yet.</p> : (
              <ul className="divide-y border-t">{pays!.map((p) => (
                <li key={p.id} className="flex justify-between gap-4 py-3"><span className="min-w-0 break-words">{date(p.paid_at)}<span className="block text-sm text-muted-foreground">{[p.method, p.reference, p.is_manual && `manual: ${p.manual_reason}`].filter(Boolean).join(', ')}</span></span><span className="shrink-0 font-medium tabular-nums">{money(p.amount)}</span></li>
              ))}</ul>
            )}
            {canWrite && balance > 0 && ['approved', 'part_paid'].includes(si.status) && <SupplierPaymentForm id={id} balance={balance} isAdmin={me.role === 'admin'} />}
            {canWrite && balance > 0 && si.status === 'submitted' && <p className="text-muted-foreground">Approve the invoice before paying it.</p>}
          </div>
        </Panel>
        <Panel title="Details">
          <Facts items={[
            ['Supplier', <Link key="s" href={`/suppliers/${supplier.id}`} className={recordLink}>{supplier.name}</Link>],
            ['Purchase order', po ? <Link href={`/purchase-orders/${po.id}`} className={recordLink}>{po.po_no}</Link> : 'None (opening balance)'],
            ['Invoice date', date(si.invoice_date)], ['Due', date(si.due_date)],
            ['Invoice document', docUrl && <a href={docUrl} target="_blank" rel="noreferrer" className={recordLink}>Open</a>],
          ]} />
        </Panel>
        <HistoryLink table="supplier_invoices" id={id} />
      </>}>
        <Panel title="Check against the PO">
          <div className="space-y-5">
            {(lines ?? []).length > 0 ? (
              <Table>
                <TableHeader><TableRow>
                  <TableHead>Item</TableHead><TableHead className="text-right">Invoiced</TableHead><TableHead className="text-right">Ordered</TableHead>
                  <TableHead className="text-right">Received</TableHead><TableHead className="text-right">Unit cost</TableHead><TableHead className="text-right">Amount</TableHead>
                </TableRow></TableHeader>
                <PagedBody>
                  {lines!.map((l) => {
                    const pl = l.po_lines as unknown as { qty: number; unit_cost: number; grn_lines: { qty: number }[] } | null
                    const received = (pl?.grn_lines ?? []).reduce((s, g) => s + Number(g.qty), 0)
                    const over = pl && Number(l.qty) > received
                    const priceDiff = pl && Number(l.unit_cost) !== Number(pl.unit_cost)
                    return (
                      <TableRow key={l.id}>
                        <TableCell className="whitespace-normal font-medium">{l.description}</TableCell>
                        <TableCell className="text-right tabular-nums">{Number(l.qty)}</TableCell>
                        <TableCell className="text-right tabular-nums">{pl ? Number(pl.qty) : '—'}</TableCell>
                        <TableCell className={`text-right tabular-nums ${over ? 'font-semibold text-destructive' : ''}`}>{pl ? received : '—'}</TableCell>
                        <TableCell className={`text-right tabular-nums ${priceDiff ? 'font-semibold text-amber-700' : ''}`}>{money(l.unit_cost)}{priceDiff && ` (PO ${money(pl!.unit_cost)})`}</TableCell>
                        <TableCell className="text-right tabular-nums">{money(l.line_total)}</TableCell>
                      </TableRow>
                    )
                  })}
                </PagedBody>
              </Table>
            ) : <p className="text-muted-foreground">This invoice has no lines to compare.</p>}
            {needsGrn && <p className="text-amber-700">No goods have been received against this PO yet. Record the GRN before approving{me.role === 'admin' ? ' (Admin can approve anyway)' : ''}.</p>}
            {canWrite && ['submitted', 'approved', 'disputed'].includes(si.status) && (
              <ApproveDispute id={id} canApprove={['submitted', 'disputed'].includes(si.status)} canDispute={['submitted', 'approved'].includes(si.status)} />
            )}
          </div>
        </Panel>
        {me.role === 'admin' && si.status !== 'void' && Number(si.amount_paid) === 0 && (
          <Panel title="Correct a mistake">
            <ReasonForm action={voidSupplierInvoice} id={id} button="Void supplier invoice"
              explain="For an invoice entered by mistake or replaced by a corrected one. Only possible while nothing has been paid on it." />
          </Panel>
        )}
      </Split>
    </div>
  )
}
