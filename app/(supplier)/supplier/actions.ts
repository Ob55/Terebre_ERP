'use server'

import { revalidatePath } from 'next/cache'
import { redirect } from 'next/navigation'
import { assertRole } from '@/lib/auth'
import { createClient } from '@/lib/supabase/server'
import { friendly } from '@/lib/errors'
import { submitSupplierInvoice } from '@/lib/supplier-invoice'
import type { ActionState } from '@/lib/types'

const MOVES = ['accepted', 'rejected', 'in_production', 'ready']

export async function supplierSetPoStatus(_: ActionState, f: FormData): Promise<ActionState> {
  const me = await assertRole('supplier')
  if (typeof me === 'string') return { error: me }
  const id = String(f.get('po_id'))
  const status = String(f.get('status'))
  if (!MOVES.includes(status)) return { error: 'That change is not allowed.' }
  const reason = String(f.get('reason') ?? '').trim() || null
  if (status === 'rejected' && !reason) return { error: 'Tell Terebra why you are rejecting this order.' }
  const { error } = await (await createClient()).rpc('set_po_status', { p_po: id, p_status: status, p_reason: reason })
  if (error) return { error: friendly(error) }
  revalidatePath(`/supplier/po/${id}`)
  revalidatePath('/supplier')
  return { ok: 'Updated. Terebra has been notified.' }
}

export async function supplierSubmitInvoice(_: ActionState, f: FormData): Promise<ActionState> {
  const me = await assertRole('supplier')
  if (typeof me === 'string') return { error: me }
  const r = await submitSupplierInvoice(await createClient(), f, { asAdmin: false })
  if ('error' in r) return { error: r.error }
  revalidatePath('/supplier')
  redirect(`/supplier?invoiced=${encodeURIComponent(r.inv_no)}`)
}
