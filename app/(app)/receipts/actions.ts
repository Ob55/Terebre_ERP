'use server'

import { revalidatePath } from 'next/cache'
import { assertRole } from '@/lib/auth'
import { createClient } from '@/lib/supabase/server'
import { sendReceipt } from '@/lib/send-receipt'
import { describeSend } from '@/lib/send-invoice'
import type { ActionState } from '@/lib/types'

export async function resendReceipt(_: ActionState, f: FormData): Promise<ActionState> {
  const me = await assertRole('admin', 'lead')
  if (typeof me === 'string') return { error: me }
  const id = String(f.get('receipt_id'))
  const r = await sendReceipt(await createClient(), id)
  revalidatePath(`/receipts/${id}`)
  revalidatePath('/receipts')
  if (r.error) return { error: r.error }
  const failed = r.results.filter((x) => x.status === 'failed')
  return failed.length ? { error: describeSend(r.results) } : { ok: describeSend(r.results) }
}
