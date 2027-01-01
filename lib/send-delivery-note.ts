import type { SupabaseClient } from '@supabase/supabase-js'
import { loadDeliveryNote } from '@/lib/data/delivery-note'
import { signedUrl } from '@/lib/links'
import { NO_EMAIL, notify, smsConfigured, type SendResult } from '@/lib/notify'
import { deliveryNoteIssued } from '@/lib/notify/templates'

export async function sendDeliveryNote(db: SupabaseClient, dnId: string): Promise<{ results: SendResult[]; error?: string }> {
  const doc = await loadDeliveryNote(db, dnId)
  if (!doc) return { results: [], error: 'Delivery note not found.' }

  const link = signedUrl('dn', dnId)
  const m = deliveryNoteIssued(doc.dn, doc.customer, link, doc.settings.company_name)
  const related = { table: 'delivery_notes', id: dnId }
  if (!smsConfigured() && !doc.customer.email) return { results: [], error: NO_EMAIL }
  const results: SendResult[] = smsConfigured() ? [await notify({ channel: 'sms', to: doc.customer.phone, body: m.sms, template: 'delivery_note_issued', related })] : []
  if (doc.customer.email) {
    results.push(await notify({ channel: 'email', to: doc.customer.email, subject: m.subject, body: m.text, html: m.html, template: 'delivery_note_issued', related }))
  }
  if (results.some((r) => r.status !== 'failed')) {
    await db.from('delivery_notes').update({ sent_at: new Date().toISOString() }).eq('id', dnId)
  }
  return { results }
}
