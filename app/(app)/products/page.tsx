import Link from 'next/link'
import { Plus } from 'lucide-react'
import { requireRole } from '@/lib/auth'
import { createClient } from '@/lib/supabase/server'
import { PageHeader } from '@/components/page-header'
import { DataTable, type Row } from '@/components/data-table'
import { buttonVariants } from '@/components/ui/button'

export default async function ProductsPage() {
  const me = await requireRole('admin', 'lead', 'viewer')
  const supabase = await createClient()
  const [{ data: products }, { data: stock }] = await Promise.all([
    supabase.from('products').select('id, sku, name, line, pack_size, unit, sell_price, cost_price, type, active').order('line').order('name'),
    supabase.from('v_stock').select('product_id, on_hand, available, is_low'),
  ])
  const st = new Map((stock ?? []).map((s) => [s.product_id, s]))
  const rows: Row[] = (products ?? []).map((p) => {
    const s = st.get(p.id)
    return {
      id: p.id, _href: `/products/${p.id}`, sku: p.sku, name: p.name, line: p.line,
      pack: [p.pack_size, p.unit].filter(Boolean).join(' '),
      sell_price: p.sell_price, cost_price: p.cost_price,
      available: p.type === 'stock' ? Number(s?.available ?? 0) : null,
      status: !p.active ? 'inactive' : p.type === 'custom' ? 'made_to_order' : s?.is_low ? 'low_stock' : 'active',
    }
  })

  return (
    <div>
      <PageHeader title="Products" description="The catalogue and selling prices. Price changes are kept in each product’s history.">
        {me.role === 'admin' && (
          <Link href="/products/new" className={buttonVariants()}><Plus /> New product</Link>
        )}
      </PageHeader>
      <DataTable
        filename="products"
        searchPlaceholder="Search SKU, name or line"
        columns={[
          { key: 'sku', header: 'SKU' }, { key: 'name', header: 'Name' }, { key: 'line', header: 'Line' },
          { key: 'pack', header: 'Pack' }, { key: 'sell_price', header: 'Price', kind: 'money' },
          { key: 'cost_price', header: 'Cost', kind: 'money' }, { key: 'available', header: 'Available', kind: 'number' },
          { key: 'status', header: 'Status', kind: 'status' },
        ]}
        rows={rows}
      />
    </div>
  )
}
