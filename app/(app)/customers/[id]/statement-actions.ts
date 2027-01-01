'use server'

import { assertRole } from '@/lib/auth'
import { createClient } from '@/lib/supabase/server'
import { signedUrl } from '@/lib/links'
import { NO_EMAIL, notify, smsConfigured, type SendResult } from '@/lib/notify'
import { statementRange } from '@/lib/pdf/response'
import type { ActionState } from '@/lib/types'

export async function sendStatement(_: ActionState, f: FormData): Promise<ActionState> {
  const me = await assertRole('admin', 'lead')
  if (typeof me === 'string') return { error: me }
  const id = String(f.get('customer_id'))
  const { from, to } = statementRange(String(f.get('from') ?? ''), String(f.get('to') ?? ''))
  const supabase = await createClient()
  const [{ data: c }, { data: st }] = await Promise.all([
    supabase.from('customers').select('full_name, phone, email').eq('id', id).single(),
    supabase.from('settings').select('company_name').eq('id', 1).single(),
  ])
  if (!c) return { error: 'Customer not found.' }
  const link = signedUrl('stm', id, `${from}_${to}`)
  const company = st?.company_name ?? 'Terebra Agri Services'
  if (!smsConfigured() && !c.email) return { error: NO_EMAIL }
  const results: SendResult[] = smsConfigured() ? [await notify({
    channel: 'sms', to: c.phone, template: 'statement', related: { table: 'customers', id },
    body: `${company}: Hi ${c.full_name.split(' ')[0]}, your statement for ${from} to ${to}: ${link}`,
  })] : []
  if (c.email) {
    results.push(await notify({
      channel: 'email', to: c.email, template: 'statement', related: { table: 'customers', id },
      subject: `Your statement from ${company}`,
      body: `Dear ${c.full_name},\n\nYour statement for ${from} to ${to} is here: ${link}\n\nThank you,\n${company}`,
    }))
  }
  const failed = results.filter((r) => r.status === 'failed')
  if (failed.length) return { error: `Could not send: ${failed.map((r) => `${r.channel} (${r.error})`).join(', ')}` }
  const logged = results.every((r) => r.status === 'logged')
  return { ok: logged ? 'Statement queued (SMS/email not configured yet, saved to the outbox).' : 'Statement sent.' }
}
