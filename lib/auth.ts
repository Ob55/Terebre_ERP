import { cache } from 'react'
import { redirect } from 'next/navigation'
import { createClient } from '@/lib/supabase/server'
import type { Profile, Role } from '@/lib/types'

// The signed-in user's profile, once per request.
export const getProfile = cache(async (): Promise<Profile | null> => {
  const supabase = await createClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()
  if (!user) return null
  const { data } = await supabase
    .from('profiles')
    .select('id, full_name, email, role, supplier_id, active')
    .eq('id', user.id)
    .single()
  return (data as Profile) ?? null
})

// Page guard: sends people without one of `roles` somewhere they belong.
export async function requireRole(...roles: Role[]): Promise<Profile> {
  const profile = await getProfile()
  if (!profile || !profile.active) redirect('/login')
  if (roles.length && !roles.includes(profile.role)) {
    redirect(profile.role === 'supplier' ? '/supplier' : '/dashboard')
  }
  return profile
}

// Server-action guard: returns an error message instead of redirecting.
export async function assertRole(...roles: Role[]): Promise<Profile | string> {
  const profile = await getProfile()
  if (!profile || !profile.active) return 'Your session has expired. Sign in again.'
  if (!roles.includes(profile.role)) return 'You do not have permission to do this.'
  return profile
}
