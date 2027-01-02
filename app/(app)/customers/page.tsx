import Link from 'next/link'
import { Plus } from 'lucide-react'
import { requireRole } from '@/lib/auth'
import { createClient } from '@/lib/supabase/server'
import { displayPhone } from '@/lib/phone'
import { PageHeader } from '@/components/page-header'
import { DataTable, type Row } from '@/components/data-table'
import { buttonVariants } from '@/components/ui/button'
import { allRows } from '@/lib/paging'

export default async function CustomersPage() {
  const me = await requireRole('admin', 'lead', 'viewer')
  const supabase = await createClient()
  const [customers, balances] = await Promise.all([
    allRows((from, to) => supabase.from('customers').select('id, customer_no, full_name, phone, location, type, active').order('full_name').order('id').range(from, to)),
    allRows((from, to) => supabase.from('v_customer_balance').select('customer_id, balance, overdue, credit_available').order('customer_id').range(from, to)),
  ])
  const bal = new Map(balances.map((b) => [b.customer_id, b]))
  const rows: Row[] = customers.map((c) => {
    const b = bal.get(c.id)
    return {
      id: c.id, _href: `/customers/${c.id}`, customer_no: c.customer_no, full_name: c.full_name,
      phone: displayPhone(c.phone), location: c.location, type: c.type,
      balance: Number(b?.balance ?? 0) - Number(b?.credit_available ?? 0), overdue: Number(b?.overdue ?? 0),
      status: c.active ? 'active' : 'inactive',
    }
  })
  return (
    <div>
      <PageHeader title="Customers" description="Search by phone first before opening a new account.">
        {me.role !== 'viewer' && <Link href="/customers/new" className={buttonVariants()}><Plus /> New customer</Link>}
      </PageHeader>
      <DataTable filename="customers" searchPlaceholder="Search name, phone or customer number" rows={rows} columns={[
        { key: 'customer_no', header: 'No.' }, { key: 'full_name', header: 'Name' }, { key: 'phone', header: 'Phone' },
        { key: 'location', header: 'Location' }, { key: 'type', header: 'Type', kind: 'status' },
        { key: 'balance', header: 'Balance', kind: 'money' }, { key: 'overdue', header: 'Overdue', kind: 'money' },
        { key: 'status', header: 'Status', kind: 'status' },
      ]} />
    </div>
  )
}
