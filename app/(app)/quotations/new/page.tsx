import { requireRole } from '@/lib/auth'
import { createClient } from '@/lib/supabase/server'
import { customerOptions } from '@/lib/data/lookups'
import { FormShell } from '@/components/form-shell'
import { productLabel } from '@/lib/sku'
import { QuoteForm } from '../quote-form'

export default async function NewQuotationPage(props: PageProps<'/quotations/new'>) {
  const me = await requireRole('admin', 'lead')
  const sp = await props.searchParams
  const supabase = await createClient()
  const [customers, { data: products }, { data: mixes }, { data: settings }] = await Promise.all([
    customerOptions(supabase),
    supabase.from('products').select('id, name, pack_size, sku, sell_price, type').eq('active', true).order('line').order('name'),
    supabase.from('custom_mixes').select('id, name, customer_id, default_price').eq('active', true).order('name'),
    supabase.from('settings').select('quote_validity_days').eq('id', 1).single(),
  ])
  return (
    <FormShell title="New quotation" card={false} className="max-w-5xl">
      <QuoteForm
        customers={customers}
        products={(products ?? []).map((p) => ({ ...p, name: productLabel(p), sell_price: Number(p.sell_price), available: null }))}
        mixes={(mixes ?? []).map((m) => ({ ...m, default_price: m.default_price === null ? null : Number(m.default_price) }))}
        defaultCustomer={typeof sp.customer === 'string' ? sp.customer : undefined}
        isAdmin={me.role === 'admin'}
        validityDays={settings?.quote_validity_days ?? 14}
      />
    </FormShell>
  )
}
