import type { SupabaseClient } from '@supabase/supabase-js'

export type InvoiceDoc = {
  invoice: {
    id: string; invoice_no: string; so_id: string | null; invoice_date: string; due_date: string
    subtotal: number; discount: number; total: number; amount_paid: number; credited: number
    status: string; sent_at: string | null; void_reason: string | null; voided_at: string | null
    status_override_reason: string | null; is_manual: boolean; manual_reason: string | null; created_at: string
  }
  balance: number
  lines: { id: string; description: string; qty: number; unit_price: number; discount: number; line_total: number }[]
  customer: { id: string; customer_no: string; full_name: string; phone: string; email: string | null; location: string | null }
  settings: {
    company_name: string; logo_url: string | null; address: string | null; phone: string | null; email: string | null; kra_pin: string | null
    paybill_no: string | null; invoice_footer: string | null
  }
  so: { so_no: string; status: string; notes: string | null } | null
}

// Works with a user client (RLS applies) or the admin client (public links).
export async function loadInvoice(db: SupabaseClient, id: string): Promise<InvoiceDoc | null> {
  const { data: invoice } = await db.from('invoices').select('*').eq('id', id).maybeSingle()
  if (!invoice) return null
  const [{ data: lines }, { data: customer }, { data: settings }, { data: so }] = await Promise.all([
    db.from('invoice_lines').select('id, description, qty, unit_price, discount, line_total').eq('invoice_id', id).order('created_at'),
    db.from('customers').select('id, customer_no, full_name, phone, email, location').eq('id', invoice.customer_id).single(),
    db.from('settings').select('company_name, logo_url, address, phone, email, kra_pin, paybill_no, invoice_footer').eq('id', 1).single(),
    invoice.so_id ? db.from('sales_orders').select('so_no, status, notes').eq('id', invoice.so_id).single() : Promise.resolve({ data: null }),
  ])
  const balance = invoice.status === 'void' ? 0 : Number(invoice.total) - Number(invoice.amount_paid) - Number(invoice.credited)
  return { invoice, balance, lines: lines ?? [], customer: customer!, settings: settings!, so }
}
