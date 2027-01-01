'use server'

import { assertRole } from '@/lib/auth'
import { registerC2BUrls, simulateC2B } from '@/lib/mpesa/daraja'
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
