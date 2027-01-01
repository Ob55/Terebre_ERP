import type { SupabaseClient } from '@supabase/supabase-js'
import { notify, smsConfigured } from '@/lib/notify'
import { paymentReceipt } from '@/lib/notify/templates'
import { logoUrl, receiptEmail, type ReceiptDoc } from '@/lib/notify/receipt-email'
import type { Attachment } from '@/lib/notify/email'
import { displayPhone } from '@/lib/phone'

const METHOD: Record<string, string> = { mpesa: 'M-Pesa', bank: 'Bank transfer', cheque: 'Cheque', cash: 'Cash', other: 'Other' }

// After a payment is matched (or held as credit): receipt by SMS (once it is set up) to the customer's phone on file,
// and by email (a document with the products, totals and our logo) when the customer has one.
// M-Pesa masks the payer's MSISDN in C2B callbacks, so the account phone is used instead.
// An online order passes the address typed at checkout and its receipt PDF.
export async function sendReceipt(db: SupabaseClient, paymentId: string, online: { email?: string | null; attachments?: Attachment[] } = {}) {
  const { data: pay } = await db.from('payments')
    .select('id, amount, method, mpesa_trans_id, reference, match_status, customer_id, received_at').eq('id', paymentId).single()
  if (!pay || pay.match_status === 'unmatched' || !pay.customer_id) return null
  const [{ data: c }, { data: allocs }, { data: credit }, { data: st }] = await Promise.all([
    db.from('customers').select('full_name, customer_no, phone, email').eq('id', pay.customer_id).single(),
    db.from('payment_allocations').select('invoice_id').eq('payment_id', paymentId),
    db.from('customer_credits').select('amount').eq('payment_id', paymentId).gt('amount', 0),
    db.from('settings').select('company_name, logo_url, address, phone, email, kra_pin, paybill_no').eq('id', 1).single(),
  ])
  if (!c) return null
  const company = st?.company_name ?? 'Terebra Agri Services'
  const ids = [...new Set((allocs ?? []).map((a) => a.invoice_id))]
  const [{ data: invs }, { data: lines }] = ids.length
    ? await Promise.all([
        db.from('v_invoice_balance').select('id, invoice_no, total, balance').in('id', ids),
        db.from('invoice_lines').select('invoice_id, description, qty, unit_price, line_total').in('invoice_id', ids).order('created_at'),
      ])
    : [{ data: [] as { id: string; invoice_no: string; total: number; balance: number }[] }, { data: [] as { invoice_id: string; description: string; qty: number; unit_price: number; line_total: number }[] }]
  const heldCredit = (credit ?? []).reduce((s, x) => s + Number(x.amount), 0)
  const code = pay.mpesa_trans_id ?? pay.reference

  const body = paymentReceipt(
    { amount: Number(pay.amount), code, company, customer: c.full_name },
    (invs ?? []).map((i) => ({ invoice_no: i.invoice_no, balance: Number(i.balance) })),
    heldCredit,
  )
  const related = { table: 'payments', id: paymentId }
  let email = null
  const to = online.email || c.email
  if (to) {
    const doc: ReceiptDoc = {
      company: { name: company, address: st?.address ?? null, phone: st?.phone ?? null, email: st?.email ?? null, kra_pin: st?.kra_pin ?? null, paybill: st?.paybill_no ?? null, logo: logoUrl(st?.logo_url) },
      receiptNo: code ?? '', paidAt: pay.received_at, method: METHOD[pay.method] ?? pay.method, amount: Number(pay.amount),
      customer: { name: c.full_name, no: c.customer_no, phone: displayPhone(c.phone) },
      invoices: (invs ?? []).map((i) => ({
        invoice_no: i.invoice_no, total: Number(i.total), balance: Number(i.balance),
        lines: (lines ?? []).filter((l) => l.invoice_id === i.id).map((l) => ({ description: l.description, qty: Number(l.qty), unit_price: Number(l.unit_price), total: Number(l.line_total) })),
      })),
      credit: heldCredit,
    }
    const m = receiptEmail(doc)
    email = notify({ channel: 'email', to, subject: m.subject, body, html: m.html, attachments: online.attachments, template: 'payment_receipt', related })
  }
  const [sms, mail] = await Promise.all([smsConfigured() ? notify({ channel: 'sms', to: c.phone, body, template: 'payment_receipt', related }) : null, email])
  return { sms, email: mail }
}
