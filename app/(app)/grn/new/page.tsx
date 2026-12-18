import Link from 'next/link'
import { notFound } from 'next/navigation'
import { requireRole } from '@/lib/auth'
import { createClient } from '@/lib/supabase/server'
import { loadPo } from '@/lib/data/po'
import { FormShell } from '@/components/form-shell'
import { selectClass } from '@/components/form-message'
import { Button } from '@/components/ui/button'
import Form from 'next/form'
import { GrnForm } from '../grn-form'

export default async function NewGrnPage(props: PageProps<'/grn/new'>) {
  const me = await requireRole('admin', 'lead')
  const sp = await props.searchParams
  const supabase = await createClient()
  const poId = typeof sp.po === 'string' ? sp.po : ''
  if (!poId) {
    const { data: pos } = await supabase.from('purchase_orders').select('id, po_no, status, suppliers(name)')
      .in('status', ['accepted', 'in_production', 'ready', 'received']).order('created_at', { ascending: false })
    return (
      <FormShell title="Receive goods" description="Choose the purchase order the delivery is for." className="max-w-2xl">
          {(pos ?? []).length === 0 ? <p className="text-sm text-muted-foreground">No accepted purchase orders are waiting for goods. <Link href="/purchase-orders" className="underline">Purchase orders</Link></p> : (
            <Form action="/grn/new" className="flex gap-2">
              <select name="po" className={selectClass} required defaultValue="">
                <option value="" disabled>Choose a PO…</option>
                {pos!.map((p) => <option key={p.id} value={p.id}>{p.po_no} · {(p.suppliers as unknown as { name: string }).name} · {p.status.replace('_', ' ')}</option>)}
              </select>
              <Button type="submit">Continue</Button>
            </Form>
          )}
      </FormShell>
    )
  }
  const doc = await loadPo(supabase, poId)
  if (!doc) notFound()
  const ids = doc.lines.map((l) => l.product_id).filter(Boolean) as string[]
  const { data: prods } = ids.length ? await supabase.from('products').select('id, type').in('id', ids) : { data: [] }
  const stock = new Set((prods ?? []).filter((p) => p.type === 'stock').map((p) => p.id))
  return (
    <FormShell title={`Receive goods for ${doc.po.po_no}`} description={doc.supplier.name}>
        <GrnForm poId={poId} isAdmin={me.role === 'admin'} lines={doc.lines.map((l) => ({
          id: l.id, description: l.description, qty: Number(l.qty), received: l.received, stock: !!l.product_id && stock.has(l.product_id),
        }))} />
    </FormShell>
  )
}
