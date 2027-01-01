import type { SupabaseClient } from '@supabase/supabase-js'
import { loadInvoice } from '@/lib/data/invoice'
import { signedUrl } from '@/lib/links'
import { NO_EMAIL, notify, smsConfigured, type SendResult } from '@/lib/notify'
import { invoiceIssued } from '@/lib/notify/templates'

// Email (if the customer has one), and SMS once it is set up, with the PDF link; records sent_at.
export async function sendInvoice(db: SupabaseClient, invoiceId: string): Promise<{ results: SendResult[]; error?: string }> {
  const doc = await loadInvoice(db, invoiceId)
  if (!doc) return { results: [], error: 'Invoice not found.' }
  if (doc.invoice.status === 'void') return { results: [], error: 'A void invoice cannot be sent.' }

  const link = signedUrl('inv', invoiceId)
  const m = invoiceIssued(doc.invoice, doc.balance, doc.customer, doc.settings.paybill_no, link, doc.settings.company_name)
  const related = { table: 'invoices', id: invoiceId }
  if (!smsConfigured() && !doc.customer.email) return { results: [], error: NO_EMAIL }
  const results: SendResult[] = smsConfigured() ? [await notify({ channel: 'sms', to: doc.customer.phone, body: m.sms, template: 'invoice_issued', related })] : []
  if (doc.customer.email) {
    results.push(await notify({ channel: 'email', to: doc.customer.email, subject: m.subject, body: m.text, html: m.html, template: 'invoice_issued', related }))
  }
  if (results.some((r) => r.status !== 'failed')) {
    await db.from('invoices').update({ sent_at: new Date().toISOString() }).eq('id', invoiceId)
  }
  return { results }
}

export function describeSend(results: SendResult[]) {
  return results.map((r) => `${r.channel === 'sms' ? 'SMS' : 'Email'} ${r.status === 'logged' ? 'saved to outbox (provider not set up)' : r.status}${r.error ? `: ${r.error}` : ''}`).join(' · ')
}
