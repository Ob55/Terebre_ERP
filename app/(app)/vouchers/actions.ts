'use server'

import { assertRole } from '@/lib/auth'
import { createClient } from '@/lib/supabase/server'
import { friendly } from '@/lib/errors'
import type { ActionState } from '@/lib/types'
import { revalidatePath } from 'next/cache'
import { redirect } from 'next/navigation'

export async function createVoucher(_: ActionState, f: FormData): Promise<ActionState> {
  await assertRole('admin', 'lead', 'finance')
  const supabase = await createClient()
  const value = Number(f.get('value'))
  if (!value || value <= 0) return { error: 'Value must be positive' }

  const { error } = await supabase.from('gift_vouchers').insert({
    original_value: value,
    balance: value,
    buyer_customer_id: f.get('buyer_customer_id')?.toString() || null,
    recipient_name: f.get('recipient_name')?.toString() || null,
    recipient_email: f.get('recipient_email')?.toString() || null,
    recipient_phone: f.get('recipient_phone')?.toString() || null,
    message: f.get('message')?.toString() || null,
  })
  if (error) return { error: friendly(error) }
  revalidatePath('/vouchers')
  redirect('/vouchers')
}

export async function redeemVoucher(_: ActionState, f: FormData): Promise<ActionState> {
  await assertRole('admin', 'lead', 'finance')
  const supabase = await createClient()
  const code = f.get('code')?.toString()?.toUpperCase()
  const customerId = f.get('customer_id')?.toString()
  if (!code) return { error: 'Enter a voucher code' }
  if (!customerId) return { error: 'Select a customer' }

  const { data: voucher } = await supabase.from('gift_vouchers')
    .select('id, balance, status, expires_at')
    .eq('code', code).single()
  if (!voucher) return { error: 'Voucher not found' }
  if (voucher.status !== 'active') return { error: `Voucher is ${voucher.status}` }
  if (new Date(voucher.expires_at) < new Date()) return { error: 'Voucher has expired' }
  if (voucher.balance <= 0) return { error: 'Voucher has no balance' }

  const { error } = await supabase.from('gift_vouchers').update({
    status: 'redeemed',
    balance: 0,
    redeemed_at: new Date().toISOString(),
    redeemed_by: customerId,
  }).eq('id', voucher.id)
  if (error) return { error: friendly(error) }
  revalidatePath('/vouchers')
  return { ok: `Voucher ${code} redeemed (KES ${voucher.balance})` }
}

export async function cancelVoucher(id: string): Promise<void> {
  await assertRole('admin')
  const supabase = await createClient()
  await supabase.from('gift_vouchers').update({ status: 'cancelled' }).eq('id', id)
  revalidatePath('/vouchers')
}

export async function createBulkVouchers(_: ActionState, f: FormData): Promise<ActionState> {
  await assertRole('admin', 'lead', 'finance')
  const supabase = await createClient()
  const quantity = Number(f.get('quantity'))
  const value = Number(f.get('value'))
  const companyName = f.get('company_name')?.toString()
  if (!quantity || quantity <= 0 || quantity > 500) return { error: 'Quantity must be 1-500' }
  if (!value || value <= 0) return { error: 'Value must be positive' }
  if (!companyName) return { error: 'Company name required' }

  const { data: order, error: orderErr } = await supabase.from('corporate_voucher_orders').insert({
    company_name: companyName,
    contact_name: f.get('contact_name')?.toString() || null,
    contact_email: f.get('contact_email')?.toString() || null,
    contact_phone: f.get('contact_phone')?.toString() || null,
    quantity,
    voucher_value: value,
    total_amount: quantity * value,
    status: 'issued',
  }).select('id').single()
  if (orderErr) return { error: friendly(orderErr) }

  const vouchers = Array.from({ length: quantity }, () => ({
    original_value: value,
    balance: value,
    corporate_order_id: order.id,
  }))
  const { error } = await supabase.from('gift_vouchers').insert(vouchers)
  if (error) return { error: friendly(error) }

  revalidatePath('/vouchers')
  return { ok: `${quantity} vouchers created for ${companyName}` }
}
