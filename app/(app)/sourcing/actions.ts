'use server'

import { revalidatePath } from 'next/cache'
import { redirect } from 'next/navigation'
import { assertRole } from '@/lib/auth'
import { createClient } from '@/lib/supabase/server'
import { friendly } from '@/lib/errors'
import type { ActionState } from '@/lib/types'

export async function createLot(_: ActionState, f: FormData): Promise<ActionState> {
  const me = await assertRole('admin', 'lead')
  if (typeof me === 'string') return { error: me }

  const lotNo = String(f.get('lot_no') ?? '').trim()
  const herbName = String(f.get('herb_name') ?? '').trim()
  if (!lotNo) return { error: 'Enter a lot number.' }
  if (!herbName) return { error: 'Enter the herb name.' }

  const supabase = await createClient()
  const { data, error } = await supabase.from('herb_lots').insert({
    lot_no: lotNo, herb_name: herbName,
    farm_name: String(f.get('farm_name') ?? '').trim() || null,
    farm_location: String(f.get('farm_location') ?? '').trim() || null,
    plot_reference: String(f.get('plot_reference') ?? '').trim() || null,
    harvest_date: String(f.get('harvest_date') ?? '') || null,
    dried_date: String(f.get('dried_date') ?? '') || null,
    qty_kg: f.get('qty_kg') ? Number(f.get('qty_kg')) : null,
    supplier_id: String(f.get('supplier_id') ?? '') || null,
    organic_certified: f.get('organic_certified') === 'on',
  }).select('id').single()
  if (error) return { error: friendly(error) }
  revalidatePath('/sourcing')
  redirect(`/sourcing/${data.id}`)
}

export async function updateLot(_: ActionState, f: FormData): Promise<ActionState> {
  const me = await assertRole('admin', 'lead')
  if (typeof me === 'string') return { error: me }

  const id = String(f.get('id'))
  const supabase = await createClient()
  const { error } = await supabase.from('herb_lots').update({
    lot_no: String(f.get('lot_no') ?? '').trim(),
    herb_name: String(f.get('herb_name') ?? '').trim(),
    farm_name: String(f.get('farm_name') ?? '').trim() || null,
    farm_location: String(f.get('farm_location') ?? '').trim() || null,
    plot_reference: String(f.get('plot_reference') ?? '').trim() || null,
    harvest_date: String(f.get('harvest_date') ?? '') || null,
    dried_date: String(f.get('dried_date') ?? '') || null,
    qty_kg: f.get('qty_kg') ? Number(f.get('qty_kg')) : null,
    supplier_id: String(f.get('supplier_id') ?? '') || null,
    organic_certified: f.get('organic_certified') === 'on',
  }).eq('id', id)
  if (error) return { error: friendly(error) }
  revalidatePath(`/sourcing/${id}`)
  revalidatePath('/sourcing')
  return { ok: 'Saved.' }
}
