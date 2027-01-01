import { createAdminClient } from '@/lib/supabase/admin'
import { sendSms, smsConfigured } from './sms'
import { sendEmail, emailConfigured, type Attachment } from './email'
import { isTestAddress } from './test-address'
export { isTestAddress, smsConfigured }

// SMS is off until a provider is set up (AT_* settings). Callers skip it, so nothing is queued or reported as sent.
export const NO_EMAIL = 'Not sent: this customer has no email. Add one to their record and send again.'

export type Message = {
  channel: 'sms' | 'email'
  to: string
  subject?: string
  body: string
  html?: string
  attachments?: Attachment[]
  replyTo?: string
  template: string
  related?: { table: string; id: string }
}

export type SendResult = { channel: 'sms' | 'email'; to: string; status: 'sent' | 'logged' | 'failed'; error?: string }

// Every message goes to notification_outbox first. If the provider is configured it is
// sent and marked sent/failed; otherwise it stays "logged" so nothing is lost.
export async function notify(msg: Message): Promise<SendResult> {
  const db = createAdminClient()
  const { data: row, error } = await db
    .from('notification_outbox')
    .insert({
      channel: msg.channel,
      to_address: msg.to,
      subject: msg.subject ?? null,
      body: msg.body,
      template: msg.template,
      related_table: msg.related?.table ?? null,
      related_id: msg.related?.id ?? null,
    })
    .select('id')
    .single()
  if (error) return { channel: msg.channel, to: msg.to, status: 'failed', error: error.message }

  const configured = msg.channel === 'sms' ? smsConfigured() : emailConfigured()
  // Never really send from the test setup (NOTIFY_SEND=off), or to test addresses such as admin@terebra.local.
  const blocked = process.env.NOTIFY_SEND === 'off' || (msg.channel === 'email' && isTestAddress(msg.to))
  if (!configured || blocked) {
    console.info(`[notify:${msg.channel}] (not sent: ${blocked ? 'test address or sending off' : 'provider not configured'}) to=${msg.to} ${msg.subject ?? ''}${msg.attachments?.map((a) => ` [${a.filename}, ${a.content.length} bytes]`).join('') ?? ''}\n${msg.body}`)
    await db.from('notification_outbox').update({ status: 'logged' }).eq('id', row.id)
    return { channel: msg.channel, to: msg.to, status: 'logged' }
  }

  try {
    const ref = msg.channel === 'sms'
      ? await sendSms(msg.to, msg.body)
      : await sendEmail(msg.to, msg.subject ?? 'Terebra Agri Services', msg.body, msg.html, msg.attachments, msg.replyTo)
    await db.from('notification_outbox')
      .update({ status: 'sent', provider_ref: ref, sent_at: new Date().toISOString() })
      .eq('id', row.id)
    return { channel: msg.channel, to: msg.to, status: 'sent' }
  } catch (e) {
    const err = e instanceof Error ? e.message : String(e)
    await db.from('notification_outbox').update({ status: 'failed', error: err }).eq('id', row.id)
    return { channel: msg.channel, to: msg.to, status: 'failed', error: err }
  }
}

