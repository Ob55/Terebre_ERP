import type { SupabaseClient } from '@supabase/supabase-js'

export type DeliveryNoteDoc = {
  dn: {
    id: string; dn_no: string; so_id: string; invoice_id: string | null; customer_id: string
    delivery_date: string; delivery_address: string | null; delivered_by: string | null
    status: string; notes: string | null; received_at: string | null; received_by_name: string | null
    created_at: string
  }
  lines: { id: string; description: string; unit: string; ordered: number; delivered: number; so_line_id: string }[]
  customer: { id: string; customer_no: string; full_name: string; phone: string; email: string | null; location: string | null }
  invoice: { invoice_no: string } | null
  so: { so_no: string }
  settings: {
    company_name: string; logo_url: string | null; address: string | null; postal_address: string | null
    physical_address: string | null; phone: string | null; email: string | null; website: string | null
    kra_pin: string | null; tax_status_line: string | null; signature_url: string | null; stamp_url: string | null
  }
}

const SETTINGS_COLS = `company_name, logo_url, address, postal_address, physical_address, phone, email, website, kra_pin, tax_status_line, signature_url, stamp_url`

export async function loadDeliveryNote(db: SupabaseClient, id: string): Promise<DeliveryNoteDoc | null> {
  const { data: dn } = await db.from('delivery_notes').select('*').eq('id', id).maybeSingle()
  if (!dn) return null
  const [{ data: lines }, { data: customer }, { data: settings }, { data: invoice }, { data: so }] = await Promise.all([
    db.from('dn_lines').select('id, description, unit, ordered, delivered, so_line_id').eq('dn_id', id).order('created_at'),
    db.from('customers').select('id, customer_no, full_name, phone, email, location').eq('id', dn.customer_id).single(),
    db.from('settings').select(SETTINGS_COLS).eq('id', 1).single(),
    dn.invoice_id ? db.from('invoices').select('invoice_no').eq('id', dn.invoice_id).single() : Promise.resolve({ data: null }),
    db.from('sales_orders').select('so_no').eq('id', dn.so_id).single(),
  ])
  return { dn, lines: lines ?? [], customer: customer!, invoice, so: so!, settings: settings! }
}
