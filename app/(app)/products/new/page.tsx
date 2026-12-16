import { requireRole } from '@/lib/auth'
import { createClient } from '@/lib/supabase/server'
import { PageHeader } from '@/components/page-header'
import { Card, CardContent } from '@/components/ui/card'
import { ProductForm } from '../product-form'

export default async function NewProductPage() {
  await requireRole('admin')
  const { data } = await (await createClient()).from('products').select('line')
  return (
    <div className="max-w-4xl">
      <PageHeader title="New product" />
      <Card><CardContent className="pt-6"><ProductForm canEdit lines={[...new Set((data ?? []).map((d) => d.line))]} /></CardContent></Card>
    </div>
  )
}
