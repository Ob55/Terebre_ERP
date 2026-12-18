import { notFound, redirect } from 'next/navigation'
import { requireRole } from '@/lib/auth'
import { createClient } from '@/lib/supabase/server'
import { loadPo } from '@/lib/data/po'
import { poFormOptions } from '@/lib/data/po-form'
import { PageHeader } from '@/components/page-header'
import { PoForm } from '../../po-form'

export default async function EditPoPage(props: PageProps<'/purchase-orders/[id]/edit'>) {
  const me = await requireRole('admin', 'lead')
  const { id } = await props.params
  const supabase = await createClient()
  const doc = await loadPo(supabase, id)
  if (!doc) notFound()
  const opts = await poFormOptions(supabase, {
    supplier: doc.po.supplier_id, products: doc.lines.map((l) => l.product_id), mixes: doc.lines.map((l) => l.custom_mix_id),
  })
  if (doc.po.status !== 'draft') redirect(`/purchase-orders/${id}`)
  return (
    <div className="max-w-5xl">
      <PageHeader title={`Edit ${doc.po.po_no}`} />
      <PoForm {...opts} isAdmin={me.role === 'admin'} po={{
        id, supplier_id: doc.po.supplier_id, required_date: doc.po.required_date, notes: doc.po.notes,
        lines: doc.lines.map((l, k) => ({
          key: k + 1, kind: l.product_id ? 'product' : 'mix', product_id: l.product_id ?? '', custom_mix_id: l.custom_mix_id ?? '',
          description: l.description, qty: String(l.qty), unit_cost: String(l.unit_cost), so_line_id: l.so_line_id,
        })),
      }} />
    </div>
  )
}
