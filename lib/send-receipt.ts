import type { SupabaseClient } from '@supabase/supabase-js'
import { loadReceipt } from '@/lib/data/receipt'
import { signedUrl } from '@/lib/links'
import { NO_EMAIL, notify, smsConfigured, type SendResult } from '@/lib/notify'
import { receiptIssued } from '@/lib/notify/templates'

export async function sendReceipt(db: SupabaseClient, receiptId: string): Promise<{ results: SendResult[]; error?: string }> {
  const doc = await loadReceipt(db, receiptId)
  if (!doc) return { results: [], error: 'Receipt not found.' }

  const link = signedUrl('rcpt', receiptId)
  const m = receiptIssued(doc.receipt, doc.customer, link, doc.settings.company_name)
  const related = { table: 'receipts', id: receiptId }
  if (!smsConfigured() && !doc.customer.email) return { results: [], error: NO_EMAIL }
  const results: SendResult[] = smsConfigured() ? [await notify({ channel: 'sms', to: doc.customer.phone, body: m.sms, template: 'receipt_issued', related })] : []
  if (doc.customer.email) {
    results.push(await notify({ channel: 'email', to: doc.customer.email, subject: m.subject, body: m.text, html: m.html, template: 'receipt_issued', related }))
  }
  if (results.some((r) => r.status !== 'failed')) {
    await db.from('receipts').update({ sent_at: new Date().toISOString() }).eq('id', receiptId)
  }
  return { results }
}
