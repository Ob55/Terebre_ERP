'use server'

import { revalidatePath } from 'next/cache'
import { assertRole } from '@/lib/auth'
import { createAdminClient } from '@/lib/supabase/admin'
import { CLINIC_FIRST } from '@/lib/goals'
import { isKenyanMobile, normalizePhone } from '@/lib/phone'
import { isUuid, paymentsReady } from '@/lib/shop/http'
import { payState, sendPortalPrompt, type PayState } from '@/lib/mpesa/portal'

const ERRORS: Record<string, string> = {
  not_found: 'We could not find this invoice.',
  cancelled: 'This invoice was cancelled, so there is nothing to pay.',
  paid: 'This is already paid. Thank you.',
  too_large: 'This is above the M-Pesa limit of Ksh 250,000. Call us to pay.',
  waiting: 'A prompt is already on its way. Check your phone.',
  too_many_prompts: 'Too many prompts. Wait 10 minutes, or pay with the Paybill below.',
  prompt_failed: 'M-Pesa did not accept the request. Try again, or pay with the Paybill below.',
}

// Both act only on invoices of the patient who is signed in.
export async function payNow(invoiceId: string, typedPhone: string): Promise<{ error?: string }> {
  const me = await assertRole('customer')
  if (typeof me === 'string') return { error: me }
  const phone = normalizePhone(String(typedPhone ?? ''))
  if (!isUuid(invoiceId) || !me.customer_id) return { error: ERRORS.not_found }
  if (!isKenyanMobile(phone)) return { error: 'Enter a Safaricom number, e.g. 0712 345 678.' }
  if (!paymentsReady()) return { error: 'M-Pesa prompts are not available now. Pay with the Paybill below.' }
  const db = createAdminClient()
  if ((await db.rpc('clinic_first', { p_customer: me.customer_id })).data !== false) return { error: CLINIC_FIRST }
  const code = await sendPortalPrompt(db, me.customer_id, invoiceId, phone)
  return code ? { error: ERRORS[code] ?? 'Something went wrong. Try again.' } : {}
}

export async function checkPayment(invoiceId: string): Promise<PayState | null> {
  const me = await assertRole('customer')
  if (typeof me === 'string' || !me.customer_id || !isUuid(invoiceId)) return null
  const state = await payState(createAdminClient(), me.customer_id, invoiceId)
  if (state?.state === 'paid') revalidatePath('/portal', 'layout')
  return state
}
