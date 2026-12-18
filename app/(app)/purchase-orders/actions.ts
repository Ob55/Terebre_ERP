'use server'

import { revalidatePath } from 'next/cache'
import { redirect } from 'next/navigation'
import { assertRole } from '@/lib/auth'
import { createClient } from '@/lib/supabase/server'
import { friendly } from '@/lib/errors'
import { readManual } from '@/lib/manual'
import { emailSupplier, portalUrl } from '@/lib/notify/supplier'
import { money } from '@/lib/format'
import type { ActionState } from '@/lib/types'
import { productLabels } from '@/lib/sku'

type LineIn = { kind: 'product' | 'mix'; product_id?: string; custom_mix_id?: string; description?: string; qty: string; unit_cost: string; so_line_id?: string | null }

export async function savePo(_: ActionState, f: FormData): Promise<ActionState> {
  const me = await assertRole('admin', 'lead')
  if (typeof me === 'string') return { error: me }
  let lines: LineIn[]
  try { lines = JSON.parse(String(f.get('lines') ?? '[]')) } catch { return { error: 'The lines could not be read.' } }
  const supplier_id = String(f.get('supplier_id') ?? '')
  if (!supplier_id) return { error: 'Choose a supplier.' }
  if (lines.some((l) => !(Number(l.qty) > 0))) return { error: 'Every line needs a quantity above 0.' }
  const id = String(f.get('id') ?? '') || null
  const supabase = await createClient()
  const labels = await productLabels(supabase, lines.map((l) => (l.kind === 'product' ? l.product_id : null)))
  const { data, error } = await supabase.rpc('save_purchase_order', {
    p: {
      id, supplier_id, required_date: String(f.get('required_date') ?? ''), notes: String(f.get('notes') ?? '').trim(),
      ...readManual(f),
      lines: lines.map((l) => ({
        product_id: l.kind === 'product' ? l.product_id : null, custom_mix_id: l.kind === 'mix' ? l.custom_mix_id : null,
        description: l.description || (l.kind === 'product' ? labels.get(l.product_id ?? '') ?? '' : ''), qty: Number(l.qty), unit_cost: l.unit_cost === '' ? null : Number(l.unit_cost), so_line_id: l.so_line_id ?? null,
      })),
    },
  })
  if (error) return { error: friendly(error) }
  revalidatePath('/purchase-orders')
  if (f.get('submit_now') === 'on') {
    const r = await moveStatus(data.id, 'submitted', null)
    if (r) return { error: `Saved as draft, but not sent: ${r}` }
  }
  redirect(`/purchase-orders/${data.id}`)
}

async function moveStatus(id: string, status: string, reason: string | null): Promise<string | null> {
  const supabase = await createClient()
  const { data: po, error } = await supabase.rpc('set_po_status', { p_po: id, p_status: status, p_reason: reason })
  if (error) return friendly(error)
  if (status === 'submitted') {
    await emailSupplier(supabase, po.supplier_id, {
      subject: `New purchase order ${po.po_no} from Terebra`,
      body: `Terebra has sent you purchase order ${po.po_no} (${money(po.total)})${po.required_date ? `, required by ${po.required_date}` : ''}.\n\nPlease accept or reject it in the supplier portal: ${portalUrl(`/supplier/po/${po.id}`)}`,
      template: 'po_submitted', related: { table: 'purchase_orders', id: po.id },
    })
  }
  if (status === 'cancelled' && po.submitted_at) {
    await emailSupplier(supabase, po.supplier_id, {
      subject: `Purchase order ${po.po_no} cancelled`,
      body: `Terebra has cancelled purchase order ${po.po_no}.${reason ? ` Reason: ${reason}` : ''}`,
      template: 'po_cancelled', related: { table: 'purchase_orders', id: po.id },
    })
  }
  revalidatePath(`/purchase-orders/${id}`)
  revalidatePath('/purchase-orders')
  return null
}

export async function setPoStatus(_: ActionState, f: FormData): Promise<ActionState> {
  const me = await assertRole('admin', 'lead')
  if (typeof me === 'string') return { error: me }
  const status = String(f.get('status'))
  const err = await moveStatus(String(f.get('po_id')), status, String(f.get('reason') ?? '').trim() || null)
  if (err) return { error: err }
  return { ok: status === 'submitted' ? 'Sent to the supplier.' : `PO is now ${status.replace('_', ' ')}.` }
}
