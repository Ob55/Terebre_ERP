import Link from 'next/link'
import { requireRole } from '@/lib/auth'
import { createClient } from '@/lib/supabase/server'
import { PageHeader } from '@/components/page-header'
import { DataTable, type Row } from '@/components/data-table'
import { cn } from '@/lib/utils'
import { Plus } from 'lucide-react'
import { buttonVariants } from '@/components/ui/button'

const TABS = [
  { key: 'approve', label: 'To approve', statuses: ['submitted'] },
  { key: 'pay', label: 'To pay', statuses: ['approved', 'part_paid'] },
  { key: 'disputed', label: 'Disputed', statuses: ['disputed'] },
  { key: 'void', label: 'Void', statuses: ['void'] },
  { key: 'all', label: 'All', statuses: null },
] as const

export default async function SupplierInvoicesPage(props: PageProps<'/supplier-invoices'>) {
  const me = await requireRole('admin', 'lead', 'viewer')
  const sp = await props.searchParams
  const tab = TABS.find((t) => t.key === sp.tab) ?? TABS[0]
  const supabase = await createClient()
  let q = supabase.from('supplier_invoices')
    .select('id, inv_no, supplier_ref, invoice_date, due_date, total, amount_paid, status, suppliers(name), purchase_orders(po_no)')
    .order('invoice_date', { ascending: false }).limit(500)
  if (tab.statuses) q = q.in('status', tab.statuses as unknown as string[])
  const { data } = await q
  const today = new Intl.DateTimeFormat('en-CA', { timeZone: 'Africa/Nairobi' }).format(new Date())
  const rows: Row[] = (data ?? []).map((i) => {
    const bal = Number(i.total) - Number(i.amount_paid)
    return {
      id: i.id, _href: `/supplier-invoices/${i.id}`, inv_no: i.inv_no, ref: i.supplier_ref,
      supplier: (i.suppliers as unknown as { name: string } | null)?.name ?? '', po: (i.purchase_orders as unknown as { po_no: string } | null)?.po_no ?? 'Opening',
      date: i.invoice_date, due: i.due_date, total: i.total, balance: bal,
      status: bal > 0 && i.due_date && i.due_date < today && !['disputed', 'void'].includes(i.status) ? 'overdue' : i.status,
    }
  })
  return (
    <div>
      <PageHeader title="Supplier invoices" description="Check each invoice against the PO and the goods received before approving.">
        {me.role === 'admin' && <Link href="/supplier-invoices/new" className={buttonVariants()}><Plus /> New supplier invoice</Link>}
      </PageHeader>
      <nav className="mb-4 flex gap-1">
        {TABS.map((t) => (
          <Link key={t.key} href={`/supplier-invoices?tab=${t.key}`} className={cn('rounded-xl px-3 py-1.5 text-sm transition-shadow', t.key === tab.key ? 'bg-background font-medium text-foreground neu-pressed' : 'text-muted-foreground hover:text-foreground hover:neu-raised-sm')}>{t.label}</Link>
        ))}
      </nav>
      <DataTable filename={`supplier-invoices-${tab.key}`} searchPlaceholder="Search invoice, reference or supplier" rows={rows} columns={[
        { key: 'inv_no', header: 'No.' }, { key: 'ref', header: 'Their ref' }, { key: 'supplier', header: 'Supplier' }, { key: 'po', header: 'PO' },
        { key: 'date', header: 'Date', kind: 'date' }, { key: 'due', header: 'Due', kind: 'date' }, { key: 'total', header: 'Total', kind: 'money' },
        { key: 'balance', header: 'Balance', kind: 'money' }, { key: 'status', header: 'Status', kind: 'status' },
      ]} />
    </div>
  )
}
