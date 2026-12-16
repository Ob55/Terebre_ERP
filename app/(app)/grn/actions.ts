'use server'

import { revalidatePath } from 'next/cache'
import { redirect } from 'next/navigation'
import { assertRole } from '@/lib/auth'
import { createClient } from '@/lib/supabase/server'
import { friendly } from '@/lib/errors'
import { readManual } from '@/lib/manual'
import type { ActionState } from '@/lib/types'

export async function postGrn(_: ActionState, f: FormData): Promise<ActionState> {
  const me = await assertRole('admin', 'lead')
  if (typeof me === 'string') return { error: me }
  const po_id = String(f.get('po_id'))
  const lines = [...f.entries()]
    .filter(([k]) => k.startsWith('qty:'))
    .map(([k, v]) => ({ po_line_id: k.slice(4), qty: Number(v || 0) }))
    .filter((l) => l.qty > 0)
  if (!lines.length) return { error: 'Enter the quantity received for at least one line.' }
  const supabase = await createClient()
  const { data, error } = await supabase.rpc('post_grn', {
    p: { po_id, lines, notes: String(f.get('notes') ?? '').trim() || null, ...readManual(f) },
  })
  if (error) return { error: friendly(error) }
  revalidatePath(`/purchase-orders/${po_id}`)
  revalidatePath('/grn')
  revalidatePath('/inventory')
  redirect(`/grn/${data.grn_id}?new=1`)
}
