import type { SupabaseClient } from '@supabase/supabase-js'

export type ReceiptDoc = {
  receipt: {
    id: string; receipt_no: string; payment_id: string; customer_id: string
    receipt_date: string; total_received: number; method: string | null
    transaction_ref: string | null; created_at: string
  }
  lines: { id: string; invoice_no: string; invoice_total: number; this_payment: number; balance: number }[]
  customer: { id: string; customer_no: string; full_name: string; phone: string; email: string | null; location: string | null }
  issuedBy: { full_name: string } | null
  settings: {
    company_name: string; logo_url: string | null; address: string | null; postal_address: string | null
    physical_address: string | null; phone: string | null; email: string | null; website: string | null
    kra_pin: string | null; tax_status_line: string | null; signature_url: string | null; stamp_url: string | null
  }
}

const SETTINGS_COLS = `company_name, logo_url, address, postal_address, physical_address, phone, email, website, kra_pin, tax_status_line, signature_url, stamp_url`

export async function loadReceipt(db: SupabaseClient, id: string): Promise<ReceiptDoc | null> {
  const { data: receipt } = await db.from('receipts').select('*').eq('id', id).maybeSingle()
  if (!receipt) return null
  const [{ data: lines }, { data: customer }, { data: settings }, { data: issuedBy }] = await Promise.all([
    db.from('receipt_lines').select('id, invoice_no, invoice_total, this_payment, balance').eq('receipt_id', id).order('created_at'),
    db.from('customers').select('id, customer_no, full_name, phone, email, location').eq('id', receipt.customer_id).single(),
    db.from('settings').select(SETTINGS_COLS).eq('id', 1).single(),
    receipt.issued_by ? db.from('profiles').select('full_name').eq('id', receipt.issued_by).single() : Promise.resolve({ data: null }),
  ])
  return { receipt, lines: lines ?? [], customer: customer!, issuedBy, settings: settings! }
}
