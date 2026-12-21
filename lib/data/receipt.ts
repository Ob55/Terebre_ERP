import type { SupabaseClient } from '@supabase/supabase-js'

export type InvoiceItem = { description: string; qty: number; unit_price: number; line_total: number }

export type ReceiptDoc = {
  receipt: {
    id: string; receipt_no: string; payment_id: string; customer_id: string
    receipt_date: string; total_received: number; method: string | null
    transaction_ref: string | null; created_at: string
  }
  lines: { id: string; invoice_no: string; invoice_id: string; invoice_total: number; this_payment: number; balance: number }[]
  items: InvoiceItem[]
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
    db.from('receipt_lines').select('id, invoice_id, invoice_no, invoice_total, this_payment, balance').eq('receipt_id', id).order('created_at'),
    db.from('customers').select('id, customer_no, full_name, phone, email, location').eq('id', receipt.customer_id).single(),
    db.from('settings').select(SETTINGS_COLS).eq('id', 1).single(),
    receipt.issued_by ? db.from('profiles').select('full_name').eq('id', receipt.issued_by).single() : Promise.resolve({ data: null }),
  ])
  const invoiceIds = [...new Set((lines ?? []).map((l) => l.invoice_id))]
  const { data: invoiceLines } = invoiceIds.length
    ? await db.from('invoice_lines').select('description, qty, unit_price, line_total').in('invoice_id', invoiceIds).order('created_at')
    : { data: [] }
  const items: InvoiceItem[] = (invoiceLines ?? []).map((il) => ({
    description: il.description, qty: Number(il.qty), unit_price: Number(il.unit_price), line_total: Number(il.line_total),
  }))
  return { receipt, lines: lines ?? [], items, customer: customer!, issuedBy, settings: settings! }
}
