import type { SupabaseClient } from '@supabase/supabase-js'

export type QuotationDoc = {
  quote: {
    id: string; quote_no: string; customer_id: string; quote_date: string; valid_until: string
    subtotal: number; discount: number; delivery_fee: number; total: number
    status: string; notes: string | null; so_id: string | null
    prepared_by: string | null; accepted_at: string | null
    is_manual: boolean; manual_reason: string | null; created_at: string
  }
  lines: { id: string; description: string; unit: string; qty: number; unit_price: number; discount: number; line_total: number; custom_mix_id: string | null }[]
  customer: { id: string; customer_no: string; full_name: string; phone: string; email: string | null; location: string | null }
  preparedBy: { full_name: string } | null
  settings: {
    company_name: string; logo_url: string | null; address: string | null; postal_address: string | null
    physical_address: string | null; phone: string | null; email: string | null; website: string | null
    kra_pin: string | null; tax_status_line: string | null; signature_url: string | null; stamp_url: string | null
    paybill_no: string | null; mpesa_account_no: string | null
    bank_name: string | null; bank_branch: string | null; account_name: string | null
    account_number: string | null; swift_code: string | null; quote_validity_days: number
  }
}

const SETTINGS_COLS = `company_name, logo_url, address, postal_address, physical_address, phone, email, website, kra_pin, tax_status_line, signature_url, stamp_url, paybill_no, mpesa_account_no, bank_name, bank_branch, account_name, account_number, swift_code, quote_validity_days`

export async function loadQuotation(db: SupabaseClient, id: string): Promise<QuotationDoc | null> {
  const { data: quote } = await db.from('quotations').select('*').eq('id', id).maybeSingle()
  if (!quote) return null
  const [{ data: lines }, { data: customer }, { data: settings }, { data: preparedBy }] = await Promise.all([
    db.from('quote_lines').select('id, description, unit, qty, unit_price, discount, line_total, custom_mix_id').eq('quote_id', id).order('line_no').order('created_at'),
    db.from('customers').select('id, customer_no, full_name, phone, email, location').eq('id', quote.customer_id).single(),
    db.from('settings').select(SETTINGS_COLS).eq('id', 1).single(),
    quote.prepared_by ? db.from('profiles').select('full_name').eq('id', quote.prepared_by).single() : Promise.resolve({ data: null }),
  ])
  return { quote, lines: lines ?? [], customer: customer!, preparedBy, settings: settings! }
}
