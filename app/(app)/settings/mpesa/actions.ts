'use server'

import { assertRole } from '@/lib/auth'
import { callbackUrl, registerC2BUrls, registerPaybill, simulateC2B } from '@/lib/mpesa/daraja'
import { revalidatePath } from 'next/cache'
import { createClient } from '@/lib/supabase/server'
import type { ActionState } from '@/lib/types'

export async function registerUrls(): Promise<ActionState> {
  const me = await assertRole('admin')
  if (typeof me === 'string') return { error: me }
  try {
    const r = await registerC2BUrls()
    return { ok: `Registered: ${String(r.ResponseDescription ?? 'success')}` }
  } catch (e) {
    return { error: e instanceof Error ? e.message : String(e) }
  }
}

export async function simulatePayment(_: ActionState, f: FormData): Promise<ActionState> {
  const me = await assertRole('admin')
  if (typeof me === 'string') return { error: me }
  try {
    const r = await simulateC2B(Number(f.get('amount')), String(f.get('bill_ref') ?? ''))
    return { ok: `Sandbox accepted the payment: ${String(r.ResponseDescription ?? 'ok')}. It appears under Payments once Safaricom calls back.` }
  } catch (e) {
    return { error: e instanceof Error ? e.message : String(e) }
  }
}

export async function connectPaybill(_: ActionState, f: FormData): Promise<ActionState> {
  const me = await assertRole('admin')
  if (typeof me === 'string') return { error: me }
  const supabase = await createClient()
  if (f.get('off')) {
    const { error } = await supabase.from('settings').update({ paybill_auto_at: null }).eq('id', 1)
    revalidatePath('/settings/mpesa')
    return error ? { error: error.message } : { ok: 'Off. Staff confirm codes under Payments > To confirm.' }
  }
  const key = String(f.get('key') ?? '').trim(), secret = String(f.get('secret') ?? '').trim()
  if (!key || !secret) return { error: 'Enter the consumer key and the consumer secret.' }
  const { data: st } = await supabase.from('settings').select('paybill_no').eq('id', 1).single()
  if (!st?.paybill_no) return { error: 'Add the paybill number in Settings first.' }
  if (process.env.VERCEL && !callbackUrl('c2b/confirmation').startsWith('https://')) return { error: 'MPESA_PUBLIC_URL must be this ERP’s https address.' }
  try {
    await registerPaybill(st.paybill_no, key, secret)
  } catch (e) {
    return { error: e instanceof Error ? e.message : String(e) }
  }
  const { error } = await supabase.from('settings').update({ paybill_auto_at: new Date().toISOString() }).eq('id', 1)
  if (error) return { error: `Safaricom accepted it, but saving failed: ${error.message}` }
  revalidatePath('/settings/mpesa')
  return { ok: `Paybill ${st.paybill_no} is connected. Codes are now checked by the system.` }
}
