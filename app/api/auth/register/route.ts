import { NextRequest, NextResponse } from 'next/server'
import { createAdminClient } from '@/lib/supabase/admin'
import { createClient } from '@/lib/supabase/server'
import { friendly } from '@/lib/errors'
import { checkDetails, readHealth } from '@/lib/patient'

// Last step of patient sign-up, after the emailed code is accepted. The person is whoever the session says,
// never an id in the request. It only finishes a self-made account that has no role yet, so it can never
// change a staff, supplier or existing patient account. 409 means "nothing to finish here".
export async function POST(req: NextRequest) {
  const body = await req.json().catch(() => null) as { health?: unknown; consent?: unknown; referral_source?: string } | null
  const fail = (error: string, status = 400) => NextResponse.json({ error }, { status })

  const { data } = await (await createClient()).auth.getUser()
  const user = data.user
  if (!user?.email || !user.email_confirmed_at) return fail('Confirm your email first.', 401)

  const notPending = () => fail('This account is already set up. Sign in instead.', 409)
  if (user.app_metadata?.app_role || user.invited_at) return notPending()
  const db = createAdminClient()
  const { data: pending } = await db.from('profiles').select('id')
    .eq('id', user.id).eq('role', 'viewer').eq('active', false).is('customer_id', null).maybeSingle()
  if (!pending) return notPending()

  const m = user.user_metadata ?? {}
  const text = (v: unknown, max: number) => (typeof v === 'string' ? v.trim().slice(0, max) : '')
  const details = {
    full_name: text(m.full_name, 150), phone: text(m.phone, 30), date_of_birth: text(m.date_of_birth, 10),
    gender: text(m.gender, 20), location: text(m.location, 150),
  }
  const problem = checkDetails(details)
  if (problem) return fail(problem)

  const referral = typeof body?.referral_source === 'string' ? body.referral_source.trim().slice(0, 100) : undefined
  const custRow: Record<string, unknown> = { ...details, email: user.email, type: 'individual' }
  if (referral) custRow.referral_source = referral
  const { data: customer, error } = await db.from('customers')
    .insert(custRow).select('id').single()
  if (error) return fail(friendly(error))

  // Conditional, so two requests at once cannot both win and a role set meanwhile is never overwritten.
  const { data: won, error: pErr } = await db.from('profiles')
    .update({ full_name: details.full_name, phone: details.phone, role: 'customer', customer_id: customer.id, active: true })
    .eq('id', user.id).eq('role', 'viewer').eq('active', false).is('customer_id', null).select('id')
  if (pErr || !won?.length) {
    await db.from('customers').delete().eq('id', customer.id)   // the row made just above
    return pErr ? fail('Could not complete registration. Try again.', 500) : notPending()
  }
  const { error: mErr } = await db.auth.admin.updateUserById(user.id, { app_metadata: { app_role: 'customer', customer_id: customer.id } })
  if (mErr) console.error('[register] role not saved in the login token; the profile is used instead:', mErr.message)

  // Missing when the person came back later to confirm: the portal then asks for it.
  let conditionSaved = false
  const health = readHealth(body?.health)
  if ('row' in health && body?.consent === true) {
    const { error: cErr } = await db.from('patient_conditions')
      .insert({ customer_id: customer.id, ...health.row, consent_at: new Date().toISOString() })
    if (cErr) console.error('[register] condition not saved:', cErr.code)
    conditionSaved = !cErr
  }
  return NextResponse.json({ ok: true, conditionSaved })
}
