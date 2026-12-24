import { NextRequest, NextResponse } from 'next/server'
import { createAdminClient } from '@/lib/supabase/admin'

export async function POST(req: NextRequest) {
  const { userId, fullName, phone, email } = await req.json()
  if (!userId || !fullName || !phone || !email) {
    return NextResponse.json({ error: 'Missing fields.' }, { status: 400 })
  }

  const db = createAdminClient()

  const { data: customer, error: custErr } = await db.from('customers').insert({
    full_name: fullName,
    phone,
    email,
    type: 'individual',
  }).select('id').single()

  if (custErr) {
    return NextResponse.json({ error: custErr.message }, { status: 500 })
  }

  const { error: profErr } = await db.from('profiles').upsert({
    id: userId,
    full_name: fullName,
    email,
    phone,
    role: 'customer',
    customer_id: customer.id,
  })

  if (profErr) {
    return NextResponse.json({ error: profErr.message }, { status: 500 })
  }

  await db.auth.admin.updateUserById(userId, {
    app_metadata: { app_role: 'customer', customer_id: customer.id },
  })

  return NextResponse.json({ ok: true, customerId: customer.id })
}
