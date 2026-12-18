import type { SupabaseClient } from '@supabase/supabase-js'

export type PoLine = {
  id: string; product_id: string | null; custom_mix_id: string | null; description: string; recipe_text: string | null
  qty: number; unit_cost: number; line_total: number; so_line_id: string | null; received: number; invoiced: number
}
export type PoDoc = {
  po: {
    id: string; po_no: string; status: string; txn_date: string; required_date: string | null; notes: string | null
    total: number; supplier_id: string; rejected_reason: string | null; submitted_at: string | null; accepted_at: string | null
    is_manual: boolean; manual_reason: string | null
  }
  supplier: { id: string; name: string; contact_person: string | null; phone: string | null; email: string | null; address: string | null; kra_pin: string | null }
  lines: PoLine[]
  settings: { company_name: string; logo_url: string | null; address: string | null; phone: string | null; email: string | null; kra_pin: string | null }
}

// RLS applies: a supplier only loads their own non-draft POs.
export async function loadPo(db: SupabaseClient, id: string): Promise<PoDoc | null> {
  const { data: po } = await db.from('purchase_orders').select('*').eq('id', id).maybeSingle()
  if (!po) return null
  const [{ data: lines }, { data: supplier }, { data: settings }] = await Promise.all([
    db.from('po_lines').select('id, product_id, custom_mix_id, description, recipe_text, qty, unit_cost, line_total, so_line_id, grn_lines(qty), supplier_invoice_lines(qty, supplier_invoices(status))')
      .eq('po_id', id).order('created_at'),
    db.from('suppliers').select('id, name, contact_person, phone, email, address, kra_pin').eq('id', po.supplier_id).single(),
    db.from('settings').select('company_name, logo_url, address, phone, email, kra_pin').eq('id', 1).single(),
  ])
  type Raw = Omit<PoLine, 'received' | 'invoiced'> & {
    grn_lines: { qty: number }[] | null
    supplier_invoice_lines: { qty: number; supplier_invoices: { status: string } | null }[] | null
  }
  return {
    po, supplier: supplier!, settings: settings!,
    lines: ((lines ?? []) as unknown as Raw[]).map(({ grn_lines, supplier_invoice_lines, ...l }) => ({
      ...l,
      received: (grn_lines ?? []).reduce((s, g) => s + Number(g.qty), 0),
      invoiced: (supplier_invoice_lines ?? []).filter((x) => !['disputed', 'void'].includes(x.supplier_invoices?.status ?? '')).reduce((s, x) => s + Number(x.qty), 0),
    })),
  }
}
