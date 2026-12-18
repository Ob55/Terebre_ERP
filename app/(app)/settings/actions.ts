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

  // Check every prefix before writing anything, so a bad one never leaves a half-saved page.
  const prefixes: [string, string][] = []
  for (const [key, value] of f.entries()) {
    if (!key.startsWith('prefix:')) continue
    const prefix = String(value).trim().toUpperCase()
    if (!/^[A-Z]{1,6}$/.test(prefix)) return { error: `Prefix "${prefix}" must be 1 to 6 letters.` }
    prefixes.push([key.slice(7), prefix])
  }

  const supabase = await createClient()

  // Logo: upload a new one, keep the current one, or remove it.
  let logo: { logo_url?: string | null } = {}
  const file = f.get('logo')
  if (file instanceof File && file.size > 0) {
    if (!['image/png', 'image/jpeg'].includes(file.type)) return { error: 'The logo must be a PNG or JPG image.' }
    if (file.size > 1024 * 1024) return { error: 'The logo must be under 1 MB.' }
    const path = `logo-${Date.now()}.${file.type === 'image/png' ? 'png' : 'jpg'}`
    const { error: upErr } = await supabase.storage.from('branding').upload(path, file, { contentType: file.type })
    if (upErr) return { error: `Logo upload failed: ${upErr.message}` }
    logo = { logo_url: supabase.storage.from('branding').getPublicUrl(path).data.publicUrl }
  } else if (f.get('remove_logo') === 'on') {
    logo = { logo_url: null }
  }

  const { error } = await supabase.from('settings').update({
    ...logo,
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

  for (const [kind, prefix] of prefixes) {
    const { error: e } = await supabase.from('doc_kinds').update({ prefix }).eq('kind', kind)
    if (e) return { error: e.message }
  }

  revalidatePath('/settings')
  return { ok: 'Settings saved.' }
}
