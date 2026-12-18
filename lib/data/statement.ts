import type { SupabaseClient } from '@supabase/supabase-js'

export type StatementRow = { txn_date: string; kind: string; ref: string; debit: number; credit: number; balance: number }
export type Statement = {
  customer: { id: string; customer_no: string; full_name: string; phone: string; email: string | null; location: string | null }
  settings: { company_name: string; logo_url: string | null; address: string | null; phone: string | null; email: string | null; kra_pin: string | null; paybill_no: string | null }
  from: string; to: string; opening: number; closing: number; rows: StatementRow[]
}

export async function loadStatement(db: SupabaseClient, customerId: string, from: string, to: string): Promise<Statement | null> {
  const [{ data: customer }, { data: settings }, { data: ledger }] = await Promise.all([
    db.from('customers').select('id, customer_no, full_name, phone, email, location').eq('id', customerId).maybeSingle(),
    db.from('settings').select('company_name, logo_url, address, phone, email, kra_pin, paybill_no').eq('id', 1).single(),
    db.from('v_customer_ledger').select('txn_date, created_at, kind, ref, debit, credit')
      .eq('customer_id', customerId).lte('txn_date', to)
      .order('txn_date').order('created_at'),
  ])
  if (!customer) return null
  let opening = 0
  const rows: StatementRow[] = []
  let running = 0
  for (const r of ledger ?? []) {
    const amt = Number(r.debit) - Number(r.credit)
    if (r.txn_date < from) { opening += amt; continue }
    if (rows.length === 0) running = opening
    running += amt
    rows.push({ txn_date: r.txn_date, kind: r.kind, ref: r.ref, debit: Number(r.debit), credit: Number(r.credit), balance: running })
  }
  const closing = rows.length ? running : opening
  return { customer, settings: settings!, from, to, opening, closing, rows }
}
