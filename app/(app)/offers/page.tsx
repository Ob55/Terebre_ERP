import Link from 'next/link'
import { Plus } from 'lucide-react'
import { requireRole } from '@/lib/auth'
import { createClient } from '@/lib/supabase/server'
import { PageHeader } from '@/components/page-header'
import { DataTable, type Row } from '@/components/data-table'
import { buttonVariants } from '@/components/ui/button'

export default async function OffersPage() {
  const me = await requireRole('admin', 'lead', 'viewer')
  const supabase = await createClient()
  const [{ data: offers }, { data: vouchers }] = await Promise.all([
    supabase.from('offers').select('id, code, name, type, value, audience, used_count, usage_limit, active')
      .order('created_at', { ascending: false }),
    supabase.from('vouchers').select('id, code, initial_value, balance, status')
      .order('created_at', { ascending: false }).limit(1000),
  ])
  return (
    <div className="space-y-6">
      <PageHeader title="Offers and vouchers" description="Discount codes and gift vouchers.">
        {me.role !== 'viewer' && <Link href="/offers/new" className={buttonVariants()}><Plus /> New offer</Link>}
      </PageHeader>
      <DataTable filename="offers" searchPlaceholder="Search offer" rows={(offers ?? []).map((o) => ({
        id: o.id, _href: `/offers/${o.id}`, code: o.code, name: o.name,
        type: o.type === 'percent' ? `${o.value}%` : `Ksh ${o.value}`,
        audience: o.audience, used: o.used_count, limit: o.usage_limit ?? 'unlimited',
        status: o.active ? 'active' : 'inactive',
      } as Row))} columns={[
        { key: 'code', header: 'Code' }, { key: 'name', header: 'Name' },
        { key: 'type', header: 'Discount' }, { key: 'audience', header: 'Audience' },
        { key: 'used', header: 'Used', kind: 'number' }, { key: 'limit', header: 'Limit' },
        { key: 'status', header: 'Status', kind: 'status' },
      ]} />
      {(vouchers ?? []).length > 0 && (
        <>
          <h2 className="text-lg font-semibold">Gift vouchers</h2>
          <DataTable pageParam="vouchers" filename="vouchers" rows={(vouchers ?? []).map((v) => ({
            id: v.id, code: v.code, initial: v.initial_value, balance: v.balance, status: v.status,
          } as Row))} columns={[
            { key: 'code', header: 'Code' }, { key: 'initial', header: 'Initial', kind: 'money' },
            { key: 'balance', header: 'Balance', kind: 'money' }, { key: 'status', header: 'Status', kind: 'status' },
          ]} />
        </>
      )}
    </div>
  )
}
