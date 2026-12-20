import { createClient } from '@/lib/supabase/server'

export type StatementLine = {
  date: string
  type: string
  ref: string
  description: string
  debit: number
  credit: number
  balance: number
}

export type CustomerStatementDoc = {
  customer: { id: string; customer_no: string; full_name: string; phone: string | null; email: string | null; location: string | null }
  settings: Record<string, string | null>
  from: string
  to: string
  opening_balance: number
  closing_balance: number
  lines: StatementLine[]
}

export async function loadCustomerStatement(customerId: string, from: string, to: string): Promise<CustomerStatementDoc | null> {
  const supabase = await createClient()

  const [custRes, settingsRes, invRes, payRes, cnRes] = await Promise.all([
    supabase.from('customers').select('id, customer_no, full_name, phone, email, location').eq('id', customerId).single(),
    supabase.from('settings').select('*').limit(1).single(),
    supabase.from('invoices').select('id, invoice_no, invoice_date, total, status').eq('customer_id', customerId).gte('invoice_date', from).lte('invoice_date', to).neq('status', 'void').order('invoice_date'),
    supabase.from('payments').select('id, amount, received_at, mpesa_trans_id, reference, method').eq('customer_id', customerId).gte('received_at', from + 'T00:00:00+03:00').lte('received_at', to + 'T23:59:59+03:00').neq('match_status', 'void').order('received_at'),
    supabase.from('credit_notes').select('id, cn_no, cn_date, total').eq('customer_id', customerId).gte('cn_date', from).lte('cn_date', to).order('cn_date'),
  ])

  if (!custRes.data || !settingsRes.data) return null

  const events: { date: string; type: string; ref: string; description: string; debit: number; credit: number }[] = []

  for (const inv of invRes.data ?? []) {
    events.push({ date: inv.invoice_date, type: 'Invoice', ref: inv.invoice_no, description: `Invoice ${inv.invoice_no}`, debit: Number(inv.total), credit: 0 })
  }
  for (const pay of payRes.data ?? []) {
    const d = new Intl.DateTimeFormat('en-CA', { timeZone: 'Africa/Nairobi' }).format(new Date(pay.received_at))
    events.push({ date: d, type: 'Payment', ref: pay.mpesa_trans_id ?? pay.reference ?? '', description: `Payment (${pay.method ?? 'cash'})`, debit: 0, credit: Number(pay.amount) })
  }
  for (const cn of cnRes.data ?? []) {
    events.push({ date: cn.cn_date, type: 'Credit Note', ref: cn.cn_no, description: `Credit note ${cn.cn_no}`, debit: 0, credit: Number(cn.total) })
  }

  events.sort((a, b) => a.date.localeCompare(b.date))

  let balance = 0
  const lines: StatementLine[] = events.map((e) => {
    balance += e.debit - e.credit
    return { ...e, balance }
  })

  return {
    customer: custRes.data as CustomerStatementDoc['customer'],
    settings: settingsRes.data as Record<string, string | null>,
    from, to,
    opening_balance: 0,
    closing_balance: balance,
    lines,
  }
}
