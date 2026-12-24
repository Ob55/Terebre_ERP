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

  const quoteValidity = Number(f.get('quote_validity_days') || 14)
  if (!Number.isInteger(quoteValidity) || quoteValidity < 1) return { error: 'Quote validity must be at least 1 day.' }

  async function uploadImage(fieldName: string, removeField: string, folder: string, currentUrl: string | null) {
    const file = f.get(fieldName)
    if (file instanceof File && file.size > 0) {
      if (!['image/png', 'image/jpeg'].includes(file.type)) return { error: `${fieldName} must be PNG or JPG.` as const }
      if (file.size > 1024 * 1024) return { error: `${fieldName} must be under 1 MB.` as const }
      const path = `${fieldName}-${Date.now()}.${file.type === 'image/png' ? 'png' : 'jpg'}`
      const { error: upErr } = await supabase.storage.from(folder).upload(path, file, { contentType: file.type })
      if (upErr) return { error: `Upload failed: ${upErr.message}` as const }
      return { url: supabase.storage.from(folder).getPublicUrl(path).data.publicUrl }
    }
    if (f.get(removeField) === 'on') return { url: null }
    return { url: currentUrl }
  }

  const logoResult = await uploadImage('logo', 'remove_logo', 'branding', null)
  if ('error' in logoResult) return { error: logoResult.error }
  const sigResult = await uploadImage('signature', 'remove_signature', 'branding', null)
  if ('error' in sigResult) return { error: sigResult.error }
  const stampResult = await uploadImage('stamp', 'remove_stamp', 'branding', null)
  if ('error' in stampResult) return { error: stampResult.error }

  const updates: Record<string, unknown> = {
    company_name: text(f, 'company_name') ?? 'Terebra Agri Services Limited',
    postal_address: text(f, 'postal_address'),
    physical_address: text(f, 'physical_address'),
    phone: text(f, 'phone'),
    email: text(f, 'email'),
    website: text(f, 'website'),
    company_reg: text(f, 'company_reg'),
    kra_pin: text(f, 'kra_pin'),
    tax_status_line: text(f, 'tax_status_line'),
    paybill_no: paybill,
    mpesa_account_no: text(f, 'mpesa_account_no'),
    bank_name: text(f, 'bank_name'),
    bank_branch: text(f, 'bank_branch'),
    account_name: text(f, 'account_name'),
    account_number: text(f, 'account_number'),
    swift_code: text(f, 'swift_code'),
    customer_terms_days: customerTerms,
    supplier_terms_days: supplierTerms,
    quote_validity_days: quoteValidity,
    reminder_days: reminderDays,
    default_supplier_id: text(f, 'default_supplier_id'),
    invoice_footer: text(f, 'invoice_footer'),
    vat_registered: f.get('vat_registered') === 'on',
    shop_open: f.get('shop_open') === 'on',
    address: text(f, 'postal_address') ?? text(f, 'address'),
  }
  if (logoResult.url !== undefined) updates.logo_url = logoResult.url
  if (sigResult.url !== undefined) updates.signature_url = sigResult.url
  if (stampResult.url !== undefined) updates.stamp_url = stampResult.url

  const { error } = await supabase.from('settings').update(updates).eq('id', 1)
  if (error) return { error: error.message }

  for (const [kind, prefix] of prefixes) {
    const { error: e } = await supabase.from('doc_kinds').update({ prefix }).eq('kind', kind)
    if (e) return { error: e.message }
  }

  revalidatePath('/settings')
  return { ok: 'Settings saved.' }
}
