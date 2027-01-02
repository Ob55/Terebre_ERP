import { requireRole } from '@/lib/auth'
import { createClient } from '@/lib/supabase/server'
import { date, money } from '@/lib/format'
import { PageHeader } from '@/components/page-header'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { DataTable, type Row } from '@/components/data-table'

export default async function SupplierHome(props: PageProps<'/supplier'>) {
  await requireRole('supplier')
  const sp = await props.searchParams
  const supabase = await createClient()
  const [{ data: pos }, { data: invs }, { data: pays }] = await Promise.all([
    supabase.from('purchase_orders').select('id, po_no, status, txn_date, required_date, total').order('created_at', { ascending: false }),
    supabase.from('supplier_invoices').select('id, inv_no, supplier_ref, invoice_date, due_date, total, amount_paid, status, dispute_reason, purchase_orders(id, po_no)').order('invoice_date', { ascending: false }),
    supabase.from('supplier_payments').select('id, paid_at, amount, method, reference, supplier_invoices(inv_no, supplier_ref)').order('paid_at', { ascending: false }),
  ])
  const todo = (pos ?? []).filter((p) => p.status === 'submitted').length
  const owed = (invs ?? []).filter((i) => !['disputed', 'void'].includes(i.status)).reduce((s, i) => s + Number(i.total) - Number(i.amount_paid), 0)
  return (
    <div className="space-y-6">
      <PageHeader title="Supplier portal" description="Your orders from Terebra, your invoices and the payments made to you." />
      {sp.invoiced && <div role="status" className="rounded-lg border border-primary bg-accent p-4 text-sm">Invoice submitted ({String(sp.invoiced)}). Terebra will check it against the goods received and let you know.</div>}
      <div className="grid gap-4 sm:grid-cols-3">
        {[['Orders waiting for you', String(todo)], ['Open orders', String((pos ?? []).filter((p) => ['submitted', 'accepted', 'in_production', 'ready'].includes(p.status)).length)], ['Terebra owes you', money(owed)]].map(([k, v]) => (
          <Card key={k}><CardContent className="pt-6"><p className="text-sm text-muted-foreground">{k}</p><p className="text-2xl font-semibold tabular-nums">{v}</p></CardContent></Card>
        ))}
      </div>
      <Card>
        <CardHeader><CardTitle>Purchase orders</CardTitle></CardHeader>
        <CardContent>
          <DataTable filename="my-purchase-orders" empty="No purchase orders yet." rows={(pos ?? []).map((p) => ({
            id: p.id, _href: `/supplier/po/${p.id}`, po_no: p.po_no, date: p.txn_date, required: p.required_date, total: p.total, status: p.status,
          } as Row))} columns={[{ key: 'po_no', header: 'PO' }, { key: 'date', header: 'Date', kind: 'date' }, { key: 'required', header: 'Required by', kind: 'date' }, { key: 'total', header: 'Total', kind: 'money' }, { key: 'status', header: 'Status', kind: 'status' }]} />
        </CardContent>
      </Card>
      <Card>
        <CardHeader><CardTitle>My invoices</CardTitle></CardHeader>
        <CardContent>
          <DataTable pageParam="invoices" filename="my-invoices" empty="No invoices yet. Open an accepted PO to raise one." rows={(invs ?? []).map((i) => {
            const po = i.purchase_orders as unknown as { id: string; po_no: string } | null
            return { id: i.id, _href: po ? `/supplier/po/${po.id}` : null, ref: i.supplier_ref, inv_no: i.inv_no, po: po?.po_no ?? '', date: i.invoice_date, due: i.due_date,
              total: i.total, balance: Number(i.total) - Number(i.amount_paid), status: i.status, note: i.status === 'disputed' ? i.dispute_reason : '' } as Row
          })} columns={[{ key: 'ref', header: 'Your no.' }, { key: 'inv_no', header: 'Terebra ref' }, { key: 'po', header: 'PO' }, { key: 'date', header: 'Date', kind: 'date' }, { key: 'due', header: 'Due', kind: 'date' }, { key: 'total', header: 'Total', kind: 'money' }, { key: 'balance', header: 'Unpaid', kind: 'money' }, { key: 'status', header: 'Status', kind: 'status' }, { key: 'note', header: 'Dispute reason' }]} />
        </CardContent>
      </Card>
      <Card>
        <CardHeader><CardTitle>Payments received</CardTitle></CardHeader>
        <CardContent>
          {(pays ?? []).length === 0 ? <p className="text-sm text-muted-foreground">No payments yet.</p> : (
            <ul className="space-y-1 text-sm">{pays!.map((p) => {
              const si = p.supplier_invoices as unknown as { inv_no: string; supplier_ref: string | null }
              return <li key={p.id}>{date(p.paid_at)} · <span className="font-medium">{money(p.amount)}</span> · {p.method} {p.reference} · invoice {si.supplier_ref ?? si.inv_no}</li>
            })}</ul>
          )}
        </CardContent>
      </Card>
    </div>
  )
}
