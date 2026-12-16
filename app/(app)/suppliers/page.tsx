import Link from 'next/link'
import { Plus } from 'lucide-react'
import { requireRole } from '@/lib/auth'
import { createClient } from '@/lib/supabase/server'
import { displayPhone } from '@/lib/phone'
import { PageHeader } from '@/components/page-header'
import { DataTable, type Row } from '@/components/data-table'
import { buttonVariants } from '@/components/ui/button'

export default async function SuppliersPage() {
  const me = await requireRole('admin', 'lead', 'viewer')
  const supabase = await createClient()
  const [{ data: suppliers }, { data: balances }] = await Promise.all([
    supabase.from('suppliers').select('id, name, contact_person, phone, email, terms_days, active').order('name'),
    supabase.from('v_supplier_balance').select('supplier_id, balance, overdue, awaiting_approval'),
  ])
  const bal = new Map((balances ?? []).map((b) => [b.supplier_id, b]))
  const rows: Row[] = (suppliers ?? []).map((s) => ({
    id: s.id, _href: `/suppliers/${s.id}`, name: s.name, contact: s.contact_person, phone: displayPhone(s.phone), email: s.email,
    terms: s.terms_days, balance: Number(bal.get(s.id)?.balance ?? 0), overdue: Number(bal.get(s.id)?.overdue ?? 0),
    awaiting: Number(bal.get(s.id)?.awaiting_approval ?? 0), status: s.active ? 'active' : 'inactive',
  }))
  return (
    <div>
      <PageHeader title="Suppliers" description="Who Terebra buys from, and what is owed to them.">
        {me.role !== 'viewer' && <Link href="/suppliers/new" className={buttonVariants()}><Plus /> New supplier</Link>}
      </PageHeader>
      <DataTable filename="suppliers" searchPlaceholder="Search supplier" rows={rows} columns={[
        { key: 'name', header: 'Name' }, { key: 'contact', header: 'Contact' }, { key: 'phone', header: 'Phone' }, { key: 'email', header: 'Email' },
        { key: 'terms', header: 'Terms (days)', kind: 'number' }, { key: 'awaiting', header: 'Invoices to approve', kind: 'number' },
        { key: 'balance', header: 'We owe', kind: 'money' }, { key: 'overdue', header: 'Overdue', kind: 'money' },
        { key: 'status', header: 'Status', kind: 'status' },
      ]} />
    </div>
  )
}
