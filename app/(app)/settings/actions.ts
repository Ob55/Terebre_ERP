'use server'

import { revalidatePath } from 'next/cache'
import { assertRole } from '@/lib/auth'
import { createClient } from '@/lib/supabase/server'
import type { ActionState } from '@/lib/types'

const text = (f: FormData, k: string) => String(f.get(k) ?? '').trim() || null

export async function saveSettings(_: ActionState, f: FormData): Promise<ActionState> {
  const me = await assertRole('admin')
  if (typeof me === 'string') return { error: me }

  const customerTerms = Number(f.get('customer_terms_days'))
  const supplierTerms = Number(f.get('supplier_terms_days'))
  if (!Number.isInteger(customerTerms) || customerTerms < 0) return { error: 'Customer terms must be whole days.' }
  if (!Number.isInteger(supplierTerms) || supplierTerms < 0) return { error: 'Supplier terms must be whole days.' }
  const reminderDays = String(f.get('reminder_days') ?? '')
    .split(',').map((s) => s.trim()).filter(Boolean).map(Number)
  if (reminderDays.some((n) => !Number.isInteger(n))) {
    return { error: 'Reminder days must be whole numbers separated by commas, e.g. -2, 0, 3.' }
  }
  const paybill = text(f, 'paybill_no')
  if (paybill && !/^\d{5,7}$/.test(paybill)) return { error: 'The paybill number should be 5 to 7 digits.' }

  const supabase = await createClient()
  const { error } = await supabase.from('settings').update({
    company_name: text(f, 'company_name') ?? 'Terebra Agri Services Limited',
    address: text(f, 'address'),
    phone: text(f, 'phone'),
    email: text(f, 'email'),
    kra_pin: text(f, 'kra_pin'),
    paybill_no: paybill,
    customer_terms_days: customerTerms,
    supplier_terms_days: supplierTerms,
    reminder_days: reminderDays,
    default_supplier_id: text(f, 'default_supplier_id'),
    invoice_footer: text(f, 'invoice_footer'),
    vat_registered: f.get('vat_registered') === 'on',
  }).eq('id', 1)
  if (error) return { error: error.message }

  // Document prefixes
  for (const [key, value] of f.entries()) {
    if (!key.startsWith('prefix:')) continue
    const prefix = String(value).trim().toUpperCase()
    if (!/^[A-Z]{1,6}$/.test(prefix)) return { error: `Prefix "${prefix}" must be 1 to 6 letters.` }
    const { error: e } = await supabase.from('doc_kinds').update({ prefix }).eq('kind', key.slice(7))
    if (e) return { error: e.message }
  }

  revalidatePath('/settings')
  return { ok: 'Settings saved.' }
}
