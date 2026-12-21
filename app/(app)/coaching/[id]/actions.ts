'use server'

import { assertRole } from '@/lib/auth'
import { createClient } from '@/lib/supabase/server'
import { friendly } from '@/lib/errors'
import type { ActionState } from '@/lib/types'
import { revalidatePath } from 'next/cache'

export async function sendCoachMessage(_: ActionState, f: FormData): Promise<ActionState> {
  await assertRole('admin', 'lead', 'care')
  const supabase = await createClient()
  const customerId = f.get('customer_id')?.toString()
  const body = f.get('body')?.toString()
  if (!customerId || !body) return { error: 'Message body is required' }

  const { data: { user } } = await supabase.auth.getUser()
  const { error } = await supabase.from('coach_messages').insert({
    customer_id: customerId,
    sender_id: user?.id,
    direction: 'outbound',
    body,
  })
  if (error) return { error: friendly(error) }
  revalidatePath(`/coaching/${customerId}`)
  return { ok: 'Message sent' }
}
