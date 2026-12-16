'use server'

import { revalidatePath } from 'next/cache'
import { assertRole } from '@/lib/auth'
import { createAdminClient } from '@/lib/supabase/admin'
import type { ActionState, Role } from '@/lib/types'

const ROLES: Role[] = ['admin', 'lead', 'supplier', 'viewer']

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
  await admin.auth.admin.updateUserById(userId, {
    app_metadata: { app_role: parsed.role, supplier_id: parsed.supplierId },
  })
  const { error: pErr } = await admin
    .from('profiles')
    .update({ full_name: fullName, role: parsed.role, supplier_id: parsed.supplierId })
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
  const parsed = parseRole(form)
  if ('error' in parsed) return { error: parsed.error }
  if (id === me.id && (parsed.role !== 'admin' || !active)) {
    return { error: 'You cannot remove your own Admin access.' }
  }

  const admin = createAdminClient()
  const { error } = await admin
    .from('profiles')
    .update({ role: parsed.role, supplier_id: parsed.supplierId, active })
    .eq('id', id)
  if (error) return { error: error.message }
  await admin.auth.admin.updateUserById(id, {
    app_metadata: { app_role: parsed.role, supplier_id: parsed.supplierId },
    ban_duration: active ? 'none' : '876000h',
  })

  revalidatePath('/users')
  return { ok: 'Saved.' }
}
