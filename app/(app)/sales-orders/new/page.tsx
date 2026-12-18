import { requireRole } from '@/lib/auth'
import { createClient } from '@/lib/supabase/server'
import { customerOptions } from '@/lib/data/lookups'
import { FormShell } from '@/components/form-shell'
import { productLabel } from '@/lib/sku'
import { OrderForm } from '../order-form'

export default async function NewOrderPage(props: PageProps<'/sales-orders/new'>) {
  const me = await requireRole('admin', 'lead')
  const sp = await props.searchParams
  const supabase = await createClient()
  const [customers, { data: products }, { data: stock }, { data: mixes }, { data: settings }] = await Promise.all([
    customerOptions(supabase),
    supabase.from('products').select('id, name, pack_size, sku, sell_price, type').eq('active', true).order('line').order('name'),
    supabase.from('v_stock').select('product_id, available'),
    supabase.from('custom_mixes').select('id, name, customer_id, default_price').eq('active', true).order('name'),
    supabase.from('settings').select('paybill_no').eq('id', 1).single(),
  ])
  const avail = new Map((stock ?? []).map((s) => [s.product_id, Number(s.available)]))
  return (
    <FormShell title="New sales order" card={false} className="max-w-5xl">
      <OrderForm
        customers={customers}
        products={(products ?? []).map((p) => ({ ...p, name: productLabel(p), sell_price: Number(p.sell_price), available: avail.get(p.id) ?? null }))}
        mixes={(mixes ?? []).map((m) => ({ ...m, default_price: m.default_price === null ? null : Number(m.default_price) }))}
        defaultCustomer={typeof sp.customer === 'string' ? sp.customer : undefined}
        isAdmin={me.role === 'admin'}
        paybill={settings?.paybill_no ?? null}
      />
    </FormShell>
  )
}
