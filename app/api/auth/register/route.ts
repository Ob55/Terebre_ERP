import { NextRequest, NextResponse } from 'next/server'
import { createAdminClient } from '@/lib/supabase/admin'

const FRESH_MS = 60 * 60_000

// Last step of customer sign-up. The caller has no session yet (the email may still need confirming), so the
// request proves nothing: it may only finish a brand-new, self-made account that has no role, and everything
// except the id is read from that account. It can never change a staff, supplier or existing customer account.
export async function POST(req: NextRequest) {
  const { userId } = await req.json().catch(() => ({}))
  const refuse = () => NextResponse.json({ error: 'Could not complete registration. If you already have an account, sign in instead.' }, { status: 400 })
  if (typeof userId !== 'string') return refuse()

  const db = createAdminClient()
  const { data } = await db.auth.admin.getUserById(userId)
  const user = data?.user
  if (!user?.email || user.app_metadata?.app_role || user.invited_at || Date.now() - Date.parse(user.created_at) > FRESH_MS) return refuse()
  const { data: pending } = await db.from('profiles').select('id')
    .eq('id', userId).eq('role', 'viewer').is('customer_id', null).maybeSingle()
  if (!pending) return refuse()

  const text = (v: unknown, max: number) => (typeof v === 'string' ? v.trim().slice(0, max) : '')
  const fullName = text(user.user_metadata?.full_name, 100), phone = text(user.user_metadata?.phone, 30)
  if (!fullName || !phone) return NextResponse.json({ error: 'Enter your name and phone number.' }, { status: 400 })

  const { data: customer, error } = await db.from('customers')
    .insert({ full_name: fullName, phone, email: user.email, type: 'individual' }).select('id').single()
  if (error) return NextResponse.json({ error: error.message }, { status: 400 })

  // Conditional, so two requests at once cannot both win and a role set meanwhile is never overwritten.
  const { data: won, error: pErr } = await db.from('profiles')
    .update({ full_name: fullName, phone, role: 'customer', customer_id: customer.id, active: true })
    .eq('id', userId).eq('role', 'viewer').is('customer_id', null).select('id')
  if (pErr || !won?.length) {
    await db.from('customers').delete().eq('id', customer.id)   // the row made just above
    return refuse()
  }
  const { error: mErr } = await db.auth.admin.updateUserById(userId, { app_metadata: { app_role: 'customer', customer_id: customer.id } })
  if (mErr) console.error('[register] role not saved in the login token; the profile is used instead:', mErr.message)
  return NextResponse.json({ ok: true })
}
