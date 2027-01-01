'use server'

import { revalidatePath } from 'next/cache'
import { assertRole } from '@/lib/auth'
import { createAdminClient } from '@/lib/supabase/admin'
import { isUuid } from '@/lib/shop/http'
import { CLINIC_FIRST } from '@/lib/goals'
import { CONSULTANTS, MODES, TIMES } from '@/lib/appointments'

const ERRORS: Record<string, string> = {
  date: 'Choose a day from tomorrow, within the next 6 months.',
  too_many: 'You have 2 appointments waiting for payment. Pay for one of them first.',
  no_fee: 'Booking is closed at the moment. Call us on +254 726 535597.',
  not_found: 'Something is wrong with this booking. Refresh the page.',
}

// Saves the appointment and its fee. It counts as booked once the fee is paid.
export async function bookAppointment(b: { key: string; consultant: string; mode: string; date: string; time: string; purpose: string }): Promise<{ error: string } | { invoiceId: string }> {
  const me = await assertRole('customer')
  if (typeof me === 'string') return { error: me }
  const who = CONSULTANTS.find((c) => c.key === b?.consultant)
  if (!me.customer_id || !isUuid(b?.key) || !who || !MODES.some((m) => m.key === b.mode)) return { error: ERRORS.not_found }
  if (!/^\d{4}-\d{2}-\d{2}$/.test(b.date) || !(TIMES as readonly string[]).includes(b.time)) return { error: 'Choose a day and a time.' }
  const at = new Date(`${b.date}T${b.time}:00+03:00`)
  if (Number.isNaN(at.getTime())) return { error: 'Choose a day and a time.' }

  const db = createAdminClient()
  if ((await db.rpc('clinic_first', { p_customer: me.customer_id })).data !== false) return { error: CLINIC_FIRST }
  await db.rpc('expire_web_orders')                       // old unpaid bookings stop counting
  const { data, error } = await db.rpc('book_appointment', {
    p_customer: me.customer_id, p_key: b.key, p_practitioner: who.name, p_mode: b.mode, p_at: at.toISOString(),
    p_notes: String(b.purpose ?? '').trim().slice(0, 1000),
  })
  if (error || !data) {
    const code = /BOOK:([a-z_]+)/.exec(error?.message ?? '')?.[1]
    if (!code) console.error('[portal book]', error?.message)
    return { error: ERRORS[code ?? ''] ?? 'Something went wrong. Try again.' }
  }
  revalidatePath('/portal', 'layout')
  return { invoiceId: data as string }
}
