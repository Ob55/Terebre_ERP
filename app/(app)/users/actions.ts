'use server'

import { revalidatePath } from 'next/cache'
import { assertRole } from '@/lib/auth'
import { createAdminClient } from '@/lib/supabase/admin'
import type { ActionState, Role } from '@/lib/types'

const ROLES: Role[] = ['admin', 'lead', 'supplier', 'viewer', 'care']

function parseRole(form: FormData) {
  const role = String(form.get('role') ?? '') as Role
  const supplierId = String(form.get('supplier_id') ?? '') || null
  if (!ROLES.includes(role)) return { error: 'Choose a role.' }
  if (role === 'supplier' && !supplierId) return { error: 'A supplier user must be linked to a supplier.' }
  return { role, supplierId: role === 'supplier' ? supplierId : null }
}

export async function inviteUser(_: ActionState, form: FormData): Promise<ActionState> {
  const me = await assertRole('admin')
  if (typeof me === 'string') return { error: me }

  const email = String(form.get('email') ?? '').trim().toLowerCase()
  const fullName = String(form.get('full_name') ?? '').trim()
  if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) return { error: 'Enter a valid email address.' }
  if (!fullName) return { error: 'Enter the person’s name.' }
  const parsed = parseRole(form)
  if ('error' in parsed) return { error: parsed.error }

  const admin = createAdminClient()
  const { data, error } = await admin.auth.admin.inviteUserByEmail(email, {
    data: { full_name: fullName },
    redirectTo: `${process.env.NEXT_PUBLIC_SITE_URL}/auth/set-password`,
  })
  if (error) return { error: error.message }

  const userId = data.user.id
  const { error: mErr } = await admin.auth.admin.updateUserById(userId, {
    app_metadata: { app_role: parsed.role, supplier_id: parsed.supplierId },
  })
  if (mErr) return { error: `Invite sent, but the role was not saved: ${mErr.message}. Set it again in the list below.` }
  const { error: pErr } = await admin
    .from('profiles')
    .update({ full_name: fullName, role: parsed.role, supplier_id: parsed.supplierId, active: true })
    .eq('id', userId)
  if (pErr) return { error: pErr.message }

  revalidatePath('/users')
  return { ok: `Invite sent to ${email}.` }
}

export async function updateUser(_: ActionState, form: FormData): Promise<ActionState> {
  const me = await assertRole('admin')
  if (typeof me === 'string') return { error: me }

  const id = String(form.get('id') ?? '')
  const active = form.get('active') === 'on'
  const fullName = String(form.get('full_name') ?? '').trim()
  const phone = String(form.get('phone') ?? '').trim() || null
  if (!fullName) return { error: 'Enter the person’s name.' }
  const parsed = parseRole(form)
  if ('error' in parsed) return { error: parsed.error }
  if (id === me.id && (parsed.role !== 'admin' || !active)) {
    return { error: 'You cannot remove your own Admin access.' }
  }

  const admin = createAdminClient()
  const { error } = await admin
    .from('profiles')
    .update({ full_name: fullName, phone, role: parsed.role, supplier_id: parsed.supplierId, active })
    .eq('id', id)
  if (error) return { error: error.message }
  const { error: aErr } = await admin.auth.admin.updateUserById(id, {
    app_metadata: { app_role: parsed.role, supplier_id: parsed.supplierId },
    user_metadata: { full_name: fullName },
    ban_duration: active ? 'none' : '876000h',
  })
  if (aErr) return { error: `Profile saved, but sign-in access was not updated: ${aErr.message}` }

  revalidatePath('/users')
  return { ok: 'Saved.' }
}

// Someone who never accepted gets a fresh invite; anyone else gets a link to set a new password.
export async function resendInvite(_: ActionState, form: FormData): Promise<ActionState> {
  const me = await assertRole('admin')
  if (typeof me === 'string') return { error: me }
  const id = String(form.get('id') ?? '')
  const admin = createAdminClient()
  const { data, error } = await admin.auth.admin.getUserById(id)
  if (error || !data.user?.email) return { error: error?.message ?? 'User not found.' }
  const email = data.user.email
  const redirectTo = `${process.env.NEXT_PUBLIC_SITE_URL}/auth/set-password`
  const { error: sErr } = data.user.last_sign_in_at
    ? await admin.auth.resetPasswordForEmail(email, { redirectTo })
    : await admin.auth.admin.inviteUserByEmail(email, { redirectTo, data: { full_name: data.user.user_metadata?.full_name } })
  if (sErr) return { error: sErr.message }
  return { ok: data.user.last_sign_in_at ? `Password link sent to ${email}.` : `Invite sent again to ${email}.` }
}
