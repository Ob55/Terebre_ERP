import Link from 'next/link'
import { notFound } from 'next/navigation'
import { Plus } from 'lucide-react'
import { requireRole } from '@/lib/auth'
import { createClient } from '@/lib/supabase/server'
import { money } from '@/lib/format'
import { cn } from '@/lib/utils'
import { RecordHero, StatBar } from '@/components/record'
import { DataTable, type Row } from '@/components/data-table'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { buttonVariants } from '@/components/ui/button'
import { SupplierForm } from '../supplier-form'

export default async function SupplierPage(props: PageProps<'/suppliers/[id]'>) {
  const me = await requireRole('admin', 'lead', 'viewer')
  const { id } = await props.params
  const supabase = await createClient()
  const [{ data: s }, { data: bal }, { data: sc }, { data: pos }, { data: invs }, { data: pays }, { data: users }] = await Promise.all([
    supabase.from('suppliers').select('*').eq('id', id).maybeSingle(),
    supabase.from('v_supplier_balance').select('balance, overdue, awaiting_approval').eq('supplier_id', id).maybeSingle(),
    supabase.from('v_supplier_scorecard').select('qc_pass_rate, avg_lead_days, disputes, total_pos').eq('supplier_id', id).maybeSingle(),
    supabase.from('purchase_orders').select('id, po_no, txn_date, status, required_date, total').eq('supplier_id', id).order('created_at', { ascending: false }),
    supabase.from('supplier_invoices').select('id, inv_no, supplier_ref, invoice_date, due_date, total, amount_paid, status').eq('supplier_id', id).order('invoice_date', { ascending: false }),
    supabase.from('supplier_payments').select('id, paid_at, amount, method, reference, supplier_invoices(id, inv_no)').eq('supplier_id', id).order('paid_at', { ascending: false }),
    supabase.from('profiles').select('full_name, email, active').eq('supplier_id', id),
  ])
  if (!s) notFound()
  const canWrite = me.role !== 'viewer'
  return (
    <div className="space-y-6">
      <RecordHero back={{ href: '/suppliers', label: 'Suppliers' }} label="Supplier" title={s.name} meta={[s.contact_person, s.email]} amountLabel="We owe" amount={money(bal?.balance)}>
        {canWrite && <Link href={`/purchase-orders/new?supplier=${s.id}`} className={buttonVariants()}><Plus /> New PO</Link>}
        <a href={`/api/suppliers/${s.id}/statement`} target="_blank" rel="noopener" className={cn(buttonVariants({ variant: 'outline' }), 'text-foreground')}>Statement PDF</a>
      </RecordHero>
      <StatBar items={[
        { label: 'Overdue', value: money(bal?.overdue) },
        { label: 'Invoices to approve', value: bal?.awaiting_approval ?? 0 },
        { label: 'Passed quality check', value: sc?.qc_pass_rate != null ? `${sc.qc_pass_rate}%` : 'N/A' },
        { label: 'Average lead time', value: sc?.avg_lead_days != null ? `${sc.avg_lead_days} days` : 'N/A', note: sc ? `${sc.total_pos ?? 0} POs, ${sc.disputes ?? 0} disputes` : undefined },
      ]} />
      <Card>
        <CardHeader><CardTitle>Purchase orders</CardTitle></CardHeader>
        <CardContent>
          <DataTable filename={`pos-${s.name}`} rows={(pos ?? []).map((p) => ({ id: p.id, _href: `/purchase-orders/${p.id}`, po_no: p.po_no, date: p.txn_date, required: p.required_date, total: p.total, status: p.status } as Row))}
            columns={[{ key: 'po_no', header: 'PO' }, { key: 'date', header: 'Date', kind: 'date' }, { key: 'required', header: 'Required by', kind: 'date' }, { key: 'total', header: 'Total', kind: 'money' }, { key: 'status', header: 'Status', kind: 'status' }]} />
        </CardContent>
      </Card>
      <Card>
        <CardHeader><CardTitle>Invoices from this supplier</CardTitle></CardHeader>
        <CardContent>
          <DataTable pageParam="invoices" filename={`supplier-invoices-${s.name}`} rows={(invs ?? []).map((i) => ({ id: i.id, _href: `/supplier-invoices/${i.id}`, inv_no: i.inv_no, ref: i.supplier_ref, date: i.invoice_date, due: i.due_date, total: i.total, balance: Number(i.total) - Number(i.amount_paid), status: i.status } as Row))}
            columns={[{ key: 'inv_no', header: 'No.' }, { key: 'ref', header: 'Their ref' }, { key: 'date', header: 'Date', kind: 'date' }, { key: 'due', header: 'Due', kind: 'date' }, { key: 'total', header: 'Total', kind: 'money' }, { key: 'balance', header: 'Balance', kind: 'money' }, { key: 'status', header: 'Status', kind: 'status' }]} />
        </CardContent>
      </Card>
      <Card>
        <CardHeader><CardTitle>Payments made</CardTitle></CardHeader>
        <CardContent>
          <DataTable pageParam="payments" filename={`supplier-payments-${s.name}`} rows={(pays ?? []).map((p) => {
            const inv = p.supplier_invoices as unknown as { id: string; inv_no: string } | null
            return { id: p.id, _href: inv ? `/supplier-invoices/${inv.id}` : null, date: p.paid_at, invoice: inv?.inv_no ?? '', method: p.method, reference: p.reference, amount: p.amount } as Row
          })} columns={[{ key: 'date', header: 'Paid', kind: 'date' }, { key: 'invoice', header: 'Invoice' }, { key: 'method', header: 'Method', kind: 'status' }, { key: 'reference', header: 'Reference' }, { key: 'amount', header: 'Amount', kind: 'money' }]} />
        </CardContent>
      </Card>
      <Card>
        <CardHeader><CardTitle>Details</CardTitle></CardHeader>
        <CardContent className="space-y-4">
          <SupplierForm supplier={s} readOnly={!canWrite} />
          <p className="text-sm text-muted-foreground">
            Portal users: {(users ?? []).length ? users!.map((u) => `${u.full_name || u.email}${u.active ? '' : ' (inactive)'}`).join(', ') : 'none yet.'}
            {me.role === 'admin' && <> <Link href="/users" className="underline">Invite one under Users</Link> with the Supplier role.</>}
          </p>
        </CardContent>
      </Card>
    </div>
  )
}
