import type { SupabaseClient } from '@supabase/supabase-js'
import { loadQuotation } from '@/lib/data/quotation'
import { signedUrl } from '@/lib/links'
import { NO_EMAIL, notify, smsConfigured, type SendResult } from '@/lib/notify'
import { quotationIssued } from '@/lib/notify/templates'

export async function sendQuotation(db: SupabaseClient, quoteId: string): Promise<{ results: SendResult[]; error?: string }> {
  const doc = await loadQuotation(db, quoteId)
  if (!doc) return { results: [], error: 'Quotation not found.' }
  if (doc.quote.status === 'cancelled') return { results: [], error: 'A cancelled quotation cannot be sent.' }

  const link = signedUrl('qt', quoteId)
  const m = quotationIssued(doc.quote, doc.customer, link, doc.settings.company_name)
  const related = { table: 'quotations', id: quoteId }
  if (!smsConfigured() && !doc.customer.email) return { results: [], error: NO_EMAIL }
  const results: SendResult[] = smsConfigured() ? [await notify({ channel: 'sms', to: doc.customer.phone, body: m.sms, template: 'quotation_issued', related })] : []
  if (doc.customer.email) {
    results.push(await notify({ channel: 'email', to: doc.customer.email, subject: m.subject, body: m.text, html: m.html, template: 'quotation_issued', related }))
  }
  if (results.some((r) => r.status !== 'failed')) {
    await db.from('quotations').update({ status: 'sent' }).eq('id', quoteId)
  }
  return { results }
}
