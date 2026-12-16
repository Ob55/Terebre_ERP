import Link from 'next/link'
import { Plus } from 'lucide-react'
import { requireRole } from '@/lib/auth'
import { createClient } from '@/lib/supabase/server'
import { PageHeader } from '@/components/page-header'
import { DataTable, type Row } from '@/components/data-table'
import { buttonVariants } from '@/components/ui/button'

export default async function MixesPage() {
  const me = await requireRole('admin', 'lead', 'viewer')
  const supabase = await createClient()
  const { data } = await supabase.from('custom_mixes')
    .select('id, name, recipe_text, default_price, formulator, active, created_at, customers(full_name, customer_no)')
    .order('created_at', { ascending: false })
  const rows: Row[] = (data ?? []).map((m) => {
    const c = m.customers as unknown as { full_name: string; customer_no: string } | null
    return {
      id: m.id, _href: `/custom-mixes/${m.id}`, name: m.name, customer: c ? `${c.full_name} (${c.customer_no})` : 'Any',
      recipe: (m.recipe_text ?? '').slice(0, 80), price: m.default_price, created: m.created_at,
      status: m.active ? 'active' : 'inactive',
    }
  })
  return (
    <div>
      <PageHeader title="Custom mixes" description="Reusable formulations by Dr. Jack Githae, linked to the customer they were made for.">
        {me.role !== 'viewer' && <Link href="/custom-mixes/new" className={buttonVariants()}><Plus /> New mix</Link>}
      </PageHeader>
      <DataTable filename="custom-mixes" rows={rows} columns={[
        { key: 'name', header: 'Mix' }, { key: 'customer', header: 'Made for' }, { key: 'recipe', header: 'Formulation' },
        { key: 'price', header: 'Usual price', kind: 'money' }, { key: 'created', header: 'Created', kind: 'date' },
        { key: 'status', header: 'Status', kind: 'status' },
      ]} />
    </div>
  )
}
