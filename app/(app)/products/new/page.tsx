import { requireRole } from '@/lib/auth'
import { createClient } from '@/lib/supabase/server'
import { FormShell } from '@/components/form-shell'
import { ProductForm } from '../product-form'

export default async function NewProductPage() {
  await requireRole('admin')
  const { data } = await (await createClient()).from('products').select('sku, name, line')
  return (
    <FormShell title="New product" description="Each pack is its own product with its own SKU and price, as on the price list." className="max-w-4xl">
      <ProductForm canEdit lines={[...new Set((data ?? []).map((d) => d.line))]} existing={data ?? []} />
    </FormShell>
  )
}
